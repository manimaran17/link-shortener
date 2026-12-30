import { cleanUrl, shorten } from './shorten.js';

const $ = (id) => document.getElementById(id);
const KEY = 'link-shortener-history';
const MAX_HISTORY = 20;
const submit = $('form').querySelector('button');

function readHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}
let history = readHistory();

function saveHistory(next) {
  history = next.slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(KEY, JSON.stringify(history));
  } catch { /* Storage is off: the list just lasts until the page closes. */ }
  drawHistory();
}

// For browsers that block the clipboard API, such as those built into other apps.
function copyFallback(text) {
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;opacity:0';
  document.body.append(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  return copied;
}

async function copy(button, text) {
  let copied = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    copied = copyFallback(text);
    button.focus();
  }
  button.textContent = copied ? 'Copied' : 'Can’t copy';
  setTimeout(() => { button.textContent = 'Copy'; }, 1500);
}

function drawHistory() {
  $('history').hidden = history.length === 0;
  $('links').replaceChildren(...history.map(({ short, long }) => {
    const li = $('row').content.cloneNode(true).firstElementChild;
    const link = li.querySelector('.short');
    link.href = short;
    link.textContent = short.replace('https://', '');
    const original = li.querySelector('.long');
    original.textContent = long;
    original.title = long;
    const button = li.querySelector('.copy');
    button.setAttribute('aria-label', `Copy ${short}`);
    button.addEventListener('click', () => copy(button, short));
    return li;
  }));
}

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  $('error').textContent = '';
  $('result').hidden = true;
  submit.disabled = true;
  submit.textContent = 'Generating…';
  try {
    const long = cleanUrl($('url').value);
    const short = await shorten(long);
    $('short').href = short;
    $('short').textContent = short;
    $('result').hidden = false;
    saveHistory([{ short, long }, ...history.filter((item) => item.short !== short)]);
  } catch (err) {
    $('error').textContent = err.message;
    $('url').focus();
  } finally {
    submit.disabled = false;
    submit.textContent = 'Generate';
  }
});

$('copy').addEventListener('click', () => copy($('copy'), $('short').href));
$('clear').addEventListener('click', () => saveHistory([]));
drawHistory();
