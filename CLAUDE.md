# Luke Memorizer

Read BRIEF.md first. It holds the goals, current state, plan, and lessons from v1.

Rules for this repo:
- Never commit API keys. Keys go in `.env` (gitignored) or Netlify environment variables.
- `legacy/luke-memorizer-v1.html` is the working v1 app. Keep it as reference; do not edit it.
- Keep the app static (plain HTML/CSS/JS, no framework needed) unless a build step clearly earns its keep. Deploys to Netlify.
- Test speech and scroll behavior in desktop Chrome and Android Chrome.
