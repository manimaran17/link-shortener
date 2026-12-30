import { loadLinks, root } from './links.js';

const list = document.getElementById('links');
const status = document.getElementById('status');

function row([code, url]) {
  const li = document.getElementById('row').content.cloneNode(true).firstElementChild;
  const shortUrl = `${location.origin}${root}${encodeURIComponent(code)}`;
  const short = li.querySelector('.short');
  short.href = shortUrl;
  short.textContent = shortUrl.replace(/^https?:\/\//, '');
  const long = li.querySelector('.long');
  long.textContent = url;
  long.title = url;
  const button = li.querySelector('.copy');
  button.setAttribute('aria-label', `Copy ${shortUrl}`);
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Can’t copy';
    }
    setTimeout(() => { button.textContent = 'Copy'; }, 1500);
  });
  return li;
}

try {
  const links = await loadLinks();
  list.replaceChildren(...links.map(row));
  status.textContent = links.length ? '' : 'No links yet.';
} catch {
  status.textContent = 'The links can’t be loaded. Check links.json for a missing comma or quote mark.';
}
