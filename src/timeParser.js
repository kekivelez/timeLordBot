/**
 * Time Parser for Discord Bot
 * Parses time mentions from messages and converts to Unix timestamps
 */

/**
 * Parses time mentions from a message
 * @param {string} text - The message text to parse
 * @param {Date} now - Current time (defaults to actual current time, injectable for testing)
 * @returns {Array} Array of parsed times with original text, unix timestamp, and Discord formats
 */
export function parseTimesFromMessage(text, now = new Date()) {
  const dateContexts = []; // Store date contexts with their position and parsed date
  const matches = []; // Store all time matches with position
  
  // Date context patterns (patterns that establish a date for subsequent times)
  const dateContextPatterns = [
    // "March 28" / "Mar 28th" (note: capture date, not time yet)
    { pattern: /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/gi, type: 'month_day' },
    // "on 3/28" / "on 03/28"
    { pattern: /\bon\s+(\d{1,2})\/(\d{1,2})\b/gi, type: 'numeric_date' },
    // "tomorrow"
    { pattern: /\btomorrow\b/gi, type: 'tomorrow' },
    // "today"
    { pattern: /\btoday\b/gi, type: 'today' },
    // "next friday" / "next monday"
    { pattern: /\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, type: 'next_weekday' },
    // Bare weekday: "monday", "friday", "mon", "fri" (without "next" prefix)
    { pattern: /(?<!\bnext\s)\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\b/gi, type: 'bare_weekday' },
  ];
  
  // Extract date contexts
  for (const { pattern, type } of dateContextPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const matchStart = match.index;
      const matchEnd = match.index + match[0].length;
      
      const dateContext = parseDateContext(match, now, type);
      if (dateContext) {
        dateContexts.push({
          position: matchStart,
          end: matchEnd,
          matchText: match[0],
          ...dateContext
        });
      }
    }
  }
  
  // Sort date contexts by position
  dateContexts.sort((a, b) => a.position - b.position);
  
  // Explicit date+time combo patterns (these take precedence)
  const dateTimePatterns = [
    // "March 28 at 17 utc" / "Mar 28th at 17:30 UTC"
    { pattern: /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(?:(am|pm)(?:\s+utc)?|utc)?\b/gi, type: 'month_day_time' },
    // "on 3/28 at 12 utc" / "on 03/28 at 12:30"
    { pattern: /\bon\s+(\d{1,2})\/(\d{1,2})\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(?:(am|pm)(?:\s+utc)?|utc)?\b/gi, type: 'numeric_date_time' },
    // "tomorrow at 3pm" / "tomorrow at 15 utc"
    { pattern: /\btomorrow\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(?:(am|pm)(?:\s+utc)?|utc)?\b/gi, type: 'tomorrow_time' },
    // "today at 17 utc"
    { pattern: /\btoday\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(?:(am|pm)(?:\s+utc)?|utc)?\b/gi, type: 'today_time' },
    // "next friday at 20" / "next monday at 12 utc"
    { pattern: /\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(?:(am|pm)(?:\s+utc)?|utc)?\b/gi, type: 'next_weekday_time' },
    // Bare weekday: "monday at 15 utc" / "friday at 3pm" / "wednesday 14:30 utc" (without "next" prefix)
    { pattern: /(?<!\bnext\s)\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(?:(am|pm)(?:\s+utc)?|utc)?\b/gi, type: 'bare_weekday_time' },
  ];
  
  // Match explicit date+time combos first
  for (const { pattern, type } of dateTimePatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const matchStart = match.index;
      const matchEnd = match.index + match[0].length;
      
      const parsed = parseExplicitDateTime(match, now, type);
      if (parsed) {
        matches.push({
          ...parsed,
          position: matchStart,
          end: matchEnd
        });
      }
    }
  }
  
  // Time-only patterns (to be combined with date contexts)
  const timePatterns = [
    // HH:MM with optional am/pm and optional UTC
    { pattern: /\b(?:at\s+)?(\d{1,2}):(\d{2})\s*(am|pm)?\s*(?:utc)?\b/gi, type: 'hhmm' },
    // "midnight" keyword
    { pattern: /\b(?:at\s+)?midnight\b/gi, type: 'midnight' },
    // HH with am/pm (with or without UTC)
    { pattern: /\b(?:at\s+)?(\d{1,2})\s*(am|pm)(?:\s+utc)?\b/gi, type: 'hh_ampm' },
    // HH with UTC suffix (no am/pm)
    { pattern: /\b(?:at\s+)?(\d{1,2})\s+utc\b/gi, type: 'hh_utc' },
    // Standalone time like "at 20" (no am/pm, no utc suffix, but with 'at')
    { pattern: /\bat\s+(\d{1,2})\b(?!\s*(?:am|pm|utc|:))/gi, type: 'at_hh' },
    // Time in list context (e.g., "16, 18, and 22 utc" - matches the middle numbers)
    { pattern: /,\s*(\d{1,2})\b(?!\s*(?:am|pm|:|%))/gi, type: 'list_hh' },
    // And pattern (e.g., "and 18 utc" in "12 and 18 utc")
    { pattern: /\band\s+(\d{1,2})\s+utc\b/gi, type: 'and_hh' },
  ];

  // Match standalone times and apply date contexts
  for (const { pattern, type } of timePatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const matchStart = match.index;
      const matchEnd = match.index + match[0].length;
      
      // Skip if this time is already part of an explicit date+time combo
      let alreadyMatched = false;
      for (const existing of matches) {
        if (matchStart >= existing.position && matchEnd <= existing.end) {
          alreadyMatched = true;
          break;
        }
      }
      if (alreadyMatched) continue;
      
      // Find the most recent date context before this time
      let applicableContext = null;
      for (const context of dateContexts) {
        if (context.end <= matchStart) {
          applicableContext = context;
        } else {
          break; // Contexts are sorted, no need to check further
        }
      }
      
      const parsed = parseTimeMatch(match, now, type, applicableContext);
      if (parsed) {
        matches.push({
          ...parsed,
          position: matchStart,
          end: matchEnd
        });
      }
    }
  }

  // Sort by position in text
  matches.sort((a, b) => a.position - b.position);

  // Remove overlapping matches (keep first occurrence)
  const unique = [];
  for (const match of matches) {
    let overlaps = false;
    for (const kept of unique) {
      if (match.position < kept.end && match.end > kept.position) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) {
      unique.push(match); // Keep position/end for overlap detection
    }
  }

  // Strip position and end fields from final results
  const finalResults = unique.map(({ position, end, ...result }) => result);

  // Deduplicate by unix timestamp (in case same time appears multiple ways)
  const deduplicated = [];
  const seenTimestamps = new Set();
  for (const result of finalResults) {
    if (!seenTimestamps.has(result.unix)) {
      seenTimestamps.add(result.unix);
      deduplicated.push(result);
    }
  }

  return deduplicated;
}

