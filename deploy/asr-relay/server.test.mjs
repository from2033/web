import test from "node:test";
import assert from "node:assert/strict";
import { allowedOrigins, clientIp, originAllowed } from "./guards.mjs";

test("only permits explicitly configured browser origins", () => {
  const origins = allowedOrigins("https://web.5656ai.com,http://localhost:3000");
  assert.equal(originAllowed("https://web.5656ai.com", origins), true);
  assert.equal(originAllowed("https://example.com", origins), false);
  assert.equal(originAllowed("", origins), false);
});

test("uses the first proxy-provided client address", () => {
  assert.equal(clientIp({ "x-forwarded-for": "203.0.113.8, 172.18.0.2" }), "203.0.113.8");
  assert.equal(clientIp({ "x-real-ip": "203.0.113.9" }), "203.0.113.9");
});
