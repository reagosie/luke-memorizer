// Runs before every page and file, so the NIV text is not public.
// Without the cookie that login.js gives, it shows the password form instead.
import { COOKIE, form, locked, tokenFor } from "../password-page.js";

export default async (request, context) => {
  const password = Netlify.env.get("SITE_PASSWORD");
  if (!password) return locked();
  const cookies = (request.headers.get("cookie") ?? "").split(/;\s*/);
  if (cookies.includes(`${COOKIE}=${await tokenFor(password)}`)) return context.next();
  const { pathname, search } = new URL(request.url);
  return form(pathname + search);
};

// login.js answers /login itself and never shows anything from the site.
export const config = { path: "/*", excludedPath: "/login" };
