# Link shortener

This repository has two versions:

- **GitHub Pages version** (`docs/`): live at https://manimaran17.github.io/link-shortener/
- **Full app** (`src/`, `public/`): adds a form and click counts, but needs a server

## GitHub Pages version

Visitors paste a long URL, choose **Generate** and get a short URL. GitHub Pages
can't save links, so the free service [is.gd](https://is.gd/) makes and stores
them. It receives every long URL entered. Each visitor's recent links are listed
only in their own browser.

### Your own fixed links

Lines in [`docs/links.json`](https://github.com/manimaran17/link-shortener/edit/main/docs/links.json)
also work as `manimaran17.github.io/link-shortener/<ending>`. The file is public.
Add new lines inside the existing `{ }`; every line except the last ends with a comma:

    {
      "example": "https://example.com/",
      "my-link": "https://example.com/a/very/long/address"
    }

## Full app

Turn long links into short ones, with optional custom endings and click counts.
Needs Node.js 22.13 or newer. There are no packages to install.

    npm start      # http://localhost:3000
    npm run dev    # restarts when server code changes
    npm test

Links are saved in `data/links.db` (SQLite).

### Settings (environment variables)

| Name       | Default          | Purpose                                             |
| ---------- | ---------------- | --------------------------------------------------- |
| `PORT`     | `3000`           | Port to listen on                                   |
| `HOST`     | `127.0.0.1`      | Address to listen on; the default is this PC only   |
| `BASE_URL` | the request host | Public address for short links, e.g. `https://go.example.com` |
| `DB_PATH`  | `data/links.db`  | Database file                                       |

**Before putting it online:** there is no sign-in, so anyone who can reach the
app can see, create and delete links. Add a login and rate limiting first.

### API

| Request                   | Result                                         |
| ------------------------- | ---------------------------------------------- |
| `GET /api/links`          | All links, newest first                        |
| `POST /api/links`         | Create one: `{"url": "...", "code": "optional"}` |
| `DELETE /api/links/:code` | Delete one                                     |
| `GET /:code`              | Redirect to the long link and count a click    |
