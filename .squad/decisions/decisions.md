# Decisions

## Channel Filtering via Environment Variable

**Date:** 2026-03-26  
**Author:** Fry (Backend Dev)  
**Status:** Implemented

### Decision

Implement channel filtering using CHANNEL_IDS environment variable (comma-separated Discord channel IDs) to restrict bot monitoring to specific channels.

### Context

Bot originally monitored ALL channels. Feature request: allow operators to whitelist specific channels.

### Rationale

- **Simplicity:** No database needed for a simple whitelist
- **Environment-based:** Follows existing pattern (DISCORD_TOKEN already in .env)
- **Backward Compatible:** Empty/unset = monitor ALL channels (existing behavior)
- **No Code Deps:** Uses built-in Discord.js channel cache for name resolution

### Implementation Details

- **Env Var:** `CHANNEL_IDS` - comma-separated list (e.g., "123456,789012,345678")
- **Parsing:** `process.env.CHANNEL_IDS?.split(',').map(id => id.trim()).filter(Boolean)` with fallback to empty array
- **Filter Location:** Early return in messageCreate handler after bot/author checks
- **Startup Logging:** Shows channel names when available in cache, falls back to IDs if not cached yet

### Files Modified

- `.env.example` - Added CHANNEL_IDS with documentation
- `src/index.js` - Added parsing, filtering logic, and startup logging
- `README.md` - Added instructions for getting channel IDs and configuration

### Trade-offs

**Pros:**
- Zero external dependencies
- Simple configuration via .env
- Backward compatible
- Fast filter check (early return)

**Cons:**
- No dynamic reconfiguration (requires bot restart)
- Manual channel ID lookup required
- No exclusion list (only whitelist support)

---

## Regex-Based Time Parsing Architecture

**Date:** 2026-03-26  
**Author:** Fry (Backend Dev)  
**Status:** Implemented

### Decision

Use lightweight regex-based time parsing instead of NLP libraries for the TimeLord Discord bot.

### Context

The bot needs to parse time mentions from Discord messages like "12 utc", "at 19:30", "3pm utc", etc.

### Rationale

**Why regex over NLP:**
- Lightweight: No heavy dependencies (node-nlp, chrono-node would add significant bundle size)
- Predictable: Regex patterns give deterministic, testable results
- Fast: Regex is extremely performant for this use case
- Sufficient: The required time formats are well-defined and limited in scope

**Pattern Specificity Order:**
Patterns are evaluated most-specific first to avoid false matches:
1. HH:MM with optional am/pm and UTC
2. "midnight" keyword
3. HH with am/pm
4. HH with UTC suffix
5. "at HH" standalone
6. Comma-separated list times

**Overlap Prevention:**
Each match tracks its text position. Later patterns skip overlapping regions to prevent "at 19:30 UTC" from matching as both "at 19:30" and "at 30".

### Implementation Details

- **Module:** `src/timeParser.js` (pure function, independently testable)
- **Test Coverage:** 43 comprehensive tests including edge cases
- **Smart Date Inference:** Times that passed today roll to tomorrow
- **Text Order Preservation:** Results maintain the order they appear in the message

### Trade-offs

**Pros:**
- No external parsing dependencies
- Fast and predictable
- Easy to extend with new patterns
- Comprehensive test coverage validates behavior

**Cons:**
- Won't handle natural language dates ("next Friday", "March 27")
- Limited to explicit time mentions
- Regex maintenance if pattern requirements grow significantly

### Future Considerations

If users request natural language date parsing, consider:
- Adding `chrono-node` for date parsing while keeping regex for times
- Hybrid approach: regex for simple cases, NLP library for complex ones

## Date Context Propagation Fix

**Date:** 2026-03-26  
**Author:** Fry (Backend Dev)  
**Status:** Implemented

### Decision

Implement hybrid parsing to propagate date contexts to multiple times in the same message.

### Context