/**
 * Parse explicit date+time combination patterns
 * @param {RegExpMatchArray} match - The regex match
 * @param {Date} now - Current time
 * @param {string} type - Type of pattern
 * @returns {Object|null} Parsed time object or null if invalid
 */
function parseExplicitDateTime(match, now, type) {
  const fullMatch = match[0];
  let targetDate;

  if (type === 'month_day_time') {
    // "March 28 at 17 utc"
    const monthStr = match[1].toLowerCase();
    const day = parseInt(match[2], 10);
    const hour = parseInt(match[3], 10);
    const minute = match[4] ? parseInt(match[4], 10) : 0;
    const meridiem = match[5];

    const hours = meridiem ? convertTo24Hour(hour, meridiem) : hour;
    const minutes = minute;

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    const monthMap = {
      jan: 0, january: 0,
      feb: 1, february: 1,
      mar: 2, march: 2,
      apr: 3, april: 3,
      may: 4,
      jun: 5, june: 5,
      jul: 6, july: 6,
      aug: 7, august: 7,
      sep: 8, september: 8,
      oct: 9, october: 9,
      nov: 10, november: 10,
      dec: 11, december: 11
    };

    const month = monthMap[monthStr];
    if (month === undefined) return null;

    // Build the date - start with current year
    targetDate = new Date(Date.UTC(now.getUTCFullYear(), month, day, hours, minutes, 0, 0));

    // If the date+time has already passed, assume next year
    if (targetDate <= now) {
      targetDate.setUTCFullYear(targetDate.getUTCFullYear() + 1);
    }
  }
  else if (type === 'numeric_date_time') {
    // "on 3/28 at 12 utc" (M/D format for US context)
    const month = parseInt(match[1], 10) - 1; // months are 0-indexed
    const day = parseInt(match[2], 10);
    const hour = parseInt(match[3], 10);
    const minute = match[4] ? parseInt(match[4], 10) : 0;
    const meridiem = match[5];

    const hours = meridiem ? convertTo24Hour(hour, meridiem) : hour;
    const minutes = minute;

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    // Build the date - start with current year
    targetDate = new Date(Date.UTC(now.getUTCFullYear(), month, day, hours, minutes, 0, 0));

    // If the date+time has already passed, assume next year
    if (targetDate <= now) {
      targetDate.setUTCFullYear(targetDate.getUTCFullYear() + 1);
    }
  }
  else if (type === 'tomorrow_time') {
    // "tomorrow at 3pm"
    const hour = parseInt(match[1], 10);
    const minute = match[2] ? parseInt(match[2], 10) : 0;
    const meridiem = match[3];

    const hours = meridiem ? convertTo24Hour(hour, meridiem) : hour;
    const minutes = minute;

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    targetDate = new Date(now);
    targetDate.setUTCDate(targetDate.getUTCDate() + 1); // Add 1 day
    targetDate.setUTCHours(hours, minutes, 0, 0);
  }
  else if (type === 'today_time') {
    // "today at 17 utc"
    const hour = parseInt(match[1], 10);
    const minute = match[2] ? parseInt(match[2], 10) : 0;
    const meridiem = match[3];

    const hours = meridiem ? convertTo24Hour(hour, meridiem) : hour;
    const minutes = minute;

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    targetDate = new Date(now);
    targetDate.setUTCHours(hours, minutes, 0, 0);

    // No smart inference for explicit "today" - use the date as specified
  }
  else if (type === 'next_weekday_time') {
    // "next friday at 20"
    const weekdayStr = match[1].toLowerCase();
    const hour = parseInt(match[2], 10);
    const minute = match[3] ? parseInt(match[3], 10) : 0;
    const meridiem = match[4];

    const hours = meridiem ? convertTo24Hour(hour, meridiem) : hour;
    const minutes = minute;

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    const weekdayMap = {
      sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
      thursday: 4, friday: 5, saturday: 6
    };

    const targetWeekday = weekdayMap[weekdayStr];
    if (targetWeekday === undefined) return null;

    // Find the next occurrence of this weekday
    targetDate = new Date(now);
    targetDate.setUTCHours(hours, minutes, 0, 0);
    
    const currentWeekday = targetDate.getUTCDay();
    let daysUntilTarget = targetWeekday - currentWeekday;
    
    // If the target weekday is today or earlier in the week, go to next week
    if (daysUntilTarget <= 0) {
      daysUntilTarget += 7;
    }
    
    targetDate.setUTCDate(targetDate.getUTCDate() + daysUntilTarget);
  }
  else if (type === 'bare_weekday_time') {
    // "monday at 15 utc" — bare weekday without "next"
    const weekdayStr = match[1].toLowerCase();
    const hour = parseInt(match[2], 10);
    const minute = match[3] ? parseInt(match[3], 10) : 0;
    const meridiem = match[4];

    const hours = meridiem ? convertTo24Hour(hour, meridiem) : hour;
    const minutes = minute;

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    const weekdayMap = {
      sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, wednesday: 3, wed: 3,
      thursday: 4, thu: 4, friday: 5, fri: 5, saturday: 6, sat: 6
    };

    const targetWeekday = weekdayMap[weekdayStr];
    if (targetWeekday === undefined) return null;

    targetDate = new Date(now);
    targetDate.setUTCHours(hours, minutes, 0, 0);

    const currentWeekday = now.getUTCDay();
    if (currentWeekday === targetWeekday) {
      // Same weekday: use today if time hasn't passed, otherwise next week
      if (targetDate <= now) {
        targetDate.setUTCDate(targetDate.getUTCDate() + 7);
      }
    } else {
      // Different weekday: find next occurrence
      let daysUntilTarget = targetWeekday - currentWeekday;
      if (daysUntilTarget <= 0) {
        daysUntilTarget += 7;
      }
      targetDate.setUTCDate(targetDate.getUTCDate() + daysUntilTarget);
    }
  }
  else {
    return null;
  }

  const unix = Math.floor(targetDate.getTime() / 1000);

  return {
    original: fullMatch.trim(),
    unix: unix,
    discordFormat: `<t:${unix}:F>`,
    discordFormatFull: `<t:${unix}:F>`,
    discordFormatRelative: `<t:${unix}:R>`
  };
}

