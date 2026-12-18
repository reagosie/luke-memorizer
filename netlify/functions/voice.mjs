// Sends the verse recordings, which are kept in the site's private file storage (Netlify Blobs).
// "npm run upload" puts them there. The password check runs before this, as for every page.
import { getStore } from "@netlify/blobs";

const TYPES = { ogg: "audio/ogg", json: "application/json" };

export default async (request, context) => {
  const { name } = context.params;
  const type = TYPES[name.split(".").pop()];
  const body = type && await getStore("voice").get(name, { type: "stream" });
  if (!body) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  // A changed recording gets a new file name, so browsers can keep the sound files. The lists do change.
  const keep = type === TYPES.ogg ? "private, max-age=2592000, immutable" : "private, no-cache";
  return new Response(body, { headers: { "content-type": type, "cache-control": keep } });
};

export const config = { path: "/data/voice/:name" };
