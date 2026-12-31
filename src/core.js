import { Temporal as T } from "@js-temporal/polyfill";
export const minute = 60000,
  hour = 60 * minute,
  day = 24 * hour;
export const localDate = (ms, zone) =>
  T.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone).toPlainDate();
export const toWall = (ms, zone) =>
  T.Instant.fromEpochMilliseconds(ms)
    .toZonedDateTimeISO(zone)
    .toPlainDateTime()
    .toString({ smallestUnit: "minute" });
export function bounds(f, now) {
  const { zone, when, at } = f;
  const d = localDate(now, zone);
  const midnight = (n) =>
    d.add({ days: n }).toZonedDateTime(zone).epochMilliseconds;
  switch (when) {
    case "custom": {
      const p = T.PlainDateTime.from(at),
        z = p.toZonedDateTime(zone, {
          disambiguation: f.fold === "later" ? "later" : "earlier",
        });
      if (!z.toPlainDateTime().equals(p))
        throw Error(
          "That time is skipped when clocks change. Choose another time.",
        );
      const t = z.epochMilliseconds;
      return [t, t + 1];
    }
    case "today":
      return [midnight(0), midnight(1)];
    case "tomorrow":
      return [midnight(1), midnight(2)];
    case "week":
      return [midnight(0), midnight(7)];
    case "soon":
      return [now, now + 30 * minute];
    case "hour":
      return [now, now + hour];
    case "three":
      return [now, now + hour * 3];
    default:
      return [now, now + 1];
  }
}
export const distance = (a, b) => {
  const r = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) *
      Math.cos(b.lat * r) *
      Math.sin(((a.lng - b.lng) * r) / 2) ** 2;
  const miles = 7918 * Math.asin(Math.min(1, Math.sqrt(h)));
  return a.extraCity ? Math.min(miles, distance(a.extraCity, b)) : miles;
};
export function match(e, f, favs, near) {
  const { s, p } = e;
  return (
    (!f.origin || p.origin === f.origin) &&
    (!f.genre || p.tags.includes(f.genre)) &&
    (!f.station || s.id === f.station) &&
    (!f.region || s.region === f.region) &&
    (!f.division || s.division === f.division) &&
    (!f.country || s.country === f.country) &&
    (!f.state || s.state === f.state) &&
    (!f.host || p.host === f.host) &&
    (!f.network || p.provider === f.network) &&
    (!f.format || p.format === f.format) &&
    (!near || distance(s, near) <= +f.radius) &&
    (!f.favorites || [s.id, p.key, p.host].some((x) => x && favs.has(x))) &&
    (!f.q ||
      f.q
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((x) =>
          x === "nyc" ? s.city === "New York City" : e.search.includes(x),
        ))
  );
}
export function group(rows, enabled) {
  const result = [],
    index = new Map();
  for (let row of rows) {
    const { p, a, b } = row;
    if (
      !enabled ||
      !p.series ||
      !["National", "International", "Regional"].includes(p.origin)
    ) {
      result.push([row]);
      continue;
    }
    const key = JSON.stringify([
      p.series,
      p.provider,
      a,
      b,
      p.host,
      row.episode ?? "",
    ]);
    if (!index.has(key)) {
      index.set(key, []);
      result.push(index.get(key));
    }
    index.get(key).push(row);
  }
  return result;
}
export function ics(e, now = Date.now()) {
  const utc = (n) =>
    new Date(n).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const safe = (t) =>
    t
      .replaceAll("\\", "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/[,;]/g, "\\$&");
  const fold = (line) => {
    let out = "",
      length = 0;
    for (const char of line) {
      let n = new TextEncoder().encode(char).length;
      if (length + n > 75) {
        out += "\r\n ";
        length = 1;
      }
      out += char;
      length += n;
    }
    return out;
  };
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Stringfest Analytics//Radio Watch//EN",
    "BEGIN:VEVENT",
    "UID:" + e.s.id + "-" + e.a + "@classicalradio.stringfestanalytics.com",
    "DTSTAMP:" + utc(now),
    "DTSTART:" + utc(e.a),
    "DTEND:" + utc(e.b),
    "SUMMARY:" +
      safe(
        e.p.title + (e.p.host ? " with " + e.p.host : "") + " · " + e.s.code,
      ),
    "DESCRIPTION:" +
      safe("Check the schedule before listening. " + e.s.schedule),
    "URL:" + e.s.url,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
