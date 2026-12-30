import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { createApp } from './server.js';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
const dbPath = process.env.DB_PATH ?? fileURLToPath(new URL('../data/links.db', import.meta.url));

mkdirSync(dirname(dbPath), { recursive: true });
createApp({ store: createStore(dbPath), baseUrl: process.env.BASE_URL }).listen(port, host, () => {
  console.log(`Link shortener running at http://${host === '127.0.0.1' ? 'localhost' : host}:${port}`);
});
