const $ = (id) => document.getElementById(id);
const form = $('form');
const list = $('links');
const status = $('status');
const error = $('error');
const submit = form.querySelector('button');

$('prefix').textContent = `${location.host}/`;

async function api(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw new Error('Can’t reach the server. Check that it’s running.');
  }
  if (res.status === 204) return null;
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

async function copy(button, text) {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Can’t copy';
  }
  setTimeout(() => { button.textContent = 'Copy'; }, 1500);
}

function row(link) {
  const li = $('row').content.cloneNode(true).firstElementChild;
  const short = li.querySelector('.short');
  short.href = link.shortUrl;
  short.textContent = link.shortUrl.replace(/^https?:\/\//, '');
  const long = li.querySelector('.long');
  long.textContent = link.url;
  long.title = link.url;
  li.querySelector('.clicks').textContent = `${link.clicks} ${link.clicks === 1 ? 'click' : 'clicks'}`;

  const copyButton = li.querySelector('.copy');
  copyButton.setAttribute('aria-label', `Copy ${link.shortUrl}`);
  copyButton.addEventListener('click', () => copy(copyButton, link.shortUrl));

  const deleteButton = li.querySelector('.delete');
  deleteButton.setAttribute('aria-label', `Delete ${link.shortUrl}`);
  deleteButton.addEventListener('click', async () => {
    if (!confirm(`Delete ${link.shortUrl}? Anyone using it will see an error.`)) return;
    try {
      await api(`/api/links/${link.code}`, { method: 'DELETE' });
    } catch (err) {
      status.textContent = err.message;
      return;
    }
    await refresh();
  });
  return li;
}

async function refresh() {
  try {
    const links = await api('/api/links');
    list.replaceChildren(...links.map(row));
    status.textContent = links.length ? '' : 'No links yet. Paste one above to get started.';
  } catch (err) {
    status.textContent = err.message;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  error.textContent = '';
  submit.disabled = true;
  try {
    await api('/api/links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: $('url').value, code: $('code').value.trim() }),
    });
    form.reset();
    await refresh();
  } catch (err) {
    error.textContent = err.message;
  } finally {
    submit.disabled = false;
    $('url').focus();
  }
});

// Pick up new clicks after visiting a short link in another tab.
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
refresh();
