const http = require('node:http');
const Calculator = require('./index');
const { version } = require('./package.json');
const featureFlags = require('./flags');
const { createTodoStore } = require('./todo');

const maximumEventBodyBytes = 16 * 1024;

function sendJson(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(payload));
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > maximumEventBodyBytes) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      if (!tooLarge) {
        chunks.push(chunk);
      }
    });

    request.on('end', () => {
      if (tooLarge) {
        reject(Object.assign(new Error('요청 본문이 너무 큽니다.'), { status: 413 }));
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('올바른 JSON 요청 본문이 필요합니다.'), { status: 400 }));
      }
    });

    request.on('error', reject);
  });
}

function createServer() {
  const calculator = new Calculator();
  const todoStore = createTodoStore();
  const events = [];

  return http.createServer(async (request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (request.method === 'OPTIONS') {
      response.writeHead(204);
      response.end();
      return;
    }

    const url = new URL(request.url, 'http://localhost');
    const todoMatch = url.pathname.match(/^\/todos\/([^/]+)$/);
    const todoToggleMatch = url.pathname.match(/^\/todos\/([^/]+)\/toggle$/);

    if (url.pathname === '/todos' && request.method === 'GET') {
      const completedParam = url.searchParams.get('completed');
      if (completedParam !== null && !['true', 'false'].includes(completedParam)) {
        sendJson(response, 400, { error: 'completed 값은 true 또는 false여야 합니다.' });
        return;
      }

      const completed = completedParam === null ? undefined : completedParam === 'true';
      sendJson(response, 200, todoStore.listTodos(completed));
      return;
    }

    if (url.pathname === '/todos' && request.method === 'POST') {
      let payload;
      try {
        payload = await readJsonBody(request);
      } catch (error) {
        sendJson(response, error.status || 400, { error: error.message });
        return;
      }

      try {
        sendJson(response, 201, todoStore.addTodo(payload && payload.title));
      } catch (error) {
        sendJson(response, 400, { error: error.message });
      }
      return;
    }

    if (todoToggleMatch && request.method === 'POST') {
      try {
        sendJson(response, 200, todoStore.toggleTodo(todoToggleMatch[1]));
      } catch (error) {
        sendJson(response, 404, { error: error.message });
      }
      return;
    }

    if (todoMatch && request.method === 'GET') {
      try {
        sendJson(response, 200, todoStore.getTodo(todoMatch[1]));
      } catch (error) {
        sendJson(response, 404, { error: error.message });
      }
      return;
    }

    if (todoMatch && request.method === 'PATCH') {
      let payload;
      try {
        payload = await readJsonBody(request);
      } catch (error) {
        sendJson(response, error.status || 400, { error: error.message });
        return;
      }

      try {
        sendJson(response, 200, todoStore.updateTodo(todoMatch[1], payload && payload.title));
      } catch (error) {
        const status = error instanceof TypeError ? 400 : 404;
        sendJson(response, status, { error: error.message });
      }
      return;
    }

    if (todoMatch && request.method === 'DELETE') {
      try {
        todoStore.deleteTodo(todoMatch[1]);
        response.writeHead(204);
        response.end();
      } catch (error) {
        sendJson(response, 404, { error: error.message });
      }
      return;
    }

    if (request.method === 'POST' && url.pathname === '/events') {
      let payload;
      try {
        payload = await readJsonBody(request);
      } catch (error) {
        sendJson(response, error.status || 400, { error: error.message });
        return;
      }

      const { type, experimentName, userId, tier = 'general', variant } = payload || {};
      if (!['exposure', 'conversion'].includes(type)
        || typeof experimentName !== 'string'
        || typeof userId !== 'string' || userId.trim() === ''
        || typeof variant !== 'string') {
        sendJson(response, 400, { error: '실험 이벤트 형식이 올바르지 않습니다.' });
        return;
      }

      const definition = featureFlags.definitions[experimentName];
      if (!definition || definition.type !== 'experiment'
        || !Object.hasOwn(definition.variants, variant)) {
        sendJson(response, 400, { error: '실험 이름 또는 variant가 올바르지 않습니다.' });
        return;
      }

      let assignedVariant;
      try {
        assignedVariant = featureFlags.getVariant(experimentName, { userId, tier });
      } catch (error) {
        console.error(`실험 variant 평가 실패: ${error.message}`);
        sendJson(response, 500, { error: '실험 variant를 평가하지 못했습니다.' });
        return;
      }
      if (assignedVariant !== variant) {
        sendJson(response, 400, { error: '사용자에게 할당된 variant와 이벤트가 일치하지 않습니다.' });
        return;
      }

      const duplicate = events.some((event) => (
        event.type === type
        && event.experimentName === experimentName
        && event.userId === userId
      ));
      if (duplicate) {
        sendJson(response, 200, { recorded: false, duplicate: true });
        return;
      }

      if (type === 'conversion' && !events.some((event) => (
        event.type === 'exposure'
        && event.experimentName === experimentName
        && event.userId === userId
        && event.variant === variant
      ))) {
        sendJson(response, 400, { error: '노출 기록 이후에 전환 이벤트를 보낼 수 있습니다.' });
        return;
      }

      const event = {
        type,
        experimentName,
        userId,
        tier,
        variant,
        timestamp: payload.timestamp || new Date().toISOString(),
      };
      events.push(event);
      console.log(JSON.stringify({ message: '실험 이벤트를 기록했습니다.', ...event }));
      sendJson(response, 201, { recorded: true });
      return;
    }

    if (request.method === 'GET' && url.pathname === '/events/summary') {
      const experimentName = 'resultStyleExperiment';
      const variants = {};
      for (const variant of Object.keys(featureFlags.definitions[experimentName].variants)) {
        const variantEvents = events.filter((event) => (
          event.experimentName === experimentName && event.variant === variant
        ));
        const exposures = variantEvents.filter((event) => event.type === 'exposure').length;
        const conversions = variantEvents.filter((event) => event.type === 'conversion').length;
        variants[variant] = {
          exposures,
          conversions,
          conversionRate: exposures === 0 ? 0 : conversions / exposures,
        };
      }
      sendJson(response, 200, { experimentName, variants });
      return;
    }

    if (request.method === 'GET' && url.pathname === '/flags') {
      const user = {
        userId: url.searchParams.get('userId') || 'anonymous',
        tier: url.searchParams.get('tier') || 'general',
      };
      try {
        const result = featureFlags.getFlags(user);
        sendJson(response, 200, { user, ...result });
      } catch (error) {
        console.error(`기능 플래그 평가 실패: ${error.message}`);
        sendJson(response, 500, { error: '기능 플래그를 평가하지 못했습니다.' });
      }
      return;
    }

    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET, POST, OPTIONS' });
      response.end();
      return;
    }

    if (url.pathname === '/health') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({
        status: 'ok',
        version,
        commit: process.env.APP_COMMIT || 'local',
      }));
      return;
    }

    if (url.pathname === '/calc') {
      const { op, a, b } = Object.fromEntries(url.searchParams);
      const operations = {
        add: calculator.add,
        subtract: calculator.subtract,
        multiply: calculator.multiply,
        divide: calculator.divide,
        power: calculator.power,
      };
      const operation = operations[op];
      const first = Number(a);
      const second = Number(b);

      if (!Object.hasOwn(operations, op) || typeof a !== 'string' || typeof b !== 'string'
        || a.trim() === '' || b.trim() === ''
        || !Number.isFinite(first) || !Number.isFinite(second)) {
        response.writeHead(400, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: 'Provide a valid op, a, and b.' }));
        return;
      }

      if (op === 'power') {
        let powerEnabled;
        try {
          powerEnabled = featureFlags.isEnabled('powerOperation', {
            userId: url.searchParams.get('userId') || 'anonymous',
            tier: url.searchParams.get('tier') || 'general',
          });
        } catch (error) {
          console.error(`거듭제곱 플래그 평가 실패: ${error.message}`);
          sendJson(response, 500, { error: '거듭제곱 플래그를 평가하지 못했습니다.' });
          return;
        }
        if (!powerEnabled) {
          sendJson(response, 403, { error: '거듭제곱 연산을 사용할 권한이 없습니다.' });
          return;
        }
      }

      try {
        const result = operation.call(calculator, first, second);
        sendJson(response, 200, { result });
      } catch (error) {
        sendJson(response, 400, { error: error.message });
      }
      return;
    }

    sendJson(response, 404, { error: 'Not found.' });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, '0.0.0.0', () => {
    console.log(`Calculator server listening on port ${port}`);
  });
}

module.exports = createServer;
