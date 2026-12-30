const SERVICE = 'https://is.gd/create.php';
const MAX_URL = 5000;

/** Adds a missing https://, and rejects anything that isn't a web link. */
export function cleanUrl(input) {
  let value = input.trim();
  if (!value) throw new Error('Paste a long URL first.');
  // "example.com/page" and "example.com:8080" have no scheme; "mailto:x" does.
  if (!/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(value)) value = `https://${value}`;
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('That doesn’t look like a valid URL.');
  }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) {
    throw new Error('Enter a web address, like https://example.com/page.');
  }
  if (url.href.length > MAX_URL) throw new Error(`URLs can be up to ${MAX_URL} characters.`);
  return url.href;
}

/** Asks is.gd for a short URL. */
export async function shorten(longUrl, fetcher = fetch) {
  let body;
  try {
    const res = await fetcher(`${SERVICE}?format=json&url=${encodeURIComponent(longUrl)}`, {
      signal: AbortSignal.timeout(15000),
      referrerPolicy: 'no-referrer',
    });
    body = await res.json();
  } catch {
    throw new Error('Can’t reach the shortening service. Check your connection and try again.');
  }
  if (/^https:\/\/is\.gd\/\w+$/.test(body?.shorturl)) return body.shorturl;
  if (body?.errorcode === 1) throw new Error('is.gd doesn’t accept this URL. Check it and try again.');
  if (body?.errorcode === 3) throw new Error('Too many links made just now. Wait a minute and try again.');
  throw new Error('The shortening service isn’t working right now. Try again later.');
}
