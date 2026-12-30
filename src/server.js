import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const MAX_BODY = 16 * 1024;
const MAX_URL = 2048;
const CODE_PATTERN = /^[A-Za-z0-9_-]{3,32}$/;
const RESERVED = new Set(['api']);

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function parseUrl(input) {
  if (typeof input !== 'string' || !input.trim()) throw new HttpError(400, 'Enter a link to shorten.');
  let value = input.trim();
  // "example.com/page" and "example.com:8080" have no scheme; "mailto:x" does.
  if (!/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(value)) value = `https://${value}`;
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, 'That doesn’t look like a valid link.');
  }
  // Blocks javascript:, data:, file: and similar.
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new HttpError(400, 'Only http and https links can be shortened.');
  }
  if (url.href.length > MAX_URL) throw new HttpError(400, `Links can be up to ${MAX_URL} characters.`);
  return url;
}

function parseCode(input) {
  if (input === undefined || input === null || input === '') return undefined;
  if (typeof input !== 'string' || !CODE_PATTERN.test(input)) {
    throw new HttpError(400, 'Custom endings need 3 to 32 letters, numbers, hyphens or underscores.');
  }
  if (RESERVED.has(input.toLowerCase())) throw new HttpError(400, 'That ending is reserved. Try another.');
  return input;
}

async function readJson(req) {
  // Requiring JSON also stops other websites from posting here with a plain form.
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
    throw new HttpError(415, 'Send the request as application/json.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body is not valid JSON.');
  }
  if (!body || typeof body !== 'object') throw new HttpError(400, 'Request body must be a JSON object.');
  return body;
}

export function createApp({ store, baseUrl }) {
  const originOf = (req) => (baseUrl ? baseUrl.replace(/\/+$/, '') : `http://${req.headers.host}`);
  const present = (req, link) => ({ ...link, shortUrl: `${originOf(req)}/${link.code}` });

  async function handle(req, res) {
    const path = req.url.split('?')[0];
    const { method } = req;
    const isRead = method === 'GET' || method === 'HEAD';
    const json = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };

    if (path === '/api/links') {
      if (isRead) return json(200, store.list().map((link) => present(req, link)));
      if (method === 'POST') {
        const body = await readJson(req);
        const url = parseUrl(body.url);
        if (url.host === new URL(originOf(req)).host) {
          throw new HttpError(400, 'That link already points to this shortener.');
        }
        const link = store.create(url.href, parseCode(body.code));
        if (!link) throw new HttpError(409, 'That ending is already in use. Try another.');
        return json(201, present(req, link));
      }
      throw new HttpError(405, 'Method not allowed.');
    }

    const item = path.match(/^\/api\/links\/([A-Za-z0-9_-]+)$/);
    if (item) {
      if (method !== 'DELETE') throw new HttpError(405, 'Method not allowed.');
      if (!store.remove(item[1])) throw new HttpError(404, 'Link not found.');
      res.writeHead(204);
      return res.end();
    }

    if (!isRead) throw new HttpError(405, 'Method not allowed.');

    if (Object.hasOwn(STATIC, path)) {
      const [file, type] = STATIC[path];
      const content = await readFile(new URL(`../public/${file}`, import.meta.url));
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      return res.end(content);
    }

    const code = path.slice(1);
    const link = CODE_PATTERN.test(code) ? store.get(code) : undefined;
    if (!link) throw new HttpError(404, 'This short link doesn’t exist.');
    if (method === 'GET') store.recordClick(code);
    // 302 + no-store: browsers ask every time, so each visit is counted.
    res.writeHead(302, { Location: link.url, 'Cache-Control': 'no-store' });
    res.end();
  }

  return createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'");
    handle(req, res).catch((err) => {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      if (res.headersSent) return res.destroy();
      const message = status === 500 ? 'Something went wrong on the server.' : err.message;
      if (status === 413) res.setHeader('Connection', 'close');
      if (req.url.startsWith('/api/')) {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: message }));
      } else {
        res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${message}</title><link rel="stylesheet" href="/style.css">
<main><h1>${message}</h1><p><a href="/">Shorten a link</a></p></main></html>`);
      }
    });
  });
}
