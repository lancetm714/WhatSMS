# Changelog

All notable changes to WhatSMS are documented here. This project follows
[Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-30

### Added

- **Segment-aware pacing.** A message with N SMS segments now waits
  `SMS_SEND_DELAY_MS + (N - 1) × SMS_SEGMENT_DELAY_MS` before sending
  (default 10 s + 2 s per extra segment).
- **Automatic broadcast batching.** After `SMS_BATCH_SEGMENTS` segments
  (default 20) have been sent, new sends pause for `SMS_BATCH_COOLDOWN_MS`
  (default 10 minutes) and the remaining rows resume automatically, even across
  restarts. `SMS_BATCH_SEGMENTS=0` disables batching.
- The GUI Config panel shows the active batching setting.

## [1.1.8] - 2026-11-03

### Fixed

- The dashboard no longer labels a carrier-accepted message as "Delivered".
  It now logs **Sent (carrier accepted, no delivery confirmation)** when textbee
  reports only `sent`, and **Delivered (handset confirmed)** when the carrier
  confirms delivery. This makes it possible to tell whether a message actually
  reached the handset.

## [1.1.7] - 2026-11-03

### Changed

- Removed the duplicate **Destination** row from the GUI Config panel. The
  Destinations section above already lists them; Config now shows Version,
  Provider and Max parts.

## [1.1.6] - 2026-11-03

### Changed

- `SMS_MAX_PARTS` now defaults to `0` (no cap), so long messages go out as one
  concatenated SMS. The previous 3-part cap was a workaround for the single-line
  GUI test input, not a delivery limit; `2` or `3` remain available for carriers
  that mishandle very long messages.
- The GUI Config panel shows the active max-parts setting (`No cap` or a number).

## [1.1.5] - 2026-11-03

### Fixed

- The GUI **Test SMS** message field is now a multi-line textarea. It was a
  single-line input, so pasting a multi-line message silently replaced the
  newlines with spaces before the message was queued.
- The outbox now renders message bodies with `pre-wrap`, so stored line breaks
  are visible in the GUI.

## [1.1.4] - 2026-11-03

### Changed

- Messages that must be divided now split at a natural boundary: a line or
  paragraph first, then the end of a sentence, then a word. The sample
  announcement now splits between the prayer list and the verse instead of
  cutting the verse mid-sentence.

## [1.1.3] - 2026-11-03

### Added

- The GUI Config panel now shows the running WhatSMS version, read from
  `package.json`. The version is also returned by `/api/config` and
  `/api/status`, and logged at startup.

## [1.1.2] - 2026-11-03

### Fixed

- Long messages keep their line breaks. Concatenated SMS with 5+ parts can have
  their newlines flattened by some carriers/handsets when reassembled;
  `SMS_MAX_PARTS` (default `3`) now keeps each outgoing message within the safe
  range and splits longer text into additional messages.
- CRLF (`\r\n`), bare CR, and Unicode line/paragraph separators are normalized to
  `\n` before sending.

## [1.1.1] - 2026-11-03

### Fixed

- The GUI Config panel now shows the active provider and destination instead of
  staying at `-`. Config is cached for new SSE clients, included in the init
  event, and exposed via `GET /api/config`; it refreshes when WhatsApp connects
  or a destination is added/removed.
- Deleting a destination from the GUI normalizes the number first, so formatted
  values such as `+1 (717) 349-2292` remove the stored entry correctly.

## [1.1.0] - 2026-11-03

### Added

- Reliable delivery: persistent SQLite outbox with exponential-backoff retries
  and textbee delivery-status polling.
- `SMS_SPLIT_MODE` with a new `multipart` default. Long messages are sent in one
  request and delivered as a single concatenated SMS instead of several texts.
- `SMS_DRY_RUN=true` to exercise the full WhatsApp/outbox pipeline without
  calling textbee, plus `POST /api/preview` and a **Preview (no send)** button in
  the GUI for checking encoding, character and segment counts.
- Send pacing (`SMS_SEND_DELAY_MS`) and a carrier send-limit cooldown
  (`SMS_COOLDOWN_MS`).
- Destination management from the GUI and WhatsApp (`!dest add/remove/list`).
- Automatic WhatsApp reconnect with exponential backoff after disconnects.
- Self-healing destination normalization on startup.

### Changed

- Destinations are normalized to 10-digit national numbers and validated before
  being queued or dialed; invalid numbers are rejected in the GUI and `!dest add`.
- Carrier "invalid number" failures are treated as permanent instead of being
  retried.
- Long messages are normalized to GSM-7 friendly punctuation where possible.

### Fixed

- 11-digit US numbers (`1XXXXXXXXXX`) causing carrier "Error Invalid Number"
  replies and repeated error texts.
- A stray `¿` at the start of a part when a split landed inside an emoji.
- Chromium profile lock errors on container restart.
- Group name lookups falling back to the group id.
- Log timestamps now render in the viewer's local time.

## [1.0.0] - 2026-07-16

### Added

- WhatsApp → SMS one-direction relay via textbee.dev.
- Multi-destination support.
- Web GUI with live logs (SSE), QR pairing and a stats dashboard.
- Group chat support with `(GroupName) SenderName:` prefixes.
- Destination management via the GUI or WhatsApp commands.
- SQLite persistence across restarts.
- Docker image published to `ghcr.io/lancetm714/whatsms`.

[1.2.0]: https://github.com/lancetm714/WhatSMS/compare/v1.1.8...v1.2.0
[1.1.8]: https://github.com/lancetm714/WhatSMS/compare/v1.1.7...v1.1.8
[1.1.7]: https://github.com/lancetm714/WhatSMS/compare/v1.1.6...v1.1.7
[1.1.6]: https://github.com/lancetm714/WhatSMS/compare/v1.1.5...v1.1.6
[1.1.5]: https://github.com/lancetm714/WhatSMS/compare/v1.1.4...v1.1.5
[1.1.4]: https://github.com/lancetm714/WhatSMS/compare/v1.1.3...v1.1.4
[1.1.3]: https://github.com/lancetm714/WhatSMS/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/lancetm714/WhatSMS/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/lancetm714/WhatSMS/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/lancetm714/WhatSMS/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/lancetm714/WhatSMS/releases/tag/v1.0.0
