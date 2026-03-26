# Project Context

- **Owner:** Cristian Velez
- **Project:** timeLordBot — A Discord bot that monitors channels for messages containing time references and replies with Discord-formatted timestamps (`<t:unix:format>`)
- **Stack:** Node.js, Discord.js, deployed on Azure B-series VPS
- **Created:** 2026-03-26

## Key Requirements

- Monitor a Discord channel for messages containing time mentions
- Parse times like "12 utc", "19:30 UTC", "at 20"
- Reply with Discord markdown timestamp format (e.g., `<t:1234567890:F>`)
- Assume all times are UTC
- Smart date inference: if the time has passed today, assume tomorrow
- Bot must not reply to itself

## Learnings

<!-- Append new learnings below. Each entry is something lasting about the project. -->

### 2026-03-26: Test suite created for timeParser module

**Test Coverage Strategy:**
- Created `tests/timeParser.test.js` with 50+ test cases covering the time parser contract
- Used fixed `now` parameter (`2026-03-26T15:00:00Z`) for deterministic tests
- Test categories: basic parsing, AM/PM formats, smart date inference, midnight boundaries, multiple times, natural language embedding, negative cases (non-times), Discord format validation, edge cases, return structure

**Key Test Design Decisions:**
- Times at or before current time → scheduled for tomorrow
- Times after current time → scheduled for today
- Negative tests ensure parser doesn't match: plain numbers, phone numbers, scores, versions, years, percentages
- All tests verify Discord timestamp format: `<t:NUMBER:F>` pattern
- Parser contract: `parseTimesFromMessage(text, now?)` returns `[{ original, unix, discordFormat }]`

**Test Framework:**
- Added vitest ^1.4.0 as dev dependency
- Test scripts: `npm test` (run once), `npm run test:watch` (watch mode)
- Using vitest's describe/it/expect pattern (Jest-compatible)

**File Paths:**
- Tests: `tests/timeParser.test.js`
- Parser module: `src/timeParser.js` (to be implemented by Fry)

### 2026-03-26: Test suite verification and build completion

**Build Status:** SUCCESS — All 43 tests passing against Fry's implementation

**Test Results:**
- 43 test cases: 43 passed, 0 failed
- Coverage: All parsing patterns, edge cases, negative cases validated
- Parser contract verified: `parseTimesFromMessage(text, now?)` returns `[{ original, unix, discordFormat }]`
- Discord format validation: All outputs match `<t:NUMBER:F>` pattern
- Smart date inference: All date rollover logic validated

**Key validations:**
- Times before 15:00 UTC → scheduled for tomorrow (2026-03-27)
- Times after 15:00 UTC → scheduled for today (2026-03-26)
- Midnight edge cases handled correctly
- Negative cases: parser correctly rejects non-time patterns
- Multiple times in single message: all parsed and sorted by position
- Natural language embedding: times extracted from sentences

**Integration success:**
- Fry's implementation passes tests without modification
- Test suite provides regression protection for future parser changes

