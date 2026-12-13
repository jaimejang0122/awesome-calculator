const http = require('node:http');
const createServer = require('../server');
const { getVariant } = require('../flags');

describe('계산기 HTTP 서버', () => {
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

  test('정상 상태와 버전 및 커밋을 반환한다', async () => {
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

  test('APP_COMMIT이 없으면 local을 반환한다', async () => {
    delete process.env.APP_COMMIT;
    await expect(request('/health')).resolves.toMatchObject({
      body: { commit: 'local' },
    });
    process.env.APP_COMMIT = 'test-commit';
  });

  test('요청한 연산을 계산한다', async () => {
    await expect(request('/calc?op=add&a=2&b=3')).resolves.toMatchObject({
      status: 200,
      body: { result: 5 },
      headers: { 'access-control-allow-origin': '*' },
    });
  });

  test('잘못된 계산 매개변수를 거부한다', async () => {
    await expect(request('/calc?op=add&a=nope&b=3')).resolves.toMatchObject({
      status: 400,
    });
    await expect(request('/calc?op=unknown&a=1&b=3')).resolves.toMatchObject({
      status: 400,
    });
    await expect(request('/calc?op=divide&a=1&b=0')).resolves.toMatchObject({
      status: 400,
    });
  });

  test('CORS 사전 요청에 응답한다', async () => {
    await expect(request('/calc', 'OPTIONS')).resolves.toMatchObject({
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      },
    });
  });

  test('빈 이벤트 요약과 지원하지 않는 경로 및 메서드 응답을 반환한다', async () => {
    await expect(request('/events/summary')).resolves.toMatchObject({
      status: 200,
      body: {
        variants: {
          control: { exposures: 0, conversions: 0, conversionRate: 0 },
          treatment: { exposures: 0, conversions: 0, conversionRate: 0 },
        },
      },
    });
    await expect(request('/missing')).resolves.toMatchObject({ status: 404 });
    await expect(request('/health', 'DELETE')).resolves.toMatchObject({
      status: 405,
      headers: { allow: 'GET, POST, PATCH, DELETE, OPTIONS' },
    });
  });

  test('기능 플래그 환경 변수 값이 잘못되면 오류를 반환한다', async () => {
    const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      process.env.FEATURE_CALC_HISTORY = 'invalid';
      await expect(request('/flags')).resolves.toMatchObject({
        status: 500,
        body: { error: '기능 플래그를 평가하지 못했습니다.' },
      });
      delete process.env.FEATURE_CALC_HISTORY;

      process.env.FEATURE_POWER_OPERATION = 'invalid';
      await expect(request('/calc?op=power&a=2&b=3&tier=beta')).resolves.toMatchObject({
        status: 500,
        body: { error: '거듭제곱 플래그를 평가하지 못했습니다.' },
      });
      delete process.env.FEATURE_POWER_OPERATION;
    } finally {
      delete process.env.FEATURE_CALC_HISTORY;
      delete process.env.FEATURE_POWER_OPERATION;
      errorLog.mockRestore();
    }
  });

  test('잘못되었거나 할당과 일치하지 않는 이벤트를 거부한다', async () => {
    const userId = 'invalid-event-user';
    const variant = getVariant('resultStyleExperiment', { userId, tier: 'general' });
    const otherVariant = variant === 'control' ? 'treatment' : 'control';
    const event = {
      type: 'exposure',
      experimentName: 'resultStyleExperiment',
      userId,
      tier: 'general',
      variant,
    };

    await expect(request('/events', 'POST', { ...event, type: 'invalid' })).resolves.toMatchObject({
      status: 400,
    });
    await expect(request('/events', 'POST', { ...event, variant: 'invalid' })).resolves.toMatchObject({
      status: 400,
    });
    await expect(request('/events', 'POST', { ...event, variant: otherVariant })).resolves.toMatchObject({
      status: 400,
    });
    await expect(request('/events', 'POST', { ...event, type: 'conversion' })).resolves.toMatchObject({
      status: 400,
    });
  });

  test('요청 사용자에게 플래그와 일관된 실험 variant를 반환한다', async () => {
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

  test('권한 플래그로 거듭제곱 계산을 제한한다', async () => {
    await expect(request('/calc?op=power&a=2&b=3')).resolves.toMatchObject({
      status: 403,
    });
    await expect(request('/calc?op=power&a=2&b=3&tier=beta')).resolves.toMatchObject({
      status: 200,
      body: { result: 8 },
    });
  });

  test('거듭제곱 권한은 허용 사용자 목록으로도 부여한다', async () => {
    await expect(request('/calc?op=power&a=2&b=4&userId=power-tester')).resolves.toMatchObject({
      status: 200,
      body: { result: 16 },
    });
  });

  test('노출과 전환 이벤트를 한 번 기록하고 요약한다', async () => {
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
