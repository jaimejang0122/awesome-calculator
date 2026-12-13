const http = require('node:http');
const createServer = require('../server');
const { getVariant } = require('../flags');

describe('계산기 서버 동작 고정', () => {
  let server;
  let baseUrl;
  const savedEnvironment = {};
  const environmentNames = [
    'APP_COMMIT',
    'FEATURE_CALC_HISTORY',
    'FEATURE_POWER_OPERATION',
    'FEATURE_MAINTENANCE_BANNER',
    'FEATURE_RESULT_STYLE_EXPERIMENT',
  ];

  beforeEach((done) => {
    environmentNames.forEach((name) => {
      savedEnvironment[name] = process.env[name];
      delete process.env[name];
    });
    process.env.APP_COMMIT = 'characterization';
    server = createServer();
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      done();
    });
  });

  afterEach((done) => {
    server.close(() => {
      environmentNames.forEach((name) => {
        if (savedEnvironment[name] === undefined) {
          delete process.env[name];
        } else {
          process.env[name] = savedEnvironment[name];
        }
      });
      done();
    });
  });

  function request(path, method = 'GET', payload) {
    return new Promise((resolve, reject) => {
      const requestOptions = {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : {},
      };
      const outgoingRequest = http.request(`${baseUrl}${path}`, requestOptions, (response) => {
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
      outgoingRequest.on('error', reject);
      if (payload) {
        outgoingRequest.write(JSON.stringify(payload));
      }
      outgoingRequest.end();
    });
  }

  test('상태 확인 응답의 상태 코드와 본문을 고정한다', async () => {
    expect(await request('/health')).toMatchObject({
      status: 200,
      body: {
        status: 'ok',
        version: require('../package.json').version,
        commit: 'characterization',
      },
    });
  });

  test('계산 성공·입력 오류·권한 오류 응답을 고정한다', async () => {
    expect(await request('/calc?op=add&a=2&b=3')).toMatchObject({
      status: 200,
      body: { result: 5 },
    });
    expect(await request('/calc?op=invalid&a=2&b=3')).toMatchObject({
      status: 400,
      body: { error: 'Provide a valid op, a, and b.' },
    });
    expect(await request('/calc?op=divide&a=2&b=0')).toMatchObject({
      status: 400,
      body: { error: 'Division by zero' },
    });
    expect(await request('/calc?op=power&a=2&b=3')).toMatchObject({
      status: 403,
      body: { error: '거듭제곱 연산을 사용할 권한이 없습니다.' },
    });
    expect(await request('/calc?op=power&a=2&b=3&tier=beta')).toMatchObject({
      status: 200,
      body: { result: 8 },
    });
  });

  test('플래그와 실험 이벤트 응답 및 집계를 고정한다', async () => {
    const userId = 'characterization-user';
    const variant = getVariant('resultStyleExperiment', { userId, tier: 'beta' });
    expect(await request(`/flags?userId=${userId}&tier=beta`)).toMatchObject({
      status: 200,
      body: {
        user: { userId, tier: 'beta' },
        flags: {
          calcHistory: true,
          powerOperation: true,
          maintenanceBanner: false,
          resultStyleExperiment: true,
        },
        variants: { resultStyleExperiment: variant },
      },
    });

    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const exposure = {
        type: 'exposure',
        experimentName: 'resultStyleExperiment',
        userId,
        tier: 'beta',
        variant,
      };
      expect(await request('/events', 'POST', exposure)).toMatchObject({
        status: 201,
        body: { recorded: true },
      });
      expect(await request('/events', 'POST', exposure)).toMatchObject({
        status: 200,
        body: { recorded: false, duplicate: true },
      });
      expect(await request('/events', 'POST', { ...exposure, type: 'conversion' })).toMatchObject({
        status: 201,
        body: { recorded: true },
      });
      expect(await request('/events/summary')).toMatchObject({
        status: 200,
        body: {
          experimentName: 'resultStyleExperiment',
          variants: {
            [variant]: { exposures: 1, conversions: 1, conversionRate: 1 },
          },
        },
      });
    } finally {
      log.mockRestore();
    }
  });

  test('할 일 조회·추가·수정·완료·삭제 응답을 고정한다', async () => {
    expect(await request('/todos')).toMatchObject({ status: 200, body: [] });
    const created = await request('/todos', 'POST', { title: '기록할 일' });
    expect(created).toMatchObject({
      status: 201,
      body: { title: '기록할 일', completed: false },
    });
    const { id } = created.body;
    expect(await request(`/todos/${id}`)).toMatchObject({
      status: 200,
      body: { id, title: '기록할 일', completed: false },
    });
    expect(await request(`/todos/${id}`, 'PATCH', { title: '수정한 일' })).toMatchObject({
      status: 200,
      body: { id, title: '수정한 일', completed: false },
    });
    expect(await request(`/todos/${id}/toggle`, 'POST')).toMatchObject({
      status: 200,
      body: { id, title: '수정한 일', completed: true },
    });
    expect(await request('/todos?completed=true')).toMatchObject({
      status: 200,
      body: [{ id, title: '수정한 일', completed: true }],
    });
    expect(await request(`/todos/${id}`, 'DELETE')).toMatchObject({
      status: 204,
      body: undefined,
    });
    expect(await request(`/todos/${id}`)).toMatchObject({
      status: 404,
      body: { error: '할 일을 찾을 수 없습니다.' },
    });
    expect(await request('/todos', 'POST', { title: '   ' })).toMatchObject({
      status: 400,
      body: { error: '제목은 비어 있을 수 없습니다.' },
    });
  });

  test('사전 요청·지원하지 않는 메서드·없는 경로 응답을 고정한다', async () => {
    expect(await request('/anything', 'OPTIONS')).toMatchObject({
      status: 204,
      body: undefined,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      },
    });
    expect(await request('/anything', 'PUT')).toMatchObject({
      status: 405,
      body: undefined,
      headers: { allow: 'GET, POST, PATCH, DELETE, OPTIONS' },
    });
    expect(await request('/anything')).toMatchObject({
      status: 404,
      body: { error: 'Not found.' },
    });
  });
});
