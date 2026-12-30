import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../src/store.js';
import { createApp } from '../src/server.js';

let store, server, base;

beforeEach(async () => {
  store = createStore();
  server = createApp({ store });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  store.close();
});

const post = (body) =>
  fetch(`${base}/api/links`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const visit = (path, method = 'GET') => fetch(base + path, { method, redirect: 'manual' });

test('shortens a link, redirects and counts the click', async () => {
  const res = await post({ url: 'https://example.com/a?b=c' });
  assert.equal(res.status, 201);
  const link = await res.json();
  assert.match(link.code, /^[A-Za-z0-9]{6}$/);
  assert.equal(link.shortUrl, `${base}/${link.code}`);

  const redirect = await visit(`/${link.code}`);
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get('location'), 'https://example.com/a?b=c');
  assert.equal(store.get(link.code).clicks, 1);
});

test('HEAD redirects without counting a click', async () => {
  await post({ url: 'https://example.com', code: 'head' });
  assert.equal((await visit('/head', 'HEAD')).status, 302);
  assert.equal(store.get('head').clicks, 0);
});

test('adds https when the scheme is missing', async () => {
  assert.equal((await (await post({ url: 'example.com/x' })).json()).url, 'https://example.com/x');
  assert.equal((await (await post({ url: 'example.com:8080' })).json()).url, 'https://example.com:8080/');
});

test('rejects bad links', async () => {
  for (const url of ['', undefined, 42, 'not a link', 'javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd',
    `https://example.com/${'x'.repeat(2100)}`, `${base}/loop`]) {
    assert.equal((await post({ url })).status, 400, String(url));
  }
});

test('custom codes: accepted, unique and validated', async () => {
  const url = 'https://example.com';
  assert.equal((await post({ url, code: 'my-link' })).status, 201);
  assert.equal((await post({ url, code: 'my-link' })).status, 409);
  for (const code of ['ab', 'has space', 'a/b', 'api', 'x'.repeat(33)]) {
    assert.equal((await post({ url, code })).status, 400, code);
  }
});

test('lists newest first and deletes', async () => {
  await post({ url: 'https://example.com/1', code: 'one' });
  await post({ url: 'https://example.com/2', code: 'two' });
  const links = await (await fetch(`${base}/api/links`)).json();
  assert.deepEqual(links.map((l) => l.code), ['two', 'one']);
  assert.equal((await fetch(`${base}/api/links/one`, { method: 'DELETE' })).status, 204);
  assert.equal((await fetch(`${base}/api/links/one`, { method: 'DELETE' })).status, 404);
  assert.equal((await visit('/one')).status, 404);
});

test('rejects non-JSON, malformed and oversized bodies', async () => {
  const send = (type, body) =>
    fetch(`${base}/api/links`, { method: 'POST', headers: { 'Content-Type': type }, body });
  assert.equal((await send('text/plain', '{"url":"https://example.com"}')).status, 415);
  assert.equal((await send('application/json', '{oops')).status, 400);
  assert.equal((await send('application/json', 'null')).status, 400);
  assert.equal((await send('application/json', JSON.stringify({ url: 'x'.repeat(20000) }))).status, 413);
});

test('serves the page, and 404s for unknown paths', async () => {
  assert.match(await (await visit('/')).text(), /Shorten a link/);
  assert.equal((await visit('/nope')).status, 404);
  assert.equal((await visit('/../package.json')).status, 404);
});

test('links survive a restart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'links-'));
  try {
    const first = createStore(join(dir, 'links.db'));
    first.create('https://example.com/', 'keep');
    first.close();
    const second = createStore(join(dir, 'links.db'));
    assert.equal(second.get('keep').url, 'https://example.com/');
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
