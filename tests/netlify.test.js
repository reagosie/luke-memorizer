import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getStore } from "@netlify/blobs";
import { BlobsServer } from "@netlify/blobs/server";
import login from "../netlify/edge-functions/login.js";
import password from "../netlify/edge-functions/password.js";
import voice from "../netlify/functions/voice.mjs";

const address = "https://example.test/listen.html";
const site = { next: () => new Response("the site") };
const withPassword = (value) => { globalThis.Netlify = { env: { get: () => value } }; };
const type = (text, next = "/listen.html?ch=8") => login(new Request(
  `https://example.test/login?next=${encodeURIComponent(next)}`, { method: "POST", body: new URLSearchParams({ password: text }) }));

test("the password page blocks visitors, and the right password opens the site", async () => {
  withPassword("blue boat");
  const blocked = await password(new Request(`${address}?ch=8`), site);
  assert.equal(blocked.status, 401);
  assert.match(await blocked.text(), /action="\/login\?next=%2Flisten.html%3Fch%3D8"/);
  const forged = new Request(address, { headers: { cookie: "luke_pass=wrong" } });
  assert.equal((await password(forged, site)).status, 401);
  const wrong = await type("red boat");
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get("set-cookie"), null);

  const opened = await type("blue boat");
  assert.equal(opened.status, 303);
  assert.equal(opened.headers.get("location"), "https://example.test/listen.html?ch=8");
  const cookie = opened.headers.get("set-cookie").split(";")[0];
  const inside = await password(new Request(address, { headers: { cookie } }), site);
  assert.equal(await inside.text(), "the site");

  withPassword("new password"); // a changed password locks out old devices
  assert.equal((await password(new Request(address, { headers: { cookie } }), site)).status, 401);
});

test("after the password, the browser never goes to another site", async () => {
  withPassword("blue boat");
  for (const next of ["https://bad.test/", "//bad.test/x", "/\\bad.test", "javascript:alert(1)", "/login", "http://["]) {
    assert.equal((await type("blue boat", next)).headers.get("location"), "https://example.test/", next);
  }
});

test("without SITE_PASSWORD the site stays locked", async () => {
  withPassword(undefined);
  assert.equal((await password(new Request(address), site)).status, 503);
  assert.equal((await type("")).status, 503);
});

test("recordings come out of the file storage, and unknown names do not", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "luke-blobs-"));
  const server = new BlobsServer({ directory, token: "test" });
  const { port } = await server.start();
  t.after(async () => { await server.stop(); await rm(directory, { recursive: true }); });
  delete globalThis.Netlify; // set by the password tests
  // Netlify passes the storage address to functions in this variable.
  const storage = { edgeURL: `http://localhost:${port}`, siteID: "test", token: "test" };
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify(storage)).toString("base64");
  await getStore("voice").set("abc.ogg", new Blob(["sound"]));

  const get = (name) => voice(new Request("https://example.test/"), { params: { name } });
  const found = await get("abc.ogg");
  assert.equal(await found.text(), "sound");
  assert.equal(found.headers.get("content-type"), "audio/ogg");
  assert.equal((await get("missing.ogg")).status, 404);
  assert.equal((await get("abc.exe")).status, 404);
});
