const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const webRoot = path.resolve(__dirname, '../web');
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
};

const server = http.createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  if (pathname === '/config.js') {
    response.writeHead(200, { 'Content-Type': contentTypes['.js'] });
    response.end("window.API_BASE_URL = 'http://127.0.0.1:3000';\n");
    return;
  }

  const fileName = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  const filePath = path.resolve(webRoot, fileName);
  if (!filePath.startsWith(`${webRoot}${path.sep}`)) {
    response.writeHead(400);
    response.end();
    return;
  }

  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      'Content-Type': contentTypes[path.extname(filePath)] || 'application/octet-stream',
    });
    response.end(content);
  } catch (error) {
    if (error.code === 'ENOENT') {
      response.writeHead(404);
      response.end();
      return;
    }
    console.error(`정적 파일 제공 실패: ${error.message}`);
    response.writeHead(500);
    response.end();
  }
});

server.listen(4173, '127.0.0.1');
