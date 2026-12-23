
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = __dirname;
const INDEX_FILE = path.join(ROOT_DIR, 'index.html');

const ROUTES = {
  '/api/state': path.join(ROOT_DIR, 'api', 'state.js'),
  '/api/auth/login': path.join(ROOT_DIR, 'api', 'auth', 'login.js'),
  '/api/auth/verify-otp': path.join(ROOT_DIR, 'api', 'auth', 'verify-otp.js'),
  '/api/admin/unlock': path.join(ROOT_DIR, 'api', 'admin', 'unlock.js'),
  '/api/admin/verify-otp': path.join(ROOT_DIR, 'api', 'admin', 'verify-otp.js'),
  '/api/otp/send': path.join(ROOT_DIR, 'api', 'otp', 'send.js'),
  '/api/otp/verify': path.join(ROOT_DIR, 'api', 'otp', 'verify.js')
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function createResAdapter(res) {
  let statusCode = 200;
  return {
    status(code) {
      statusCode = code;
      return this;
    },
    setHeader(name, value) {
      res.setHeader(name, value);
    },
    end(body) {
      res.statusCode = statusCode;
      res.end(body);
    },
    json(payload) {
      res.statusCode = statusCode;
      if (!res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify(payload));
    }
  };
}

function serveStaticFile(filePath, res) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: 'Not found' }));
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname.replace(/\/+$/, '') || '/';

  if (pathname.startsWith('/api/')) {
    const handlerPath = ROUTES[pathname];
    if (!handlerPath || !fs.existsSync(handlerPath)) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: `Unknown API route: ${pathname}` }));
      return;
    }

    try {
      const rawBody = await readRequestBody(req);
      let parsedBody = {};
      if (rawBody) {
        try {
          parsedBody = JSON.parse(rawBody);
        } catch (_) {
          parsedBody = rawBody;
        }
      }
      req.body = parsedBody;
      req.query = Object.fromEntries(urlObj.searchParams.entries());
      const handler = require(handlerPath);
      await handler(req, createResAdapter(res));
    } catch (err) {
      console.error(`[SERVER ERROR] ${pathname}:`, err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: 'Internal server error' }));
      }
    }
    return;
  }

  const safeRel = pathname.replace(/^\/+/, '');
  const candidate = path.join(ROOT_DIR, safeRel);
  if (
    safeRel &&
    candidate.startsWith(ROOT_DIR) &&
    !safeRel.startsWith('api') &&
    fs.existsSync(candidate) &&
    fs.statSync(candidate).isFile()
  ) {
    serveStaticFile(candidate, res);
    return;
  }

  serveStaticFile(INDEX_FILE, res);
});

server.listen(PORT, HOST, () => {
  console.log(`PCCOE&R Campus Security Server running at http://localhost:${PORT}`);
});
