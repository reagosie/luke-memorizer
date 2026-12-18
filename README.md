# Luke Memorizer

Tools for memorizing the Gospel of Luke (NIV). See BRIEF.md for goals and plan.

`legacy/` holds the v1 single-file app (word-by-word recitation with speech recognition).

`legacy/launch-local-server.bat` opens `luke-memorizer.html`, but the file is now named `luke-memorizer-v1.html`. If the page is not found, change the name in the browser's address bar.

## Running it

Run `npm install` once (needs Node 22.12 or newer). After getting the text (below), run `npm start` and open http://localhost:8080. Run the tests with `npm test`.

- `public/` is the site: one HTML file per page, with shared code in `public/js/`.
- Listen and finish plays recordings of the verses, made ahead of time (see "The recordings" below). API.Bible requires permission for text-to-speech; Reagan confirmed on 2026-12-18 that this, and storing the recordings on the password-protected site, is approved.
- `netlify/` holds the password page, the function that sends the recordings, and the job that refreshes the text twice a month. These run only on Netlify, not on localhost.
- Netlify needs three environment variables: `API_BIBLE_KEY`, `SITE_PASSWORD` and `REFRESH_HOOK_URL` (a build hook).

## Getting the text

1. Copy `.env.example` to `.env` and add your API.Bible key.
2. Run `node scripts/fetch-luke.mjs`. It writes `public/data/luke.json`.

Git ignores both files. Run the script again at least every 30 days, because API.Bible requires stored text to be refreshed.

## The recordings

`tools/voice/` reads all of Luke with the Kokoro voice model on this computer, in two voices: Heart and Michael. The files go to `public/data/voice/`, which Git ignores.

1. Once: `npm install --prefix tools/voice` (about 500 MB, and the first recording downloads the 330 MB model).
2. `npm run record` makes the recordings that are missing. The first time takes hours. It can be stopped and started again.
3. `npm run upload` sends new recordings to the site's private storage (Netlify Blobs). It needs two lines in `.env`:
   - `NETLIFY_SITE_ID`: in Netlify, the Project ID on the project's general configuration page.
   - `NETLIFY_AUTH_TOKEN`: in Netlify, a personal access token from your user settings, under Applications. It gives access to your whole Netlify account, so treat it like a password.

To correct a name, change its entry in `tools/voice/pronounce.js`, then run steps 2 and 3. Only the verses with that name are made again.

If the NIV text of a verse changes, its old recording is no longer used. The device's own voice reads that verse until you run `npm run fetch` and then steps 2 and 3.
