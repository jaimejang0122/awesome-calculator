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

function sendTodoError(response, error) {
  const status = error instanceof TypeError ? 400 : 404;
  sendJson(response, status, { error: error.message });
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
  const routes = [
    {
      method: 'OPTIONS',
      match: () => true,
      handle: async (_request, response) => {
        response.writeHead(204);
        response.end();
      },
    },
    {
      method: 'GET',
      match: (url) => url.pathname === '/todos',
      handle: async (_request, response, url) => {
        const completedParam = url.searchParams.get('completed');
        if (completedParam !== null && !['true', 'false'].includes(completedParam)) {
          sendJson(response, 400, { error: 'completed 값은 true 또는 false여야 합니다.' });
          return;
        }

        const completed = completedParam === null ? undefined : completedParam === 'true';
        sendJson(response, 200, todoStore.listTodos(completed));
      },
    },
    {
      method: 'POST',
      match: (url) => url.pathname === '/todos',
      handle: async (request, response) => {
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
          sendTodoError(response, error);
        }
      },
    },
    {
      method: 'POST',
      match: (url) => url.pathname.match(/^\/todos\/([^/]+)\/toggle$/),
      handle: async (_request, response, _url, match) => {
        try {
          sendJson(response, 200, todoStore.toggleTodo(match[1]));
        } catch (error) {
          sendTodoError(response, error);
        }
      },
    },
    {
      method: 'GET',
      match: (url) => url.pathname.match(/^\/todos\/([^/]+)$/),
      handle: async (_request, response, _url, match) => {
        try {
          sendJson(response, 200, todoStore.getTodo(match[1]));
        } catch (error) {
          sendTodoError(response, error);
        }
      },
    },
    {
      method: 'PATCH',
      match: (url) => url.pathname.match(/^\/todos\/([^/]+)$/),
      handle: async (request, response, _url, match) => {
        let payload;
        try {
          payload = await readJsonBody(request);
        } catch (error) {
          sendJson(response, error.status || 400, { error: error.message });
          return;
        }

        try {
          sendJson(response, 200, todoStore.updateTodo(match[1], payload && payload.title));
        } catch (error) {
          sendTodoError(response, error);
        }
      },
    },
    {
      method: 'DELETE',
      match: (url) => url.pathname.match(/^\/todos\/([^/]+)$/),
      handle: async (_request, response, _url, match) => {
        try {
          todoStore.deleteTodo(match[1]);
          response.writeHead(204);
          response.end();
        } catch (error) {
          sendTodoError(response, error);
        }
      },
    },
    {
      method: 'POST',
      match: (url) => url.pathname === '/events',
      handle: async (request, response) => {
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
      },
    },
    {
      method: 'GET',
      match: (url) => url.pathname === '/events/summary',
      handle: async (_request, response) => {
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
      },
    },
    {
      method: 'GET',
      match: (url) => url.pathname === '/flags',
      handle: async (_request, response, url) => {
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
      },
    },
    {
      method: 'GET',
      match: (url) => url.pathname === '/health',
      handle: async (_request, response) => {
        sendJson(response, 200, {
          status: 'ok',
          version,
          commit: process.env.APP_COMMIT || 'local',
        });
      },
    },
    {
      method: 'GET',
      match: (url) => url.pathname === '/calc',
      handle: async (_request, response, url) => {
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
          sendJson(response, 400, { error: 'Provide a valid op, a, and b.' });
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
      },
    },
  ];

  return http.createServer(async (request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    const url = new URL(request.url, 'http://localhost');
    for (const route of routes) {
      const match = route.match(url);
      if (route.method === request.method && match) {
        await route.handle(request, response, url, match);
        return;
      }
    }

    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET, POST, PATCH, DELETE, OPTIONS' });
      response.end();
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
