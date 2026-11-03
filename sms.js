// SMS text helpers.
//
// One SMS PDU holds at most 160 GSM-7 characters (70 UCS-2 for non-GSM text).
// When a message is sent as a concatenated/multipart SMS, each part carries a
// 6-byte UDH header, so the usable size is 153 GSM-7 characters (67 UCS-2).
// 306 chars = 2 parts, 459 chars = 3 parts.

function normalizeSmsText(text) {
  return String(text)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2028\u2029\u0085]/g, '\n')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ');
}

// Prefer a natural boundary so a split does not cut a sentence in half.
function findSplitPoint(rest, max) {
  const min = Math.floor(max / 2);

  // Paragraph/line boundary first.
  let cut = rest.lastIndexOf('\n', max);
  if (cut >= min) return cut;

  // Then the end of a sentence.
  cut = Math.max(
    rest.lastIndexOf('. ', max),
    rest.lastIndexOf('! ', max),
    rest.lastIndexOf('? ', max)
  );
  if (cut >= min) return cut + 1;

  // Then a word boundary.
  cut = rest.lastIndexOf(' ', max);
  if (cut >= min) return cut;

  return max;
}

// Split into standalone SMS bodies. Never cut a UTF-16 surrogate pair in half:
// a lone surrogate is what turns an emoji into "¿" on the receiving phone.
function splitSmsBody(text, max) {
  const out = normalizeSmsText(text);
  if (!max || max <= 0 || out.length <= max) return [out];

  const parts = [];
  let rest = out;
  while (rest.length > max) {
    let cut = findSplitPoint(rest, max);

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

// Characters representable in GSM-7. Extension characters count as two units.
const GSM7_BASIC = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡' +
  'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
);
const GSM7_EXT = new Set('^{}\\[~]|€');

// Work out how many network segments a message needs. Useful for previews and
// for logging what a dry run would have sent.
function estimateSegments(text) {
  const value = String(text);
  let gsm7 = true;
  let gsm7Length = 0;
  for (const ch of value) {
    if (GSM7_BASIC.has(ch)) gsm7Length += 1;
    else if (GSM7_EXT.has(ch)) gsm7Length += 2;
    else { gsm7 = false; break; }
  }

  if (gsm7) {
    return {
      encoding: 'GSM-7',
      characters: gsm7Length,
      parts: gsm7Length <= 160 ? 1 : Math.ceil(gsm7Length / 153),
    };
  }

  return {
    encoding: 'UCS-2',
    characters: value.length,
    parts: value.length <= 70 ? 1 : Math.ceil(value.length / 67),
  };
}

// Some carriers/handsets mishandle very long concatenated SMS (5+ parts) and
// flatten line breaks while reassembling. Keep each outgoing message within a
// small number of parts and split the text into more messages beyond that.
function splitByMaxParts(text, maxParts) {
  const normalized = normalizeSmsText(text);
  if (!maxParts || maxParts <= 0) return [normalized];

  const info = estimateSegments(normalized);
  if (info.parts <= maxParts) return [normalized];

  const perMessage = info.encoding === 'GSM-7' ? maxParts * 153 : maxParts * 67;
  return splitSmsBody(normalized, perMessage);
}

// multipart: one request; Textbee/Android divide it into concatenated parts, so
//            the recipient sees a single message and the phone does not fail.
//            Capped at SMS_MAX_PARTS so long texts split into a few messages.
// separate:  legacy behaviour; each chunk is its own SMS and its own request.
function buildSmsParts(text, mode = 'multipart', maxLength = 306, maxParts = 0) {
  const normalized = normalizeSmsText(text);
  if (!normalized) return [];
  if (mode === 'separate') return splitSmsBody(normalized, maxLength);
  return splitByMaxParts(normalized, maxParts);
}

module.exports = { normalizeSmsText, splitSmsBody, buildSmsParts, estimateSegments };
