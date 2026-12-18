# Luke Memorizer

Tools for memorizing the Gospel of Luke (NIV). See BRIEF.md for goals and plan.

`legacy/` holds the v1 single-file app (word-by-word recitation with speech recognition).

`legacy/launch-local-server.bat` opens `luke-memorizer.html`, but the file is now named `luke-memorizer-v1.html`. If the page is not found, change the name in the browser's address bar.

## Getting the text

1. Copy `.env.example` to `.env` and add your API.Bible key.
2. Run `node scripts/fetch-luke.mjs` (needs Node 20.12 or newer). It writes `data/luke.json`.

Git ignores both files. Run the script again at least every 30 days, because API.Bible requires stored text to be refreshed.
