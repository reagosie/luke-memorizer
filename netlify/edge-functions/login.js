// Checks a typed password. It has its own address so that guesses can be limited
// without limiting normal page loads.
import { COOKIE, form, locked, tokenFor } from "../password-page.js";

/** Where to go next. Only addresses on this site are allowed. */
function destination(request) {
  const { origin, searchParams } = new URL(request.url);
  try {
    const next = new URL(searchParams.get("next") ?? "/", origin);
    if (next.origin === origin && next.pathname !== "/login") return next.pathname + next.search;
  } catch { /* not an address */ }
  return "/";
}

export default async (request) => {
  const password = Netlify.env.get("SITE_PASSWORD");
  if (!password) return locked();
  const next = destination(request);
  if (request.method !== "POST") return form(next);

  const typed = (await request.formData().catch(() => new FormData())).get("password");
  if (typed !== password) return form(next, "That is not the password.");
  return new Response(null, {
    status: 303,
    headers: {
      location: new URL(request.url).origin + next,
      "set-cookie": `${COOKIE}=${await tokenFor(password)}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`,
      "cache-control": "no-store",
    },
  });
};

// At most 10 tries a minute from one internet address.
export const config = { path: "/login", rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] } };
