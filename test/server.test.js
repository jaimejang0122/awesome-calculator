const http = require('node:http');
const createServer = require('../server');

describe('Calculator HTTP server', () => {
  let server;
  let baseUrl;

  beforeAll((done) => {
    server = createServer();
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      done();
    });
  });

  afterAll((done) => {
    server.close(done);
  });

  function get(path) {
    return new Promise((resolve, reject) => {
      http.get(`${baseUrl}${path}`, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          resolve({ status: response.statusCode, body: JSON.parse(body) });
        });
      }).on('error', reject);
    });
  }

  test('returns a healthy status', async () => {
    await expect(get('/health')).resolves.toEqual({
      status: 200,
      body: { status: 'ok' },
    });
  });

  test('calculates the requested operation', async () => {
    await expect(get('/calc?op=add&a=2&b=3')).resolves.toEqual({
      status: 200,
      body: { result: 5 },
    });
  });

  test('rejects invalid calculation parameters', async () => {
    await expect(get('/calc?op=add&a=nope&b=3')).resolves.toMatchObject({
      status: 400,
    });
  });
});
