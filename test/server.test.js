const http = require('node:http');
const createServer = require('../server');

describe('Calculator HTTP server', () => {
  let server;
  let baseUrl;
  const originalCommit = process.env.APP_COMMIT;

  beforeAll((done) => {
    process.env.APP_COMMIT = 'test-commit';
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
      done();
    });
  });

  function request(path, method = 'GET') {
    return new Promise((resolve, reject) => {
      const req = http.request(`${baseUrl}${path}`, { method }, (response) => {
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
        'access-control-allow-methods': 'GET, OPTIONS',
      },
    });
  });
});