/**
 * Parse a date context match
 * @param {RegExpMatchArray} match - The regex match
 * @param {Date} now - Current time
 * @param {string} type - Type of date context
 * @returns {Object|null} Date context object with year, month, day or null if invalid
 */
function parseDateContext(match, now, type) {
  if (type === 'month_day') {
    const monthStr = match[1].toLowerCase();
    const day = parseInt(match[2], 10);

    const monthMap = {
      jan: 0, january: 0,
      feb: 1, february: 1,
      mar: 2, march: 2,
      apr: 3, april: 3,
      may: 4,
      jun: 5, june: 5,
      jul: 6, july: 6,
      aug: 7, august: 7,
      sep: 8, september: 8,
      oct: 9, october: 9,
      nov: 10, november: 10,
      dec: 11, december: 11
    };

    const month = monthMap[monthStr];
    if (month === undefined) return null;

    // Build the date - start with current year
    let targetDate = new Date(Date.UTC(now.getUTCFullYear(), month, day, 0, 0, 0, 0));

    // If the date has already passed, assume next year
    if (targetDate <= now) {
      targetDate.setUTCFullYear(targetDate.getUTCFullYear() + 1);
    }

    return {
      type: 'month_day',
      year: targetDate.getUTCFullYear(),
      month: targetDate.getUTCMonth(),
      day: targetDate.getUTCDate()
    };
  }
  else if (type === 'numeric_date') {
    const month = parseInt(match[1], 10) - 1; // months are 0-indexed
    const day = parseInt(match[2], 10);

    // Build the date - start with current year
    let targetDate = new Date(Date.UTC(now.getUTCFullYear(), month, day, 0, 0, 0, 0));

    // If the date has already passed, assume next year
    if (targetDate <= now) {
      targetDate.setUTCFullYear(targetDate.getUTCFullYear() + 1);
    }

    return {
      type: 'numeric_date',
      year: targetDate.getUTCFullYear(),
      month: targetDate.getUTCMonth(),
      day: targetDate.getUTCDate()
    };
  }
  else if (type === 'tomorrow') {
    const targetDate = new Date(now);
    targetDate.setUTCDate(targetDate.getUTCDate() + 1);

    return {
      type: 'tomorrow',
      year: targetDate.getUTCFullYear(),
      month: targetDate.getUTCMonth(),
      day: targetDate.getUTCDate()
    };
  }
  else if (type === 'today') {
    return {
      type: 'today',
      year: now.getUTCFullYear(),
      month: now.getUTCMonth(),
      day: now.getUTCDate()
    };
  }
  else if (type === 'next_weekday') {
    const weekdayStr = match[1].toLowerCase();
    const weekdayMap = {
      sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
      thursday: 4, friday: 5, saturday: 6
    };

    const targetWeekday = weekdayMap[weekdayStr];
    if (targetWeekday === undefined) return null;

    // Find the next occurrence of this weekday
    const targetDate = new Date(now);
    const currentWeekday = targetDate.getUTCDay();
    let daysUntilTarget = targetWeekday - currentWeekday;

    // If the target weekday is today or earlier in the week, go to next week
    if (daysUntilTarget <= 0) {
      daysUntilTarget += 7;
    }

    targetDate.setUTCDate(targetDate.getUTCDate() + daysUntilTarget);

    return {
      type: 'next_weekday',
      year: targetDate.getUTCFullYear(),
      month: targetDate.getUTCMonth(),
      day: targetDate.getUTCDate()
    };
  }
  else if (type === 'bare_weekday') {
    const weekdayStr = match[1].toLowerCase();
    const weekdayMap = {
      sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, wednesday: 3, wed: 3,
      thursday: 4, thu: 4, friday: 5, fri: 5, saturday: 6, sat: 6
    };

    const targetWeekday = weekdayMap[weekdayStr];
    if (targetWeekday === undefined) return null;

    const targetDate = new Date(now);
    const currentWeekday = now.getUTCDay();

    if (currentWeekday === targetWeekday) {
      // Same weekday — use today (time check happens at time-match level)
    } else {
      let daysUntilTarget = targetWeekday - currentWeekday;
      if (daysUntilTarget <= 0) {
        daysUntilTarget += 7;
      }
      targetDate.setUTCDate(targetDate.getUTCDate() + daysUntilTarget);
    }

    return {
      type: 'bare_weekday',
      year: targetDate.getUTCFullYear(),
      month: targetDate.getUTCMonth(),
      day: targetDate.getUTCDate()
    };
  }

  return null;
}

