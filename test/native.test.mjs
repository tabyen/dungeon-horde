import { test } from "node:test";
import assert from "node:assert/strict";

// Simulate the native shell: a webkit message handler plus the injected state.
const posts = [];
globalThis.window = {
  webkit: { messageHandlers: { crawler: { postMessage: (m) => posts.push(m) } } },
  __CRAWLER_NATIVE: { platform: "ios" },
  __CRAWLER_NATIVE_STATE: { "crawler-name": "Ash" },
};

const { native, store } = await import("../js/native.js");

test("native reports the shell platform and forwards messages", () => {
  assert.equal(native.active, true);
  assert.equal(native.platform, "ios");
  native.haptic("hurt");
  native.keepAwake(true);
  assert.equal(native.share("room code"), true);
  assert.deepEqual(
    posts.map((p) => p.type),
    ["haptic", "keepAwake", "share"]
  );
  assert.equal(posts[0].kind, "hurt");
  assert.equal(posts[1].on, true);
});

test("store prefers native state and mirrors writes to the bridge", () => {
  assert.equal(store.get("crawler-name"), "Ash");
  posts.length = 0;
  store.set("crawler-best", "123");
  assert.equal(store.get("crawler-best"), "123");
  assert.deepEqual(posts[0], { type: "save", key: "crawler-best", value: "123" });
  store.remove("crawler-best");
  assert.equal(store.get("crawler-best"), null);
  assert.deepEqual(posts[1], { type: "save", key: "crawler-best", value: null });
});
