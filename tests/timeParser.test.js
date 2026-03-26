import { describe, it, expect } from 'vitest';
import { parseTimesFromMessage } from '../src/timeParser.js';

describe('timeParser', () => {
  // Fixed time for deterministic tests: March 26, 2026 at 15:00 UTC (3pm)
  const fixedNow = new Date('2026-03-26T15:00:00Z');

  describe('Basic time parsing', () => {
    it('should parse "12 utc"', () => {
      const result = parseTimesFromMessage('Event at 12 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/12 utc/i);
      // 12:00 UTC on March 26 has already passed (now is 15:00), so expect tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T12:00:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse "19:30 UTC"', () => {
      const result = parseTimesFromMessage('Meeting at 19:30 UTC', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/19:30 UTC/i);
      // 19:30 UTC today hasn't passed yet (now is 15:00)
      expect(result[0].unix).toBe(new Date('2026-03-26T19:30:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse "at 20"', () => {
      const result = parseTimesFromMessage('Raid at 20', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/at 20/i);
      // 20:00 UTC today hasn't passed yet
      expect(result[0].unix).toBe(new Date('2026-03-26T20:00:00Z').getTime() / 1000);
    });

    it('should parse "at 12:30"', () => {
      const result = parseTimesFromMessage('Pass opens at 12:30', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/at 12:30/i);
      // 12:30 UTC has already passed, so expect tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T12:30:00Z').getTime() / 1000);
    });

    it('should parse "17 utc"', () => {
      const result = parseTimesFromMessage('Event at 17 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/17 utc/i);
      // 17:00 UTC today hasn't passed yet (now is 15:00)
      expect(result[0].unix).toBe(new Date('2026-03-26T17:00:00Z').getTime() / 1000);
    });
  });

  describe('AM/PM formats', () => {
    it('should parse "3pm utc"', () => {
      const result = parseTimesFromMessage('Starts at 3pm utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/3pm utc/i);
      // 15:00 UTC (3pm) - this is exactly now, should be tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T15:00:00Z').getTime() / 1000);
    });

    it('should parse "3:30pm"', () => {
      const result = parseTimesFromMessage('Meeting at 3:30pm', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/3:30pm/i);
      // 15:30 UTC hasn't passed yet
      expect(result[0].unix).toBe(new Date('2026-03-26T15:30:00Z').getTime() / 1000);
    });

    it('should parse "12am" as midnight', () => {
      const result = parseTimesFromMessage('Reset at 12am', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/12am/i);
      // Midnight has passed, so tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T00:00:00Z').getTime() / 1000);
    });

    it('should parse "12pm" as noon', () => {
      const result = parseTimesFromMessage('Lunch at 12pm', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/12pm/i);
      // Noon has passed, so tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T12:00:00Z').getTime() / 1000);
    });

    it('should parse "9am utc"', () => {
      const result = parseTimesFromMessage('Daily reset 9am utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/9am utc/i);
      // 9am has passed, so tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T09:00:00Z').getTime() / 1000);
    });
  });

  describe('Smart date inference', () => {
    it('should schedule for tomorrow if time has passed today', () => {
      // Now is 21:00 UTC
      const lateNow = new Date('2026-03-26T21:00:00Z');
      const result = parseTimesFromMessage('Event at 17 utc', lateNow);
      expect(result).toHaveLength(1);
      // 17:00 has passed, expect tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T17:00:00Z').getTime() / 1000);
    });

    it('should schedule for today if time has not passed', () => {
      // Now is 14:00 UTC
      const earlyNow = new Date('2026-03-26T14:00:00Z');
      const result = parseTimesFromMessage('Event at 17 utc', earlyNow);
      expect(result).toHaveLength(1);
      // 17:00 hasn't passed, expect today
      expect(result[0].unix).toBe(new Date('2026-03-26T17:00:00Z').getTime() / 1000);
    });

    it('should handle exactly current time as tomorrow', () => {
      // Now is 17:00 UTC exactly
      const exactNow = new Date('2026-03-26T17:00:00Z');
      const result = parseTimesFromMessage('Event at 17 utc', exactNow);
      expect(result).toHaveLength(1);
      // Exactly now - expect tomorrow to avoid immediate trigger
      expect(result[0].unix).toBe(new Date('2026-03-27T17:00:00Z').getTime() / 1000);
    });
  });

  describe('Midnight boundary cases', () => {
    it('should parse "0" as midnight', () => {
      const result = parseTimesFromMessage('Reset at 0', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/at 0/i);
      // Midnight has passed, so tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T00:00:00Z').getTime() / 1000);
    });

    it('should parse "00:00" as midnight', () => {
      const result = parseTimesFromMessage('Daily at 00:00', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/00:00/i);
      // Midnight has passed, so tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T00:00:00Z').getTime() / 1000);
    });

    it('should handle 24-hour rollover correctly', () => {
      // Now is 23:00 UTC
      const lateNight = new Date('2026-03-26T23:00:00Z');
      const result = parseTimesFromMessage('Reset at 0', lateNight);
      expect(result).toHaveLength(1);
      // Midnight is soon (today becoming tomorrow)
      expect(result[0].unix).toBe(new Date('2026-03-27T00:00:00Z').getTime() / 1000);
    });

    it('should parse "midnight"', () => {
      const result = parseTimesFromMessage('Opens at midnight', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/midnight/i);
      expect(result[0].unix).toBe(new Date('2026-03-27T00:00:00Z').getTime() / 1000);
    });
  });

  describe('Multiple times in one message', () => {
    it('should parse multiple times', () => {
      const result = parseTimesFromMessage('Pass opens at 12 utc and closes at 20 utc', fixedNow);
      expect(result).toHaveLength(2);
      expect(result[0].original).toMatch(/12 utc/i);
      expect(result[1].original).toMatch(/20 utc/i);
      // 12:00 has passed, so tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T12:00:00Z').getTime() / 1000);
      // 20:00 hasn't passed, so today
      expect(result[1].unix).toBe(new Date('2026-03-26T20:00:00Z').getTime() / 1000);
    });

    it('should handle three times', () => {
      const result = parseTimesFromMessage('Events at 16, 18, and 22 utc', fixedNow);
      expect(result).toHaveLength(3);
      expect(result[0].unix).toBe(new Date('2026-03-26T16:00:00Z').getTime() / 1000);
      expect(result[1].unix).toBe(new Date('2026-03-26T18:00:00Z').getTime() / 1000);
      expect(result[2].unix).toBe(new Date('2026-03-26T22:00:00Z').getTime() / 1000);
    });
  });

  describe('Times embedded in natural language', () => {
    it('should parse "Pass opens at 12 utc"', () => {
      const result = parseTimesFromMessage('Pass opens at 12 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/at 12 utc/i);
    });

    it('should parse "event happening at 19:30 UTC"', () => {
      const result = parseTimesFromMessage('event happening at 19:30 UTC', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/at 19:30 UTC/i);
    });

    it('should parse "we gather up at 20"', () => {
      const result = parseTimesFromMessage('we gather up at 20', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/at 20/i);
    });

    it('should parse time with lots of context', () => {
      const result = parseTimesFromMessage(
        'Hey everyone! The boss spawns at 19 utc tonight, make sure you are online!',
        fixedNow
      );
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/at 19 utc/i);
      expect(result[0].unix).toBe(new Date('2026-03-26T19:00:00Z').getTime() / 1000);
    });
  });

  describe('Things that should NOT match', () => {
    it('should NOT parse plain numbers without time context', () => {
      const result = parseTimesFromMessage('I have 20 apples', fixedNow);
      expect(result).toHaveLength(0);
    });

    it('should NOT parse scores', () => {
      const result = parseTimesFromMessage('The score was 3-2', fixedNow);
      expect(result).toHaveLength(0);
    });

    it('should NOT parse version numbers', () => {
      const result = parseTimesFromMessage('Version 2.0 is out', fixedNow);
      expect(result).toHaveLength(0);
    });

    it('should NOT parse years', () => {
      const result = parseTimesFromMessage('In 2024 we did this', fixedNow);
      expect(result).toHaveLength(0);
    });

    it('should NOT parse phone numbers', () => {
      const result = parseTimesFromMessage('Call me at 555-1234', fixedNow);
      expect(result).toHaveLength(0);
    });

    it('should NOT parse standalone numbers', () => {
      const result = parseTimesFromMessage('There are 42 people online', fixedNow);
      expect(result).toHaveLength(0);
    });

    it('should NOT parse percentages', () => {
      const result = parseTimesFromMessage('Only 20% chance of rain', fixedNow);
      expect(result).toHaveLength(0);
    });
  });

  describe('Discord format validation', () => {
    it('should produce valid Discord timestamp format', () => {
      const result = parseTimesFromMessage('Event at 19:30 UTC', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should use :F format specifier', () => {
      const result = parseTimesFromMessage('Meeting at 20 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].discordFormat).toContain(':F>');
    });

    it('should have correct unix timestamp in discord format', () => {
      const result = parseTimesFromMessage('Event at 19:30 UTC', fixedNow);
      expect(result).toHaveLength(1);
      const expectedUnix = new Date('2026-03-26T19:30:00Z').getTime() / 1000;
      expect(result[0].discordFormat).toBe(`<t:${expectedUnix}:F>`);
    });
  });

  describe('Edge cases', () => {
    it('should return empty array when no times found', () => {
      const result = parseTimesFromMessage('Hello world, no times here!', fixedNow);
      expect(result).toEqual([]);
    });

    it('should handle empty string', () => {
      const result = parseTimesFromMessage('', fixedNow);
      expect(result).toEqual([]);
    });

    it('should handle messages with only UTC keyword', () => {
      const result = parseTimesFromMessage('We use UTC timezone', fixedNow);
      expect(result).toEqual([]);
    });

    it('should use current time when now parameter is not provided', () => {
      const result = parseTimesFromMessage('Event at 23:59 UTC');
      expect(result).toHaveLength(1);
      // Can't assert exact timestamp since it depends on actual current time,
      // but we can verify the structure
      expect(result[0]).toHaveProperty('original');
      expect(result[0]).toHaveProperty('unix');
      expect(result[0]).toHaveProperty('discordFormat');
      expect(typeof result[0].unix).toBe('number');
    });

    it('should handle end-of-day edge case', () => {
      // Now is 23:59 UTC
      const endOfDay = new Date('2026-03-26T23:59:00Z');
      const result = parseTimesFromMessage('Event at 23:30', endOfDay);
      expect(result).toHaveLength(1);
      // 23:30 has passed, expect tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T23:30:00Z').getTime() / 1000);
    });

    it('should handle start-of-day edge case', () => {
      // Now is 00:01 UTC
      const startOfDay = new Date('2026-03-26T00:01:00Z');
      const result = parseTimesFromMessage('Event at 00:00', startOfDay);
      expect(result).toHaveLength(1);
      // 00:00 has passed, expect tomorrow
      expect(result[0].unix).toBe(new Date('2026-03-27T00:00:00Z').getTime() / 1000);
    });
  });

  describe('Return value structure', () => {
    it('should return objects with required fields', () => {
      const result = parseTimesFromMessage('Event at 19 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0]).toHaveProperty('original');
      expect(result[0]).toHaveProperty('unix');
      expect(result[0]).toHaveProperty('discordFormat');
    });

    it('should have unix timestamp as number', () => {
      const result = parseTimesFromMessage('Event at 19 utc', fixedNow);
      expect(typeof result[0].unix).toBe('number');
      expect(result[0].unix).toBeGreaterThan(0);
    });

    it('should have original as string', () => {
      const result = parseTimesFromMessage('Event at 19 utc', fixedNow);
      expect(typeof result[0].original).toBe('string');
      expect(result[0].original.length).toBeGreaterThan(0);
    });

    it('should have discordFormat as string', () => {
      const result = parseTimesFromMessage('Event at 19 utc', fixedNow);
      expect(typeof result[0].discordFormat).toBe('string');
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });
  });

  describe('Date parsing', () => {
    // fixedNow is 2026-03-26T15:00:00Z (Thursday, March 26, 2026 at 3pm UTC)

    describe('Explicit month and day', () => {
      it('should parse "March 28 at 17 utc"', () => {
        const result = parseTimesFromMessage('Event on March 28 at 17 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/March 28 at 17 utc/i);
        expect(result[0].unix).toBe(new Date('2026-03-28T17:00:00Z').getTime() / 1000);
        expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
      });

      it('should parse "March 28th at 17 utc" with ordinal', () => {
        const result = parseTimesFromMessage('March 28th at 17 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/March 28th at 17 utc/i);
        expect(result[0].unix).toBe(new Date('2026-03-28T17:00:00Z').getTime() / 1000);
      });

      it('should parse "Mar 28 at 17" with abbreviated month', () => {
        const result = parseTimesFromMessage('Mar 28 at 17', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/Mar 28 at 17/i);
        expect(result[0].unix).toBe(new Date('2026-03-28T17:00:00Z').getTime() / 1000);
      });

      it('should parse "Mar 28th at 12:30"', () => {
        const result = parseTimesFromMessage('Meeting Mar 28th at 12:30', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/Mar 28th at 12:30/i);
        expect(result[0].unix).toBe(new Date('2026-03-28T12:30:00Z').getTime() / 1000);
      });

      it('should parse "January 1 at 00:00" for New Year', () => {
        const result = parseTimesFromMessage('Event January 1 at 00:00', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/January 1 at 00:00/i);
        // January 1 has passed this year, should be next year 2027
        expect(result[0].unix).toBe(new Date('2027-01-01T00:00:00Z').getTime() / 1000);
      });

      it('should parse "December 25 at 12 utc" for Christmas', () => {
        const result = parseTimesFromMessage('December 25 at 12 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/December 25 at 12 utc/i);
        // December hasn't happened yet in 2026
        expect(result[0].unix).toBe(new Date('2026-12-25T12:00:00Z').getTime() / 1000);
      });

      it('should handle date in the past this year (March 20 when now is March 26)', () => {
        const result = parseTimesFromMessage('March 20 at 12 utc', fixedNow);
        expect(result).toHaveLength(1);
        // March 20 has passed, should assume next year 2027
        expect(result[0].unix).toBe(new Date('2027-03-20T12:00:00Z').getTime() / 1000);
      });
    });

    describe('Tomorrow keyword', () => {
      it('should parse "tomorrow at 3pm"', () => {
        const result = parseTimesFromMessage('Meeting tomorrow at 3pm', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/tomorrow at 3pm/i);
        // Tomorrow is March 27, 2026 at 15:00 UTC
        expect(result[0].unix).toBe(new Date('2026-03-27T15:00:00Z').getTime() / 1000);
      });

      it('should parse "tomorrow at 15 utc"', () => {
        const result = parseTimesFromMessage('Event tomorrow at 15 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/tomorrow at 15 utc/i);
        expect(result[0].unix).toBe(new Date('2026-03-27T15:00:00Z').getTime() / 1000);
      });

      it('should parse "tomorrow at 20"', () => {
        const result = parseTimesFromMessage('Boss spawn tomorrow at 20', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/tomorrow at 20/i);
        expect(result[0].unix).toBe(new Date('2026-03-27T20:00:00Z').getTime() / 1000);
      });

      it('should parse "tomorrow at 9am utc"', () => {
        const result = parseTimesFromMessage('Reset tomorrow at 9am utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/tomorrow at 9am utc/i);
        expect(result[0].unix).toBe(new Date('2026-03-27T09:00:00Z').getTime() / 1000);
      });
    });

    describe('Today keyword', () => {
      it('should parse "today at 17 utc" and use today regardless of inference', () => {
        const result = parseTimesFromMessage('Meeting today at 17 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/today at 17 utc/i);
        // Explicitly today, even though inference might differ
        expect(result[0].unix).toBe(new Date('2026-03-26T17:00:00Z').getTime() / 1000);
      });

      it('should parse "today at 12 utc" even when time has passed', () => {
        const result = parseTimesFromMessage('Happened today at 12 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/today at 12 utc/i);
        // When user says "today", honor it (12:00 has passed but use today anyway)
        expect(result[0].unix).toBe(new Date('2026-03-26T12:00:00Z').getTime() / 1000);
      });

      it('should parse "today at 20" for future time today', () => {
        const result = parseTimesFromMessage('Event today at 20', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/today at 20/i);
        expect(result[0].unix).toBe(new Date('2026-03-26T20:00:00Z').getTime() / 1000);
      });
    });

    describe('Next weekday', () => {
      // fixedNow is Thursday, March 26, 2026

      it('should parse "next friday at 20"', () => {
        const result = parseTimesFromMessage('Raid next friday at 20', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/next friday at 20/i);
        // Next Friday is March 27, 2026
        expect(result[0].unix).toBe(new Date('2026-03-27T20:00:00Z').getTime() / 1000);
      });

      it('should parse "next monday at 12 utc"', () => {
        const result = parseTimesFromMessage('Meeting next monday at 12 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/next monday at 12 utc/i);
        // Next Monday is March 30, 2026
        expect(result[0].unix).toBe(new Date('2026-03-30T12:00:00Z').getTime() / 1000);
      });

      it('should parse "next wednesday at 18"', () => {
        const result = parseTimesFromMessage('Event next wednesday at 18', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/next wednesday at 18/i);
        // Next Wednesday is April 1, 2026
        expect(result[0].unix).toBe(new Date('2026-04-01T18:00:00Z').getTime() / 1000);
      });

      it('should parse "next thursday at 15:30" (same weekday)', () => {
        const result = parseTimesFromMessage('next thursday at 15:30', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/next thursday at 15:30/i);
        // Next Thursday (not today, but next week) is April 2, 2026
        expect(result[0].unix).toBe(new Date('2026-04-02T15:30:00Z').getTime() / 1000);
      });

      it('should parse "next saturday at 21 utc"', () => {
        const result = parseTimesFromMessage('Party next saturday at 21 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/next saturday at 21 utc/i);
        // Next Saturday is March 28, 2026
        expect(result[0].unix).toBe(new Date('2026-03-28T21:00:00Z').getTime() / 1000);
      });
    });

    describe('Numeric date (M/D format)', () => {
      it('should parse "on 3/28 at 12 utc"', () => {
        const result = parseTimesFromMessage('Event on 3/28 at 12 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/on 3\/28 at 12 utc/i);
        expect(result[0].unix).toBe(new Date('2026-03-28T12:00:00Z').getTime() / 1000);
      });

      it('should parse "on 03/28 at 12" with zero-padding', () => {
        const result = parseTimesFromMessage('Meeting on 03/28 at 12', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/on 03\/28 at 12/i);
        expect(result[0].unix).toBe(new Date('2026-03-28T12:00:00Z').getTime() / 1000);
      });

      it('should parse "on 12/25 at 00:00" for Christmas', () => {
        const result = parseTimesFromMessage('on 12/25 at 00:00', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/on 12\/25 at 00:00/i);
        expect(result[0].unix).toBe(new Date('2026-12-25T00:00:00Z').getTime() / 1000);
      });

      it('should parse "on 1/1 at 12:30 utc" for New Year', () => {
        const result = parseTimesFromMessage('on 1/1 at 12:30 utc', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].original).toMatch(/on 1\/1 at 12:30 utc/i);
        // January 1 has passed this year, should be next year
        expect(result[0].unix).toBe(new Date('2027-01-01T12:30:00Z').getTime() / 1000);
      });

      it('should parse "on 3/20 at 18" for past date this month', () => {
        const result = parseTimesFromMessage('on 3/20 at 18', fixedNow);
        expect(result).toHaveLength(1);
        // March 20 has passed, should be next year
        expect(result[0].unix).toBe(new Date('2027-03-20T18:00:00Z').getTime() / 1000);
      });
    });

    describe('Date with multiple times', () => {
      it('should parse "March 28 at 12 and 18 utc" with date applying to both', () => {
        const result = parseTimesFromMessage('Events on March 28 at 12 and 18 utc', fixedNow);
        expect(result.length).toBeGreaterThanOrEqual(2);
        // Should find both times on March 28
        const march28Times = result.filter(r => {
          const date = new Date(r.unix * 1000);
          return date.getUTCMonth() === 2 && date.getUTCDate() === 28;
        });
        expect(march28Times.length).toBeGreaterThanOrEqual(2);
      });

      it('should parse "tomorrow at 12, 15, and 20 utc"', () => {
        const result = parseTimesFromMessage('Events tomorrow at 12, 15, and 20 utc', fixedNow);
        expect(result.length).toBeGreaterThanOrEqual(3);
        // All should be on March 27
        const tomorrowTimes = result.filter(r => {
          const date = new Date(r.unix * 1000);
          return date.getUTCMonth() === 2 && date.getUTCDate() === 27;
        });
        expect(tomorrowTimes.length).toBeGreaterThanOrEqual(3);
      });
    });

    describe('Edge cases and month boundaries', () => {
      it('should parse "January 1 at midnight" for New Year', () => {
        const result = parseTimesFromMessage('January 1 at midnight', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].unix).toBe(new Date('2027-01-01T00:00:00Z').getTime() / 1000);
      });

      it('should parse "December 31 at 23:59"', () => {
        const result = parseTimesFromMessage('December 31 at 23:59', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].unix).toBe(new Date('2026-12-31T23:59:00Z').getTime() / 1000);
      });

      it('should handle "February 28 at 12 utc" in non-leap year', () => {
        // 2026 is not a leap year
        const result = parseTimesFromMessage('February 28 at 12 utc', fixedNow);
        expect(result).toHaveLength(1);
        // February has passed, should be next year
        expect(result[0].unix).toBe(new Date('2027-02-28T12:00:00Z').getTime() / 1000);
      });

      it('should reject "February 29 at 12 utc" in non-leap year (if parser validates)', () => {
        // This might return empty or roll to March 1, depending on implementation
        const result = parseTimesFromMessage('February 29 at 12 utc', fixedNow);
        // Parser might reject invalid date or roll to March 1
        // Either no results or March 1 is acceptable
        if (result.length > 0) {
          const date = new Date(result[0].unix * 1000);
          // Should either be rejected or rolled to valid date
          expect(date.getUTCMonth()).toBeGreaterThanOrEqual(2); // March or later
        }
      });

      it('should parse "April 1 at 00:00" correctly', () => {
        const result = parseTimesFromMessage('April 1 at 00:00', fixedNow);
        expect(result).toHaveLength(1);
        expect(result[0].unix).toBe(new Date('2026-04-01T00:00:00Z').getTime() / 1000);
      });
    });

    describe('Negative cases - should NOT match date patterns', () => {
      it('should NOT match "in March we had 20 issues"', () => {
        const result = parseTimesFromMessage('in March we had 20 issues', fixedNow);
        // Might match "20" as a time without "at", but should NOT parse "March 20"
        // since there's no "at" connecting them
        expect(result).toHaveLength(0);
      });

      it('should NOT match "tomorrow is going to be great" without time', () => {
        const result = parseTimesFromMessage('tomorrow is going to be great', fixedNow);
        expect(result).toHaveLength(0);
      });

      it('should NOT match "next friday" without a time', () => {
        const result = parseTimesFromMessage('see you next friday', fixedNow);
        expect(result).toHaveLength(0);
      });

      it('should NOT match "March 2024" as a date', () => {
        const result = parseTimesFromMessage('Back in March 2024 we did this', fixedNow);
        expect(result).toHaveLength(0);
      });

      it('should NOT match "today was a good day" without time', () => {
        const result = parseTimesFromMessage('today was a good day', fixedNow);
        expect(result).toHaveLength(0);
      });

      it('should NOT match "3/28" without "on" or "at" context', () => {
        const result = parseTimesFromMessage('The score was 3/28', fixedNow);
        expect(result).toHaveLength(0);
      });

      it('should NOT match version numbers like "on version 3.28"', () => {
        const result = parseTimesFromMessage('Updated on version 3.28', fixedNow);
        expect(result).toHaveLength(0);
      });
    });
  });

  describe('Bare weekday parsing', () => {
    // fixedNow is Thursday, March 26, 2026 at 15:00 UTC
    // Bare weekday (without "next") should resolve to the nearest future occurrence:
    //   - If the weekday is later this week and time hasn't passed → this week
    //   - If the weekday is today but time has passed → next week
    //   - If the weekday is today and time hasn't passed → today

    it('should parse "monday at 15 utc" → next Monday March 30', () => {
      const result = parseTimesFromMessage('monday at 15 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/monday at 15 utc/i);
      // Monday is 4 days after Thursday → March 30, 2026
      expect(result[0].unix).toBe(new Date('2026-03-30T15:00:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse "tuesday at 10 utc" → next Tuesday March 31', () => {
      const result = parseTimesFromMessage('tuesday at 10 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/tuesday at 10 utc/i);
      // Tuesday is 5 days after Thursday → March 31, 2026
      expect(result[0].unix).toBe(new Date('2026-03-31T10:00:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse "friday at 20 utc" → tomorrow Friday March 27', () => {
      const result = parseTimesFromMessage('friday at 20 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/friday at 20 utc/i);
      // Friday is 1 day after Thursday → March 27, 2026
      expect(result[0].unix).toBe(new Date('2026-03-27T20:00:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse "thursday at 12 utc" → next Thursday April 2 (time already passed today)', () => {
      const result = parseTimesFromMessage('thursday at 12 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/thursday at 12 utc/i);
      // Thursday is today, but 12:00 < 15:00 (now), so it's in the past → next Thursday April 2
      expect(result[0].unix).toBe(new Date('2026-04-02T12:00:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse "thursday at 18 utc" → today Thursday March 26 (time hasn\'t passed)', () => {
      const result = parseTimesFromMessage('thursday at 18 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/thursday at 18 utc/i);
      // Thursday is today, 18:00 > 15:00 (now), so it's still today
      expect(result[0].unix).toBe(new Date('2026-03-26T18:00:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse "sunday at 9 utc" → Sunday March 29', () => {
      const result = parseTimesFromMessage('sunday at 9 utc', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].original).toMatch(/sunday at 9 utc/i);
      // Sunday is 3 days after Thursday → March 29, 2026
      expect(result[0].unix).toBe(new Date('2026-03-29T09:00:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse "wednesday 14:30 utc" → next Wednesday April 1', () => {
      const result = parseTimesFromMessage('wednesday 14:30 utc', fixedNow);
      expect(result).toHaveLength(1);
      // Wednesday is 6 days after Thursday → April 1, 2026
      expect(result[0].unix).toBe(new Date('2026-04-01T14:30:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse multiple bare weekdays: "monday at 15 utc and friday at 20 utc"', () => {
      const result = parseTimesFromMessage('monday at 15 utc and friday at 20 utc', fixedNow);
      expect(result).toHaveLength(2);
      // First: Friday March 27 at 20:00 (or Monday March 30 at 15:00 — order depends on position)
      const unixes = result.map(r => r.unix).sort((a, b) => a - b);
      expect(unixes).toContain(new Date('2026-03-27T20:00:00Z').getTime() / 1000); // friday
      expect(unixes).toContain(new Date('2026-03-30T15:00:00Z').getTime() / 1000); // monday
    });

    it('should be case insensitive: "Monday at 15 UTC"', () => {
      const result = parseTimesFromMessage('Monday at 15 UTC', fixedNow);
      expect(result).toHaveLength(1);
      expect(result[0].unix).toBe(new Date('2026-03-30T15:00:00Z').getTime() / 1000);
      expect(result[0].discordFormat).toMatch(/^<t:\d+:F>$/);
    });

    it('should parse abbreviated weekday "wed at 12 utc" (if supported)', () => {
      // Abbreviated weekday names — may or may not be supported by the parser.
      // If not supported, this test documents the expectation for future implementation.
      const result = parseTimesFromMessage('wed at 12 utc', fixedNow);
      // Wednesday is 6 days after Thursday → April 1, 2026 at 12:00
      expect(result).toHaveLength(1);
      expect(result[0].unix).toBe(new Date('2026-04-01T12:00:00Z').getTime() / 1000);
    });

    describe('Same weekday resolution (Wednesday now)', () => {
      // Use Wednesday March 25, 2026 at 15:00 UTC to test same-day weekday edge cases
      const wedNow = new Date('2026-03-25T15:00:00Z');

      it('should parse "wednesday at 23 utc" → today Wed March 25 (future time)', () => {
        const result = parseTimesFromMessage('wednesday at 23 utc', wedNow);
        expect(result).toHaveLength(1);
        expect(result[0].unix).toBe(new Date('2026-03-25T23:00:00Z').getTime() / 1000);
      });

      it('should parse "wednesday at 10 utc" → next Wed April 1 (past time)', () => {
        const result = parseTimesFromMessage('wednesday at 10 utc', wedNow);
        expect(result).toHaveLength(1);
        expect(result[0].unix).toBe(new Date('2026-04-01T10:00:00Z').getTime() / 1000);
      });

      it('should parse "wed at 23 utc" → today Wed March 25 (abbreviated, future time)', () => {
        const result = parseTimesFromMessage('wed at 23 utc', wedNow);
        expect(result).toHaveLength(1);
        expect(result[0].unix).toBe(new Date('2026-03-25T23:00:00Z').getTime() / 1000);
      });

      it('should parse "wed at 10 utc" → next Wed April 1 (abbreviated, past time)', () => {
        const result = parseTimesFromMessage('wed at 10 utc', wedNow);
        expect(result).toHaveLength(1);
        expect(result[0].unix).toBe(new Date('2026-04-01T10:00:00Z').getTime() / 1000);
      });

      it('should handle bare weekday as date context with past time: "wednesday meeting at 1 utc"', () => {
        const result = parseTimesFromMessage('wednesday meeting at 1 utc', wedNow);
        expect(result).toHaveLength(1);
        // 1:00 UTC has passed (now is 15:00) → next Wednesday April 1
        expect(result[0].unix).toBe(new Date('2026-04-01T01:00:00Z').getTime() / 1000);
      });

      it('should handle bare weekday as date context with future time: "wednesday meeting at 23 utc"', () => {
        const result = parseTimesFromMessage('wednesday meeting at 23 utc', wedNow);
        expect(result).toHaveLength(1);
        // 23:00 UTC hasn't passed (now is 15:00) → today March 25
        expect(result[0].unix).toBe(new Date('2026-03-25T23:00:00Z').getTime() / 1000);
      });
    });
  });
});
