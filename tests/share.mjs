import { test } from "node:test";
import assert from "node:assert/strict";
import { shareGame } from "../src/game/share.ts";
const url = "https://example.org/christmas/";
test("share sheet receives game URL and cancellation leaves clipboard intact", async () => {
  let payload,
    copied = false;
  const browser = {
    share: async (data) => {
      payload = data;
    },
    clipboard: {
      writeText: async () => {
        copied = true;
      },
    },
  };
  assert.equal(await shareGame(url, browser), "shared");
  assert.equal(payload.url, url);
  browser.share = async () => {
    throw new DOMException("Cancelled", "AbortError");
  };
  assert.equal(await shareGame(url, browser), "cancelled");
  assert.equal(copied, false);
});
test("unsupported sharing copies the link and clipboard denial offers manual copy", async () => {
  let copied;
  const clipboard = {
    writeText: async (text) => {
      copied = text;
    },
  };
  assert.equal(await shareGame(url, { clipboard }), "copied");
  assert.equal(copied, url);
  assert.equal(await shareGame(url, {}), "manual");
});
