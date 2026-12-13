const http = require('node:http');
const createServer = require('../server');

describe('할 일 API', () => {
  let server;
  let baseUrl;

  beforeEach((done) => {
    server = createServer();
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      done();
    });
  });

  afterEach((done) => {
    server.close(done);
  });

  function request(path, method = 'GET', payload) {
    return new Promise((resolve, reject) => {
      const requestOptions = {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : {},
      };
      const request = http.request(`${baseUrl}${path}`, requestOptions, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          resolve({
            status: response.statusCode,
            body: body ? JSON.parse(body) : undefined,
          });
        });
      });
      request.on('error', reject);
      if (payload) {
        request.write(typeof payload === 'string' ? payload : JSON.stringify(payload));
      }
      request.end();
    });
  }

  async function addTodo(title) {
    return request('/todos', 'POST', { title });
  }

  test('Todo를 추가하고 완료 상태로 목록을 필터링한다', async () => {
    const first = await addTodo('첫 번째 할 일');
    expect(first).toMatchObject({
      status: 201,
      body: { title: '첫 번째 할 일', completed: false },
    });
    const second = await addTodo('두 번째 할 일');
    await request(`/todos/${second.body.id}/toggle`, 'POST');

    expect((await request('/todos?completed=true')).body).toMatchObject([
      { id: second.body.id, title: '두 번째 할 일', completed: true },
    ]);
    expect((await request('/todos?completed=false')).body).toMatchObject([
      { id: first.body.id, title: '첫 번째 할 일', completed: false },
    ]);
  });

  test('완료 필터에 잘못된 값을 거부한다', async () => {
    expect(await request('/todos?completed=yes')).toMatchObject({
      status: 400,
      body: { error: 'completed 값은 true 또는 false여야 합니다.' },
    });
  });

  test('빈 제목을 거부하고 존재하지 않는 Todo는 404를 반환한다', async () => {
    expect(await addTodo('   ')).toMatchObject({
      status: 400,
      body: { error: '제목은 비어 있을 수 없습니다.' },
    });
    expect(await addTodo(null)).toMatchObject({ status: 400 });
    expect(await request('/todos/없는-식별자')).toMatchObject({
      status: 404,
      body: { error: '할 일을 찾을 수 없습니다.' },
    });
  });

  test('잘못된 JSON과 크기가 큰 요청 본문을 거부한다', async () => {
    expect(await request('/todos', 'POST', '{')).toMatchObject({
      status: 400,
      body: { error: '올바른 JSON 요청 본문이 필요합니다.' },
    });
    expect(await request('/todos', 'POST', 'x'.repeat(16_385))).toMatchObject({
      status: 413,
      body: { error: '요청 본문이 너무 큽니다.' },
    });
  });

  test('Todo를 조회하고 제목을 수정한다', async () => {
    const created = await addTodo('수정 전');
    expect(created.status).toBe(201);
    const id = created.body.id;

    expect(await request(`/todos/${id}`)).toMatchObject({
      status: 200,
      body: { id, title: '수정 전', completed: false },
    });
    expect(await request(`/todos/${id}`, 'PATCH', { title: '수정 후' })).toMatchObject({
      status: 200,
      body: { id, title: '수정 후', completed: false },
    });
  });

  test('Todo를 토글하고 삭제한다', async () => {
    const created = await addTodo('삭제 대상');
    expect(created.status).toBe(201);
    const id = created.body.id;

    expect(await request(`/todos/${id}/toggle`, 'POST')).toMatchObject({
      status: 200,
      body: { id, completed: true },
    });
    expect(await request(`/todos/${id}`, 'DELETE')).toMatchObject({
      status: 204,
      body: undefined,
    });
    expect(await request(`/todos/${id}`)).toMatchObject({ status: 404 });
  });
});
