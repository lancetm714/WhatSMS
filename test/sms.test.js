const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSmsText, splitSmsBody, buildSmsParts } = require('../sms');

const hasLoneSurrogate = (s) => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);

test('normalizes smart punctuation to GSM-7 friendly characters', () => {
  assert.equal(normalizeSmsText('“Hello” — it’s fine…'), '"Hello" - it\'s fine...');
});

test('multipart mode sends the whole message in one request', () => {
  const text = 'word '.repeat(70).trim(); // 349 chars
  const parts = buildSmsParts(text, 'multipart', 306);
  assert.equal(parts.length, 1);
  assert.equal(parts[0], text);
});

test('separate mode splits at the requested length', () => {
  const text = 'word '.repeat(70).trim();
  const parts = buildSmsParts(text, 'separate', 306);
  assert.equal(parts.length, 2);
  for (const part of parts) assert.ok(part.length <= 306, part.length);
});

test('separate mode supports three parts', () => {
  const text = 'x'.repeat(1000);
  const parts = buildSmsParts(text, 'separate', 459);
  assert.equal(parts.length, 3);
  for (const part of parts) assert.ok(part.length <= 459, part.length);
});

test('splitting never cuts a surrogate pair in half', () => {
  const text = 'a'.repeat(305) + '😀' + 'b'.repeat(400);
  for (const part of splitSmsBody(text, 306)) {
    assert.equal(hasLoneSurrogate(part), false, JSON.stringify(part.slice(-5)));
  }
});

test('empty input produces no parts', () => {
  assert.deepEqual(buildSmsParts('', 'multipart', 306), []);
});
