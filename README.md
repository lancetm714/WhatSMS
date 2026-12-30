# WhatSMS

<p align="center">
  <img src="whatsms-logo.png" alt="WhatSMS Logo" width="200">
</p>

WhatsApp → SMS relay. Messages sent to a WhatsApp number are forwarded as SMS to configured phone numbers via [textbee.dev](https://textbee.dev) (Android SMS gateway).

## Features

- **WhatsApp → SMS**: One-direction relay from WhatsApp to SMS
- **Reliable delivery**: Outbox queue with automatic retry/backoff and delivery-status polling (handles 429/5xx/timeouts and phone-offline failures — no manual resending)
- **Multi-destination**: Send to multiple phone numbers per message
- **Group support**: Shows `(GroupName) SenderName:` prefix in SMS
- **Web GUI**: Live logs (SSE), QR code display, destination management, outbox (pending/failed with resend), stats
- **Long messages**: Sent as one concatenated SMS instead of several texts
- **Safe testing**: Dry-run mode and a no-send preview of encoding/segment counts
- **Dockerized**: Ready for Synology NAS deployment
- **Persistent**: SQLite storage, survives restarts

## Quick Start

1. Install the [textbee.dev](https://textbee.dev) Android app and get an API key + device ID
2. Copy `.env.example` to `.env` and fill in your config
3. Run:

```
npm install
node index.js
```

4. Open http://localhost:3000, scan the QR code with WhatsApp
5. Add destination phone numbers in the GUI or via WhatsApp commands

## WhatsApp Commands

| Command | Description |
|---------|-------------|
| `!dest add +1234567890` | Add SMS destination |
| `!dest remove +1234567890` | Remove destination |
| `!dest list` | List destinations |
| `!status` | Relay statistics |
| `!help` | Show commands |

## Docker

```
docker compose up -d
```

Images are published to `ghcr.io/lancetm714/whatsms` as `:latest`, `:1.1`,
`:1.2.0` and `:sha-<commit>`. Pin a version tag in production. See
[CHANGELOG.md](CHANGELOG.md) for release notes.

## Environment

| Variable | Description |
|----------|-------------|
| `TEXBEE_API_KEY` | textbee.dev API key |
| `TEXBEE_DEVICE_ID` | textbee.dev device ID |
| `TEXBEE_BASE_URL` | textbee API base URL (default: `https://api.textbee.dev`) |
| `TEXBEE_TIMEOUT_MS` | HTTP timeout for textbee requests (default: `20000`) |
| `DEFAULT_DESTINATION` | Fallback SMS number |
| `PORT` | Web GUI port (default: 3000) |
| `HEADLESS` | Set to `false` to see the browser |
| `PUPPETEER_EXECUTABLE_PATH` | Custom Chrome path |
| `SMS_MAX_ATTEMPTS` | Max send attempts before marking failed (default: `10`) |
| `SMS_RETRY_BASE_MS` | Initial retry delay (default: `5000`) |
| `SMS_RETRY_MAX_MS` | Max retry delay cap (default: `1800000`, 30 min) |
| `SMS_SEND_DELAY_MS` | Minimum gap between SMS sends (default: `10000`; set `0` to disable) |
| `SMS_COOLDOWN_MS` | Pause all sends this long after a device/carrier send-limit error (default: `300000`, 5 min) |
| `SMS_DRY_RUN` | `true` runs the full queue/worker path but never calls textbee — nothing is texted (default: `false`) |
| `SMS_SPLIT_MODE` | `multipart` (default): one request, Textbee/Android concatenates the parts so it arrives as one message. `separate`: split into standalone SMS (old behaviour) |
| `SMS_MAX_PARTS` | Max concatenated parts per message in `multipart` mode (default: `0` = no cap, one long message; set `2` or `3` if a carrier mangles very long messages) |
| `SMS_MAX_LENGTH` | Used only by `SMS_SPLIT_MODE=separate`: characters per outgoing SMS (default: `306` = 2 parts, `459` = 3 parts, `0` = no split) |
| `SMS_SEGMENT_DELAY_MS` | Extra delay per additional SMS segment (default: `2000`; a 5-segment message waits `SMS_SEND_DELAY_MS + 4 × SMS_SEGMENT_DELAY_MS` before sending) |
| `SMS_BATCH_SEGMENTS` | Pause after this many segments have been sent (default: `20`; `0` = never pause) |
| `SMS_BATCH_COOLDOWN_MS` | Pause length after a batch (default: `600000`, 10 min) |
| `SMS_WORKER_INTERVAL_MS` | Outbox worker sweep interval (default: `5000`) |
| `SMS_POLL_INTERVAL_MS` | Delivery-status re-poll interval (default: `15000`) |
| `SMS_DELIVERY_FIRST_CHECK_MS` | Delay before first delivery check (default: `3000`) |
| `SMS_COUNTRY_CODE` | Country code to strip before sending, e.g. `1` turns `+17173010189` into `7173010189` (default: `1`; set empty to disable normalization and validation) |

## How delivery works

Incoming WhatsApp messages are enqueued into a persistent outbox (SQLite) and a
background worker sends them. Each send is retried with exponential backoff on
transient failures (rate limits, 5xx, timeouts, device offline). Once textbee
accepts a message it returns a `smsBatchId`, which the worker polls until the
message reaches `sent`/`delivered` (or `failed`, in which case it is retried).
Pending and failed messages are visible in the GUI and can be manually resent
or discarded.

### Testing without texting anyone

Three levels, from safest to most realistic:

1. **Unit tests** — `npm test` exercises normalization, multipart/separate
   splitting, emoji safety and segment counts. Nothing leaves the machine.
2. **Preview** — click **Preview (no send)** in the GUI, or call
   `POST /api/preview` with `{"message":"..."}`. It returns the detected
   encoding, character count, segment count, and how many messages/parts each
   mode would produce. Nothing is queued.
3. **Dry run** — set `SMS_DRY_RUN=true`. Messages go through the real WhatsApp
   listener and outbox worker, and the log shows what would be sent, but the
   textbee API is never called. Remove it to go live.

The GUI **Send** button only queues the one number you type into the Test SMS
box; it never uses the destination list, so it is safe for a one-off real test.

### Long messages

A single SMS PDU holds 160 GSM-7 characters (70 for Unicode/emoji), and 153
characters per part when the message is concatenated. So a long message cannot
fit in one PDU — but it does not have to become several separate texts either.

With `SMS_SPLIT_MODE=multipart` (the default) WhatSMS sends the whole body in one
request. The Textbee Android app calls `SmsManager.divideMessage()` and
`sendMultipartTextMessage()`, so the carrier delivers it as a concatenated
multipart SMS and the recipient's phone shows one message. 306 characters is
two parts, 459 is three, and so on.

By default `SMS_MAX_PARTS=0`, so the whole body goes as one concatenated
message (a 654-character message is 5 parts and arrives as one text). A few
carriers or handsets mishandle very long concatenation — if line breaks come
through as spaces or parts arrive separately, set `SMS_MAX_PARTS=3` to keep each
message within three parts and split anything longer into additional messages
(a 654-character message then goes out as 3 parts + 2 parts).

Set `SMS_SPLIT_MODE=separate` to restore the old behaviour where each chunk is a
standalone SMS sent as its own request (use `SMS_MAX_LENGTH` to choose the chunk
size). Splitting also avoids cutting emoji in half, which is what produces a
stray `¿` at the start of a part.

### Broadcast pacing

Carriers count SMS **segments**, not messages, and will silently drop or filter
a large burst sent from a consumer SIM. Broadcasting a 755-character message to
13 recipients is 65 segments. WhatSMS now paces that automatically:

- Each send waits `SMS_SEND_DELAY_MS` (default 10 s), plus
  `SMS_SEGMENT_DELAY_MS` for every segment beyond the first. A 5-segment message
  waits 10 s + 4 × 2 s = 18 s before it goes out.
- After `SMS_BATCH_SEGMENTS` segments (default 20), new sends pause for
  `SMS_BATCH_COOLDOWN_MS` (default 10 min). Deferred messages stay in the outbox
  and resume automatically after the cooldown, even across restarts.

For the example above (13 × 5 = 65 segments) that becomes four batches of four
recipients with a 10-minute pause between them, instead of one 2-minute burst.
Set `SMS_BATCH_SEGMENTS=0` to disable batching, or tune the values to match your
carrier's limits.

### "Error Invalid Number" replies

Those texts come from the carrier, not from textbee. They arrive on the gateway
phone when the number handed to the phone is not a valid 10-digit national
number (most often an 11-digit `1XXXXXXXXXX` value). With `SMS_COUNTRY_CODE=1`,
WhatSMS normalizes every destination to 10 digits and rejects anything that is
not a valid NANP number (bad area code/exchange, N11 codes, wrong length) before
it is queued or dialed. Look for `Invalid destination` in the logs; nothing is
sent to a number that fails validation.

If a number is valid 10-digit but the carrier still rejects it, the number is
likely a landline or VoIP line that cannot receive SMS. Test it by sending a
plain text from the gateway phone itself.
