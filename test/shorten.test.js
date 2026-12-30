import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanUrl, shorten } from '../docs/shorten.js';

const reply = (body) => async () => ({ json: async () => body });

test('cleanUrl accepts web links and adds a missing https', () => {
  assert.equal(cleanUrl(' https://example.com/a?b=c '), 'https://example.com/a?b=c');
  assert.equal(cleanUrl('example.com/x'), 'https://example.com/x');
  assert.equal(cleanUrl('example.com:8080'), 'https://example.com:8080/');
});

test('cleanUrl rejects everything else', () => {
  for (const bad of ['', '  ', 'hello', 'not a link', 'javascript:alert(1)', 'mailto:a@b.co', 'http://localhost/x',
    `https://example.com/${'x'.repeat(5001)}`]) {
    assert.throws(() => cleanUrl(bad), Error, bad);
  }
});

test('shorten sends the whole URL and returns the short one', async () => {
  let asked;
  const short = await shorten('https://example.com/?a=1&b=2#c', async (url) => {
    asked = new URL(url);
    return { json: async () => ({ shorturl: 'https://is.gd/abc123' }) };
  });
  assert.equal(short, 'https://is.gd/abc123');
  assert.equal(asked.searchParams.get('url'), 'https://example.com/?a=1&b=2#c');
});

test('shorten explains failures and ignores unexpected answers', async () => {
  const url = 'https://example.com/';
  await assert.rejects(shorten(url, reply({ errorcode: 1 })), /doesn’t accept/);
  await assert.rejects(shorten(url, reply({ errorcode: 3 })), /Too many/);
  await assert.rejects(shorten(url, reply({ errorcode: 4 })), /isn’t working/);
  await assert.rejects(shorten(url, reply({ shorturl: 'javascript:alert(1)' })), /isn’t working/);
  await assert.rejects(shorten(url, reply(null)), /isn’t working/);
  await assert.rejects(shorten(url, async () => { throw new TypeError('offline'); }), /Can’t reach/);
});
