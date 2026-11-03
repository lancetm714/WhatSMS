// SMS text helpers.
//
// One SMS PDU holds at most 160 GSM-7 characters (70 UCS-2 for non-GSM text).
// When a message is sent as a concatenated/multipart SMS, each part carries a
// 6-byte UDH header, so the usable size is 153 GSM-7 characters (67 UCS-2).
// 306 chars = 2 parts, 459 chars = 3 parts.

function normalizeSmsText(text) {
  return String(text)
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ');
}

// Split into standalone SMS bodies. Never cut a UTF-16 surrogate pair in half:
// a lone surrogate is what turns an emoji into "¿" on the receiving phone.
function splitSmsBody(text, max) {
  const out = normalizeSmsText(text);
  if (!max || max <= 0 || out.length <= max) return [out];

  const parts = [];
  let rest = out;
  while (rest.length > max) {
    let cut = rest.lastIndexOf(' ', max);
    if (cut < Math.floor(max / 2)) cut = max;

    // Back off one code unit if the cut would land inside a surrogate pair.
    const code = rest.charCodeAt(cut - 1);
    if (code >= 0xD800 && code <= 0xDBFF) cut -= 1;

    if (cut <= 0) cut = max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest.length) parts.push(rest);
  return parts;
}

// multipart: one request; Textbee/Android divide it into concatenated parts, so
//            the recipient sees a single message and the phone does not fail.
// separate:  legacy behaviour; each chunk is its own SMS and its own request.
function buildSmsParts(text, mode = 'multipart', maxLength = 306) {
  const normalized = normalizeSmsText(text);
  if (!normalized) return [];
  if (mode === 'separate') return splitSmsBody(normalized, maxLength);
  return [normalized];
}

module.exports = { normalizeSmsText, splitSmsBody, buildSmsParts };
