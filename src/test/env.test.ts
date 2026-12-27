import { strict as assert } from "node:assert";
import { test } from "node:test";
import { convertEnv, maskEnv, parseEnv, toObject } from "../env";

test("parses basic, exported and quoted entries", () => {
  const parsed = parseEnv(
    [
      "# comment",
      "PLAIN=hello",
      "export TOKEN='abc:123'",
      'QUOTED="a\\nb"',
      "EMPTY=",
      "UNQUOTED=value # trailing comment",
    ].join("\n")
  );
  assert.deepEqual(
    parsed.entries.map((e) => [e.key, e.value]),
    [
      ["PLAIN", "hello"],
      ["TOKEN", "abc:123"],
      ["QUOTED", "a\nb"],
      ["EMPTY", ""],
      ["UNQUOTED", "value"],
    ]
  );
  assert.equal(parsed.entries[1].exported, true);
  assert.equal(parsed.entries[2].quote, "double");
  assert.equal(parsed.issues.length, 0);
});

test("reports invalid lines and unbalanced quotes as errors", () => {
  const parsed = parseEnv('NOT A LINE\nBROKEN="oops\nOK=1');
  assert.equal(parsed.issues.filter((i) => i.severity === "error").length, 2);
  assert.equal(parsed.entries.length, 2);
});

test("warns on duplicate keys and the later value wins", () => {
  const parsed = parseEnv("A=1\nA=2");
  assert.equal(parsed.issues.length, 1);
  assert.match(parsed.issues[0].message, /Duplicate key A/);
  assert.equal(toObject(parsed).A, "2");
});

test("masking hides values but keeps keys", () => {
  const parsed = parseEnv("SECRET=hunter2\nexport TOKEN='abc'\nEMPTY=");
  const masked = maskEnv(parsed);
  assert.match(masked, /^SECRET=•+$/m);
  assert.match(masked, /^export TOKEN=•+$/m);
  assert.match(masked, /^EMPTY=$/m);
  assert.ok(!masked.includes("hunter2"));
  assert.ok(!masked.includes("abc"));
});

test("exports JSON, YAML and .env.example", () => {
  const parsed = parseEnv("A=1\nB=two\nA=override");
  assert.deepEqual(JSON.parse(convertEnv(parsed, "json")), { A: "override", B: "two" });
  assert.match(convertEnv(parsed, "yaml"), /A: override/);
  assert.equal(convertEnv(parsed, "example"), "A=\nB=\n");
});
