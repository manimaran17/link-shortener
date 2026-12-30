import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('docs/links.json is valid: safe endings and web links only', () => {
  const links = JSON.parse(readFileSync(new URL('../docs/links.json', import.meta.url), 'utf8'));
  for (const [code, url] of Object.entries(links)) {
    assert.match(code, /^[A-Za-z0-9_-]+$/, `ending "${code}"`);
    assert.match(new URL(url).protocol, /^https?:$/, `link for "${code}"`);
  }
});
