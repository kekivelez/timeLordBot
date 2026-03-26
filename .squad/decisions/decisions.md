# Decisions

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
