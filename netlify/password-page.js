// Shared by the two password functions in edge-functions/. The password is SITE_PASSWORD in
// Netlify's environment variables. The browser keeps a cookie for a year, so each device asks once.
export const COOKIE = "luke_pass";

export async function tokenFor(password) {
  const bytes = new TextEncoder().encode(`luke-memorizer:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

const page = (body, status) => new Response(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Luke Memorizer</title>
<style>body{font:18px system-ui;max-width:320px;margin:20vh auto;padding:0 16px;color-scheme:light dark}
input,button{font:inherit;width:100%;padding:10px;margin-top:10px;box-sizing:border-box}</style></head>
<body>${body}</body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

export const locked = () => page("<p>SITE_PASSWORD is not set in Netlify, so the site is locked.</p>", 503);

/** The password form. After the right password, the browser goes to `next`, a path on this site. */
export const form = (next, note = "") => page(`<form method="post" action="/login?next=${encodeURIComponent(next)}">
<label>Password<input type="password" name="password" autocomplete="current-password" autofocus required></label>
<button>Open</button></form><p>${note}</p>`, 401);
