const http = require('node:http');
const Calculator = require('./index');

function createServer() {
  const calculator = new Calculator();

  return http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');

    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' });
      response.end();
      return;
    }

    if (url.pathname === '/health') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ status: 'ok' }));
      return;
    }

    if (url.pathname === '/calc') {
      const { op, a, b } = Object.fromEntries(url.searchParams);
      const operations = {
        add: calculator.add,
        subtract: calculator.subtract,
        multiply: calculator.multiply,
        divide: calculator.divide,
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

      try {
        const result = operation.call(calculator, first, second);
        response.writeHead(200, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ result }));
      } catch (error) {
        response.writeHead(400, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: error.message }));
      }
      return;
    }

    response.writeHead(404, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ error: 'Not found.' }));
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, '0.0.0.0', () => {
    console.log(`Calculator server listening on port ${port}`);
  });
}

module.exports = createServer;
