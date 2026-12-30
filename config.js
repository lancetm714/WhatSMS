const path = require('path');
const fs = require('fs');

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

module.exports = {
  dataDir: process.env.DATA_DIR || path.join(__dirname, 'data'),
  defaultDestination: process.env.DEFAULT_DESTINATION || '',
  port: parseInt(process.env.PORT || '3000', 10),
  textbee: {
    apiKey: process.env.TEXBEE_API_KEY || '',
    deviceId: process.env.TEXBEE_DEVICE_ID || '',
    baseUrl: process.env.TEXBEE_BASE_URL || 'https://api.textbee.dev',
    timeoutMs: parseInt(process.env.TEXTBEE_TIMEOUT_MS || '20000', 10),
  },
  sms: {
    maxAttempts: parseInt(process.env.SMS_MAX_ATTEMPTS || '10', 10),
    retryBaseMs: parseInt(process.env.SMS_RETRY_BASE_MS || '5000', 10),
    retryMaxMs: parseInt(process.env.SMS_RETRY_MAX_MS || '1800000', 10),
    sendDelayMs: parseInt(process.env.SMS_SEND_DELAY_MS || '10000', 10),
    cooldownMs: parseInt(process.env.SMS_COOLDOWN_MS || '300000', 10),
    maxLength: parseInt(process.env.SMS_MAX_LENGTH !== undefined ? process.env.SMS_MAX_LENGTH : '306', 10),
    splitMode: String(process.env.SMS_SPLIT_MODE || 'multipart').toLowerCase() === 'separate' ? 'separate' : 'multipart',
    maxParts: parseInt(process.env.SMS_MAX_PARTS !== undefined ? process.env.SMS_MAX_PARTS : '0', 10),
    segmentDelayMs: parseInt(process.env.SMS_SEGMENT_DELAY_MS !== undefined ? process.env.SMS_SEGMENT_DELAY_MS : '2000', 10),
    batchSegments: parseInt(process.env.SMS_BATCH_SEGMENTS !== undefined ? process.env.SMS_BATCH_SEGMENTS : '20', 10),
    batchCooldownMs: parseInt(process.env.SMS_BATCH_COOLDOWN_MS !== undefined ? process.env.SMS_BATCH_COOLDOWN_MS : '600000', 10),
    dryRun: /^(1|true|yes|on)$/i.test(String(process.env.SMS_DRY_RUN || '')),
    workerIntervalMs: parseInt(process.env.SMS_WORKER_INTERVAL_MS || '5000', 10),
    pollIntervalMs: parseInt(process.env.SMS_POLL_INTERVAL_MS || '15000', 10),
    deliveryFirstCheckMs: parseInt(process.env.SMS_DELIVERY_FIRST_CHECK_MS || '3000', 10),
    countryCode: process.env.SMS_COUNTRY_CODE !== undefined ? process.env.SMS_COUNTRY_CODE : '1',
  },
  puppeteerExecutablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
};
