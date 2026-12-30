import { DatabaseSync } from 'node:sqlite';
import { randomInt } from 'node:crypto';

// No 0/O, 1/l/I: codes stay readable when typed by hand.
const ALPHABET = '23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_LENGTH = 6;

const randomCode = () =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export function createStore(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS links (
      id         INTEGER PRIMARY KEY,
      code       TEXT NOT NULL UNIQUE,
      url        TEXT NOT NULL,
      clicks     INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);
  const insert = db.prepare(
    'INSERT INTO links (code, url, created_at) VALUES (?, ?, ?) ON CONFLICT(code) DO NOTHING',
  );
  const select = db.prepare('SELECT code, url, clicks, created_at AS createdAt FROM links WHERE code = ?');
  const selectAll = db.prepare('SELECT code, url, clicks, created_at AS createdAt FROM links ORDER BY id DESC');
  const click = db.prepare('UPDATE links SET clicks = clicks + 1 WHERE code = ?');
  const del = db.prepare('DELETE FROM links WHERE code = ?');

  return {
    /** Returns the new link, or null if the requested custom code is taken. */
    create(url, customCode) {
      const now = new Date().toISOString();
      if (customCode) {
        return insert.run(customCode, url, now).changes ? select.get(customCode) : null;
      }
      for (let i = 0; i < 10; i++) {
        const code = randomCode();
        if (insert.run(code, url, now).changes) return select.get(code);
      }
      throw new Error('Could not generate a unique code');
    },
    get: (code) => select.get(code),
    list: () => selectAll.all(),
    recordClick: (code) => click.run(code),
    remove: (code) => del.run(code).changes > 0,
    close: () => db.close(),
  };
}
