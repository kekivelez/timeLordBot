# TimeLord Bot Examples

## How it works

When someone posts a message containing a time, the bot automatically replies with Discord-formatted timestamps.

### Example 1: Simple UTC time
```
User: "Pass opens at 12 utc"

Bot: 🕐 **Time(s) detected:**

**at 12 utc** → <t:1234567890:F> | <t:1234567890:R>
```

### Example 2: Multiple times
```
User: "Events at 16, 18, and 22 utc"

Bot: 🕐 **Time(s) detected:**

**at 16** → <t:1234567890:F> | <t:1234567890:R>
**, 18** → <t:1234567900:F> | <t:1234567900:R>
**22 utc** → <t:1234567910:F> | <t:1234567910:R>
```

### Example 3: With am/pm
```
User: "Meeting at 3:30pm UTC"

Bot: 🕐 **Time(s) detected:**

**at 3:30pm UTC** → <t:1234567890:F> | <t:1234567890:R>
```

## Discord renders these as:

- **<t:unix:F>** → "Thursday, March 26, 2026 3:30 PM"
- **<t:unix:R>** → "in 2 hours"

The relative format updates automatically based on when viewers see the message!

## Smart Date Inference

If it's currently 21:00 UTC and someone says "17 utc":
- The bot knows 17:00 has already passed today
- It automatically schedules for 17:00 UTC **tomorrow**

## Supported Formats

- `12 utc` → 12:00 UTC
- `19:30 UTC` → 19:30 UTC  
- `at 20` → 20:00 UTC
- `3pm utc` → 15:00 UTC
- `3:30pm` → 15:30 UTC
- `midnight` → 00:00 UTC
- `12am` → 00:00 UTC
- `12pm` → 12:00 UTC (noon)

## What it won't match

The bot is smart enough to NOT trigger on:
- Plain numbers: "I have 20 apples"
- Scores: "The score was 3-2"
- Version numbers: "Version 2.0 is out"
- Years: "In 2024 we did this"
- Phone numbers: "Call me at 555-1234"
- Percentages: "Only 20% chance"
