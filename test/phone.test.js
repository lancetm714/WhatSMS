const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePhone, isValidPhone } = require('../phone');

test('strips a US country code from every common input shape', () => {
  const expected = '7173492292';
  for (const raw of [
    '+17173492292',
    '17173492292',
    '+1 (717) 349-2292',
    '1-717-349-2292',
    '717.349.2292',
    '717 349 2292',
    '0017173492292',
  ]) {
    assert.equal(normalizePhone(raw, '1'), expected, raw);
  }
});

test('leaves an already-normalized number alone', () => {
  assert.equal(normalizePhone('7173492292', '1'), '7173492292');
});

test('accepts valid NANP numbers', () => {
  for (const number of ['7173492292', '7173010189', '2125550123']) {
    assert.equal(isValidPhone(number, '1'), true, number);
  }
});

test('rejects the 11-digit values that trigger carrier "Invalid Number" replies', () => {
  assert.equal(isValidPhone('17173492292', '1'), false);
  assert.equal(isValidPhone('17173010189', '1'), false);
});

test('rejects malformed NANP numbers', () => {
  for (const number of [
    '717349229',    // too short
    '71734922922',  // too long
    '0173492292',   // area code starts with 0
    '7170492292',   // exchange starts with 0
    '717349229',    // 9 digits
    '9113492292',   // N11 area code
    '7174112292',   // N11 exchange
    'abcdefghij',
    '',
  ]) {
    assert.equal(isValidPhone(number, '1'), false, number);
  }
});

test('normalization is idempotent', () => {
  for (const raw of ['+1 (717) 349-2292', '17173492292', '7173010189']) {
    const once = normalizePhone(raw, '1');
    assert.equal(normalizePhone(once, '1'), once, raw);
  }
});

test('non-US country codes keep the national number intact', () => {
  assert.equal(normalizePhone('+442079460958', '44'), '2079460958');
  assert.equal(isValidPhone('2079460958', '44'), true);
});