/**
 * Parse a regex match into a time object
 * @param {RegExpMatchArray} match - The regex match
 * @param {Date} now - Current time
 * @param {string} type - Type of time pattern
 * @param {Object|null} dateContext - Optional date context to apply
 * @returns {Object|null} Parsed time object or null if invalid
 */
function parseTimeMatch(match, now, type, dateContext = null) {
  const fullMatch = match[0];
  let hours, minutes;
  let targetDate;

  // Extract hours and minutes from the match based on pattern type
  if (type === 'midnight' || fullMatch.toLowerCase().includes('midnight')) {
    hours = 0;
    minutes = 0;
  }
  else if (type === 'hhmm') {
    // HH:MM format
    hours = parseInt(match[1], 10);
    minutes = parseInt(match[2], 10);
    const meridiem = match[3]; // am/pm if present

    if (meridiem) {
      hours = convertTo24Hour(hours, meridiem);
    }
  }
  else if (type === 'hh_ampm') {
    // HH am/pm format
    hours = parseInt(match[1], 10);
    minutes = 0;
    hours = convertTo24Hour(hours, match[2]);
  }
  else {
    // Just HH format (24-hour) - for hh_utc, at_hh, and list_hh types
    hours = parseInt(match[1], 10);
    minutes = 0;
  }

  // Validate hours and minutes
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }

  // Apply date context if available
  if (dateContext) {
    // Use the date context's year, month, day with the parsed time
    targetDate = new Date(Date.UTC(
      dateContext.year,
      dateContext.month,
      dateContext.day,
      hours,
      minutes,
      0,
      0
    ));

    // Bare weekday same-day: if the time has already passed today, roll to next week
    if (dateContext.type === 'bare_weekday' && targetDate <= now) {
      targetDate.setUTCDate(targetDate.getUTCDate() + 7);
    }
  } else {
    // No date context - use original time-only behavior (today or tomorrow)
    targetDate = new Date(now);
    targetDate.setUTCHours(hours, minutes, 0, 0);

    if (targetDate <= now) {
      targetDate.setUTCDate(targetDate.getUTCDate() + 1);
    }
  }

  const unix = Math.floor(targetDate.getTime() / 1000);

  return {
    original: fullMatch.trim(),
    unix: unix,
    discordFormat: `<t:${unix}:F>`,
    discordFormatFull: `<t:${unix}:F>`,
    discordFormatRelative: `<t:${unix}:R>`
  };
}

/**
 * Convert 12-hour time to 24-hour format
 * @param {number} hours - Hours in 12-hour format
 * @param {string} meridiem - 'am' or 'pm'
 * @returns {number} Hours in 24-hour format
 */
function convertTo24Hour(hours, meridiem) {
  const mer = meridiem.toLowerCase();
  if (mer === 'am') {
    return hours === 12 ? 0 : hours;
  } else {
    return hours === 12 ? 12 : hours + 12;
  }
}
