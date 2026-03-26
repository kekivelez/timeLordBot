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

### Time Parser Implementation (2026-03-26)
- Built regex-based time parser with 6 distinct patterns for maximum flexibility
- Pattern matching order matters: most specific patterns first (HH:MM before HH)
- Overlap detection prevents double-matching (e.g., "at 19:30 UTC" shouldn't match as both "at 19:30" and "at 30")
- Results sorted by text position to preserve user's intended order
- Smart date inference: times that have already passed today roll to tomorrow
- Handles complex cases like comma-separated times ("16, 18, and 22 utc")
- Supports multiple formats: "12 utc", "19:30 UTC", "at 20", "3pm utc", "midnight"

### Project Structure
- **src/index.js**: Main Discord bot with message handler
- **src/timeParser.js**: Core parsing logic (pure function, testable)
- **tests/timeParser.test.js**: Comprehensive test suite (43 tests)
- Uses ES modules (`"type": "module"` in package.json)

### Discord Integration
- Requires MESSAGE_CONTENT intent (privileged gateway intent in Discord developer portal)
- Bot checks `message.author.id === client.user.id` to avoid self-replies
- Also skips other bots with `message.author.bot` check
- Graceful error handling to avoid spam on parsing failures

### 2026-03-26: Initial build completion with Bender

**Build Status:** SUCCESS — All 43 tests passing

**Deliverables completed:**
- Full Discord bot implementation with client setup and message handler
- Time parser with 6 regex patterns, overlap detection, smart date inference
- Regex-based architecture decision documented and implemented
- Dependencies installed (discord.js, vitest)
- Environment template and documentation ready
- Bot safety: self-reply prevention, bot-skip, graceful error handling

**Coordination notes:**
- Parser module integrates seamlessly with 100% test pass rate
- Regex patterns handle complex cases: overlaps, comma-separated times, AM/PM formats
- Ready for Azure B-series VPS deployment pending Discord API configuration
