// Rebuilds the site twice a month, which downloads Luke again.
// API.Bible requires stored text to be refreshed at least every 30 days.
// REFRESH_HOOK_URL is a Netlify build hook (an address that starts a build).
export default async () => {
  const hook = process.env.REFRESH_HOOK_URL;
  if (!hook) throw new Error("REFRESH_HOOK_URL is not set, so the text was not refreshed.");
  const res = await fetch(hook, { method: "POST" });
  if (!res.ok) throw new Error(`The build hook returned ${res.status}.`);
};

export const config = { schedule: "0 9 1,15 * *" };
