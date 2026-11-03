const config = require('./config');

// North American Numbering Plan: NXX-NXX-XXXX, where N is 2-9.
const NANP_RE = /^[2-9]\d{2}[2-9]\d{6}$/;
const N11_RE = /^[2-9]11$/;

function configuredCountryCode() {
  return String(config.sms.countryCode || '').replace(/\D/g, '');
}

// Convert anything a user might paste into the national format used for dialing.
// For the default country code (1) that means a bare 10-digit NANP number:
//   "+1 (717) 349-2292" -> "7173492292"
//   "17173492292"       -> "7173492292"
//   "717.349.2292"      -> "7173492292"
function normalizePhone(raw, countryCode = configuredCountryCode()) {
  if (typeof raw !== 'string') return '';
  let n = raw.trim().replace(/[\s\-().]/g, '');
  if (!n) return '';
  n = n.replace(/^00/, '+').replace(/^\+/, '');
  if (!/^\d+$/.test(n)) return '';

  const cc = String(countryCode || '').replace(/\D/g, '');
  if (!cc || !n.startsWith(cc)) return n;

  const national = n.slice(cc.length);
  // Strip the country code only when the remainder is a plausible national number.
  // NANP national numbers are exactly 10 digits; don't turn an 11-digit typo into
  // a different valid-looking number.
  if (cc === '1' ? national.length === 10 : national.length >= 6 && national.length <= 13) {
    return national;
  }
  return n;
}

// Reject numbers the carrier will bounce with "Error Invalid Number".
function isValidPhone(number, countryCode = configuredCountryCode()) {
  if (typeof number !== 'string' || !/^\d+$/.test(number)) return false;

  const cc = String(countryCode || '').replace(/\D/g, '');
  if (cc === '1') {
    if (number.length !== 10 || !NANP_RE.test(number)) return false;
    const area = number.slice(0, 3);
    const exchange = number.slice(3, 6);
    if (N11_RE.test(area) || N11_RE.test(exchange)) return false;
    return true;
  }

  return number.length >= 6 && number.length <= 15;
}

module.exports = { normalizePhone, isValidPhone };
