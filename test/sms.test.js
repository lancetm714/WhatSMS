const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSmsText, splitSmsBody, buildSmsParts, estimateSegments } = require('../sms');

const hasLoneSurrogate = (s) => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);

test('normalizes smart punctuation to GSM-7 friendly characters', () => {
  assert.equal(normalizeSmsText('“Hello” — it’s fine…'), '"Hello" - it\'s fine...');
});

test('normalizes CRLF and Unicode line separators to LF', () => {
  assert.equal(normalizeSmsText('a\r\nb\rc\u2028d\u2029e'), 'a\nb\nc\nd\ne');
});

test('multipart mode caps a message at SMS_MAX_PARTS', () => {
  const text = 'line of text\n'.repeat(60).trim(); // ~780 chars, 6 segments
  assert.ok(estimateSegments(text).parts > 3);
  const parts = buildSmsParts(text, 'multipart', 306, 3);
  assert.ok(parts.length >= 2);
  for (const part of parts) assert.ok(estimateSegments(part).parts <= 3, part.length);
  assert.equal(parts.join('').replace(/\s+/g, ''), text.replace(/\s+/g, ''));
});

test('splits prefer a line boundary over cutting a sentence', () => {
  const text = 'Section A\n' + 'x'.repeat(300) + '\nSection B\n' + 'y'.repeat(300);
  const parts = buildSmsParts(text, 'multipart', 306, 3);
  assert.equal(parts.length, 2);
  assert.match(parts[0], /Section A/);
  assert.ok(
    parts[0].endsWith('Section B') || parts[1].startsWith('Section B'),
    'split should land on the Section B line boundary'
  );
});

test('splits prefer sentence boundaries when there are no newlines', () => {
  const text = 'This is a sentence. '.repeat(35).trim();
  const parts = buildSmsParts(text, 'multipart', 306, 3);
  assert.equal(parts.length, 2);
  for (const part of parts) {
    assert.ok(part.endsWith('.'), JSON.stringify(part.slice(-20)));
  }
});

test('maxParts 0 disables the cap', () => {
  const parts = buildSmsParts('x'.repeat(1000), 'multipart', 306, 0);
  assert.equal(parts.length, 1);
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

test('estimates GSM-7 segment counts', () => {
  assert.deepEqual(estimateSegments('hello'), { encoding: 'GSM-7', characters: 5, parts: 1 });
  assert.equal(estimateSegments('a'.repeat(160)).parts, 1);
  assert.equal(estimateSegments('a'.repeat(161)).parts, 2);
  assert.equal(estimateSegments('a'.repeat(306)).parts, 2);
  assert.equal(estimateSegments('a'.repeat(307)).parts, 3);
});

test('estimates UCS-2 segment counts for emoji/unicode', () => {
  assert.equal(estimateSegments('😀').encoding, 'UCS-2');
  assert.equal(estimateSegments('😀').characters, 2);
  assert.equal(estimateSegments('😀'.repeat(35)).parts, 1);
  assert.equal(estimateSegments('😀'.repeat(36)).parts, 2);
});
