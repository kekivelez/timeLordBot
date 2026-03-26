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

### Channel Filtering Implementation (2026-03-26)

**Status:** SUCCESS — Feature implemented and documented

**Approach:**
- Environment variable `CHANNEL_IDS` for comma-separated Discord channel ID whitelist
- Parsing: `process.env.CHANNEL_IDS?.split(',').map(id => id.trim()).filter(Boolean)` with fallback to empty array
- Backward compatible: empty/unset = monitor all channels
- Filter check: early return pattern in messageCreate handler

**Files Modified:**
- `.env.example` - Added CHANNEL_IDS documentation
- `src/index.js` - Parsing, filtering logic, startup logging
- `README.md` - Configuration instructions for getting channel IDs

**Key Decisions:**
- Environment-based config (follows DISCORD_TOKEN pattern)
- No external dependencies
- Discord.js cache used for channel name resolution
- Startup logging shows channel names when cached, falls back to IDs

---

### Time Parser Implementation (2026-03-26)
- Built regex-based time parser with 6 distinct patterns for maximum flexibility
- Pattern matching order matters: most specific patterns first (HH:MM before HH)
- Overlap detection prevents double-matching (e.g., "at 19:30 UTC" shouldn't match as both "at 19:30" and "at 30")
- Results sorted by text position to preserve user's intended order
- Smart date inference: times that have already passed today roll to tomorrow
- Handles complex cases like comma-separated times ("16, 18, and 22 utc")
- Supports multiple formats: "12 utc", "19:30 UTC", "at 20", "3pm utc", "midnight"

### Date Context Propagation Enhancement (2026-03-26)

**Build Status:** SUCCESS — All 81 tests passing (43 original + 38 new)

**Date parsing now supports:**
- Explicit month+day: "March 28 at 17 utc", "Mar 28th at 12:30"
- Tomorrow/today: "tomorrow at 3pm", "today at 17 utc"
- Next weekday: "next friday at 20", "next monday at 12 utc"
- Numeric dates: "on 3/28 at 12 utc" (M/D format for US context)
- Date context propagation: "March 28 at 12 and 18 utc" applies date to both times

**Hybrid parsing approach:**
- Extract date contexts and track positions
- Match explicit date+time combos first (before time-only patterns)
- Match standalone times
- Apply most recent date context to standalone times
- Skip overlaps to avoid re-matching

**Key implementation decisions:**
- Pattern ordering is critical: date+time patterns placed first to avoid partial matching
- Year inference: past month+day dates roll to next year
- Weekday resolution: "next {weekday}" always finds next occurrence (1-7 days ahead)
- Smart inference respected: "today at X" skips tomorrow rollover (honors user intent)
- Midnight + explicit date uses date-aware path instead of today/tomorrow inference

**Test results:**
- 81 total tests: 81 passing, 0 failing
- 43 original tests: ✅ All passing (zero regression)
- 38 new date parsing tests: ✅ All passing
- Full coverage: all date formats, edge cases, negative patterns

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

### Explicit Date Parsing Enhancement (2026-03-26)

**Build Status:** SUCCESS — All 43 existing tests still passing

**New features added:**
- Added 5 new date+time pattern types that process BEFORE time-only patterns
- Supports month-based dates: "March 28 at 17 utc", "Mar 28th at 17:30"
- Supports relative dates: "tomorrow at 3pm", "today at 17 utc"
- Supports weekday resolution: "next friday at 20", "next monday at 12 utc"
- Supports numeric dates: "on 3/28 at 12 utc" (M/D format for US context)
- All date patterns support both 24-hour and AM/PM time formats

**Implementation approach:**
- Date+time patterns placed first in pattern array to avoid partial matching by time-only patterns
- Refactored `parseTimeMatch()` to handle both date+time and time-only types
- Smart year inference: if month+day+time has passed, roll to next year
- Weekday resolution: "next {weekday}" always finds next occurrence (1-7 days ahead)
- Explicit "today" skips the usual smart inference (no tomorrow rollover)
- Preserved backward compatibility: all 43 existing tests pass unchanged

**Key learnings:**
- Pattern ordering is CRITICAL: date+time must come before time-only to prevent the time portion from being matched independently
- Different date formats need different inference rules: explicit dates use year rollover, relative dates like "tomorrow" are straightforward
- "today at X" should NOT apply smart inference — users who say "today" mean today, even if the time passed

### Bare Weekday Parsing Support (2026-03-26)

**Build Status:** SUCCESS — All 91 tests passing (81 existing + 10 new bare weekday tests)

**Bug fixed:** "monday at 15 utc" was being ignored as a date context — parser only recognized "next monday" but not bare "monday". The weekday was silently dropped, causing "monday at 15 utc" to resolve using smart tomorrow inference instead of the correct Monday.

**Changes to src/timeParser.js:**
- Added `bare_weekday` date context pattern with negative lookbehind to avoid conflicting with `next_weekday`
- Added `bare_weekday_time` date+time combo pattern (e.g., "monday at 15 utc", "wednesday 14:30 utc")
- Supports both full names (monday-sunday) and abbreviations (mon-sun)
- Supports optional "at" keyword: "monday at 15" and "monday 14:30" both work
- Logic differs from "next weekday": if today IS the target weekday and time hasn't passed → use today; if time has passed → next week. For other weekdays, find next occurrence (1-6 days ahead).

**Key implementation details:**
- Negative lookbehind `(?<!\bnext\s)` prevents bare weekday patterns from matching inside "next monday" phrases
- bare_weekday_time patterns placed AFTER next_weekday_time in dateTimePatterns array so "next" prefix takes priority
- bare_weekday date context placed AFTER next_weekday in dateContextPatterns for same reason

**Coordination with Bender:**
- Bender added 10 comprehensive test cases covering edge cases (same-day with past/future times, abbreviations, multiple weekdays, case insensitivity)
- All tests passing without modification; implementation aligned perfectly with test expectations
- Zero regression: all 81 existing tests maintain 100% pass rate