Date parsing wasn't propagating to subsequent times:
- "March 28 at 12 and 18 utc" only matched March 28 for the first time (12), not the second (18)
- "tomorrow at 12, 15, and 20 utc" only matched tomorrow for 2 of 3 times
- "January 1 at midnight" was using time-only inference instead of the explicit date

### Solution

Implemented a 5-step hybrid parsing approach:

1. **Extract Date Contexts**: First pass identifies date mentions (month+day, "tomorrow", "next friday") and their text positions
2. **Match Explicit Date+Time Combos**: Pattern match "March 28 at 17 utc" style expressions to preserve full original text
3. **Match Standalone Times**: Pattern match times like "at 18 utc", "and 20 utc", comma-separated times
4. **Apply Date Context**: For standalone times, apply the most recent date context that appears before them in the text
5. **Skip Overlaps**: If a standalone time was already matched as part of an explicit combo, skip it

### Impact

- All 81 tests pass (43 original + 38 new)
- Date contexts now propagate naturally to subsequent times
- Original text preservation maintained for explicit date+time combos
- Midnight with dates correctly uses the date-aware path instead of today/tomorrow inference

### Trade-offs

**Pros:**
- Natural and intuitive behavior for users
- Maintains backward compatibility
- No additional dependencies
- Comprehensive test coverage

**Cons:**
- Increased parsing complexity (5-step process vs. simple regex)
- May need refinement if date context precedence rules change
- Potential ambiguity in complex multi-date messages

## Bare Weekday Parsing Support

**Date:** 2026-03-26  
**Author:** Fry (Backend Dev)  
**Status:** Implemented

### Decision

Bare weekday names (with or without "next") are now valid date contexts. The behavior differs slightly:
- **"next monday"**: Always 1-7 days ahead, never today (existing behavior, unchanged)
- **"monday"** (bare): Next occurrence, but if today IS Monday and the time hasn't passed yet, it means today. If the time has passed, it means next Monday.

Abbreviated forms (mon, tue, wed, thu, fri, sat, sun) are also supported.

### Rationale

When someone says "monday at 15 utc" on a Monday at 10:00, they almost certainly mean today. But if it's already 16:00, they'd mean next week. This matches natural language intuition. The "next" prefix explicitly skips today, which is why "next monday" always goes forward.

### Implementation Details

**Changes to src/timeParser.js:**
- Added `bare_weekday` date context pattern with negative lookbehind `(?<!\bnext\s)` to avoid conflicting with `next_weekday`
- Added `bare_weekday_time` date+time combo pattern (e.g., "monday at 15 utc", "wednesday 14:30 utc")
- Supports both full names (monday-sunday) and abbreviations (mon-sun)
- Supports optional "at" keyword: "monday at 15" and "monday 14:30" both work

**Pattern Priority:**
- bare_weekday_time patterns placed AFTER next_weekday_time in dateTimePatterns array so "next" prefix takes priority
- bare_weekday date context placed AFTER next_weekday in dateContextPatterns for same reason
- Negative lookbehind `(?<!\bnext\s)` prevents bare weekday patterns from matching inside "next monday" phrases

### Test Coverage

**Build Status:** SUCCESS — All 91 tests passing (81 existing + 10 new bare weekday tests)

- Forward weekday resolution: "monday at 15 utc" → March 30, "friday at 20 utc" → March 27
- Same-day edge cases: "thursday at 12 utc" (past time) → April 2 (next week)
- HH:MM format: "wednesday 14:30 utc" → works correctly
- Multiple bare weekdays in one message: both resolved independently
- Case insensitivity: "Monday" mixed case works same as lowercase
- Abbreviated weekdays: "wed at 12 utc" → April 1

### Trade-offs

**Pros:**
- Natural user input without "next" prefix
- Smart same-day detection improves UX
- Backward compatible: "next monday" behavior unchanged
- Comprehensive test coverage

**Cons:**
- Adds regex complexity with negative lookbehind
- Same-day logic requires careful reasoning
- Pattern ordering is critical and fragile
