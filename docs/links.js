// The site lives at /link-shortener/, so the first path segment is its root.
export const root = `/${location.pathname.split('/')[1]}/`;

/** Returns [ending, url] pairs from links.json, skipping anything that isn't a web link. */
export async function loadLinks() {
  const res = await fetch(`${root}links.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error('links.json could not be loaded');
  return Object.entries(await res.json()).filter(([, url]) => /^https?:\/\//i.test(url));
}
