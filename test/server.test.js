const http = require('node:http');
const createServer = require('../server');
const { getVariant } = require('../flags');

describe('Calculator HTTP server', () => {
  let server;
  let baseUrl;
  const originalCommit = process.env.APP_COMMIT;
  const flagEnvironmentNames = [
    'FEATURE_CALC_HISTORY',
    'FEATURE_POWER_OPERATION',
    'FEATURE_MAINTENANCE_BANNER',
    'FEATURE_RESULT_STYLE_EXPERIMENT',
  ];
  let originalFlagEnvironment;

  beforeAll((done) => {
    process.env.APP_COMMIT = 'test-commit';
    originalFlagEnvironment = Object.fromEntries(
      flagEnvironmentNames.map((name) => [name, process.env[name]]),
    );
    flagEnvironmentNames.forEach((name) => delete process.env[name]);
    server = createServer();
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      done();
    });
  });

  afterAll((done) => {
    server.close(() => {
      if (originalCommit === undefined) {
        delete process.env.APP_COMMIT;
      } else {
        process.env.APP_COMMIT = originalCommit;
      }
      flagEnvironmentNames.forEach((name) => {
        if (originalFlagEnvironment[name] === undefined) {
          delete process.env[name];
        } else {
          process.env[name] = originalFlagEnvironment[name];
        }
      });
      done();
    });
  });

  function request(path, method = 'GET', payload) {
    return new Promise((resolve, reject) => {
      const req = http.request(`${baseUrl}${path}`, {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : {},
      }, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          resolve({
            status: response.statusCode,
            body: body ? JSON.parse(body) : undefined,
            headers: response.headers,
          });
        });
      });
      req.on('error', reject);
      if (payload) {
        req.write(JSON.stringify(payload));
      }
      req.end();
    });
  }

  test('returns a healthy status', async () => {
    await expect(request('/health')).resolves.toMatchObject({
      status: 200,
      body: {
        status: 'ok',
        version: require('../package.json').version,
        commit: 'test-commit',
      },
      headers: { 'access-control-allow-origin': '*' },
    });
  });

  test('uses the local commit label when APP_COMMIT is missing', async () => {
    delete process.env.APP_COMMIT;
    await expect(request('/health')).resolves.toMatchObject({
      body: { commit: 'local' },
    });
    process.env.APP_COMMIT = 'test-commit';
  });

  test('calculates the requested operation', async () => {
    await expect(request('/calc?op=add&a=2&b=3')).resolves.toMatchObject({
      status: 200,
      body: { result: 5 },
      headers: { 'access-control-allow-origin': '*' },
    });
  });

  test('rejects invalid calculation parameters', async () => {
    await expect(request('/calc?op=add&a=nope&b=3')).resolves.toMatchObject({
      status: 400,
    });
  });

  test('answers CORS preflight requests', async () => {
    await expect(request('/calc', 'OPTIONS')).resolves.toMatchObject({
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
      },
    });
  });

  test('returns flags and a stable experiment variant for the requested user', async () => {
    const first = await request('/flags?userId=beta-user&tier=beta');
    const second = await request('/flags?userId=beta-user&tier=beta');

    expect(first).toMatchObject({
      status: 200,
      body: {
        user: { userId: 'beta-user', tier: 'beta' },
        flags: {
          calcHistory: true,
          powerOperation: true,
          maintenanceBanner: false,
          resultStyleExperiment: true,
        },
      },
    });
    expect(first.body.variants.resultStyleExperiment).toBe(second.body.variants.resultStyleExperiment);
  });

  test('gates power calculation by the permission flag', async () => {
    await expect(request('/calc?op=power&a=2&b=3')).resolves.toMatchObject({
      status: 403,
    });
    await expect(request('/calc?op=power&a=2&b=3&tier=beta')).resolves.toMatchObject({
      status: 200,
      body: { result: 8 },
    });
  });

  test('records exposure and conversion events once and summarizes them', async () => {
    const userId = 'event-user';
    const variant = getVariant('resultStyleExperiment', { userId, tier: 'general' });
    const exposure = {
      type: 'exposure',
      experimentName: 'resultStyleExperiment',
      userId,
      tier: 'general',
      variant,
    };
    const conversion = { ...exposure, type: 'conversion' };
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});

    await expect(request('/events', 'POST', exposure)).resolves.toMatchObject({
      status: 201,
      body: { recorded: true },
    });
    await expect(request('/events', 'POST', exposure)).resolves.toMatchObject({
      status: 200,
      body: { duplicate: true },
    });
    await expect(request('/events', 'POST', conversion)).resolves.toMatchObject({
      status: 201,
      body: { recorded: true },
    });
    await expect(request('/events/summary')).resolves.toMatchObject({
      status: 200,
      body: {
        variants: {
          [variant]: { exposures: 1, conversions: 1, conversionRate: 1 },
        },
      },
    });
    expect(log).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });
});
