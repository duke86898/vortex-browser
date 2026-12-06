const ZONES: Record<string, string> = {
  tokyo: 'Asia/Tokyo',
  london: 'Europe/London',
  'new york': 'America/New_York',
  nyc: 'America/New_York',
  paris: 'Europe/Paris',
  sydney: 'Australia/Sydney',
  'los angeles': 'America/Los_Angeles',
  la: 'America/Los_Angeles',
  chicago: 'America/Chicago',
  denver: 'America/Denver',
  honolulu: 'Pacific/Honolulu',
  berlin: 'Europe/Berlin',
  dubai: 'Asia/Dubai',
  singapore: 'Asia/Singapore',
  'hong kong': 'Asia/Hong_Kong',
  seoul: 'Asia/Seoul',
  mumbai: 'Asia/Kolkata',
  auckland: 'Pacific/Auckland',
  utc: 'UTC',
  gmt: 'UTC',
};

export function answerDateTime(input: string, now: Date): string | null {
  const text = input.trim().replace(/\s+/g, ' ');
  const time = text.match(/^(?:what(?:'s| is) the time|what time is it|time)(?:\s+in\s+(.+))?$/i);
  if (time) return formatWhen(now, 'time', time[1]);
  const date = text.match(/^(?:what(?:'s| is) the date|what(?:'s| is) today|date)(?:\s+in\s+(.+))?$/i);
  if (date) return formatWhen(now, 'date', date[1]);
  return null;
}

function formatWhen(now: Date, kind: 'time' | 'date', place?: string): string {
  const zone = place ? resolveZone(place) : undefined;
  if (place && !zone) {
    return `I don’t know the time zone for “${place.trim()}”. Try Tokyo, London, New York, or UTC.`;
  }
  const options: Intl.DateTimeFormatOptions =
    kind === 'time'
      ? { hour: 'numeric', minute: '2-digit', timeZone: zone, timeZoneName: zone ? 'short' : undefined }
      : { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: zone };
  const formatted = new Intl.DateTimeFormat('en-US', options).format(now);
  if (!place) return kind === 'time' ? `It’s ${formatted}.` : `Today is ${formatted}.`;
  const label = place.trim();
  return kind === 'time' ? `Time in ${label}: ${formatted}.` : `Date in ${label}: ${formatted}.`;
}

function resolveZone(place: string): string | undefined {
  return ZONES[place.trim().toLowerCase()];
}
