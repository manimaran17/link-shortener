import { loadLinks, root } from './links.js';

const message = document.getElementById('message');
try {
  const code = decodeURIComponent(location.pathname.slice(root.length).replace(/\/$/, ''));
  const match = (await loadLinks()).find(([ending]) => ending === code);
  if (match) location.replace(match[1]);
  else message.textContent = 'This short link doesn’t exist.';
} catch {
  message.textContent = 'This link can’t be opened right now.';
}
