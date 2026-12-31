import { load } from "cheerio";

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const tidy = (text) => text.replace(/\s+/g, " ").trim();
const weekday = (day) => {
  const index = days.findIndex((x) => x.toLowerCase() === day.toLowerCase());
  if (index < 0) throw Error("Unrecognized weekday");
  return String(index + 1);
};
function dayList(text) {
  const range = text.split(/\s*[-–]\s*/);
  if (range.length === 2) {
    const first = weekday(range[0]),
      last = weekday(range[1]);
    if (first > last) throw Error("Ambiguous day range");
    return "1234567".slice(+first - 1, +last);
  }
  return text.split(/,\s*/).map(weekday).sort().join("");
}
function clock(raw, end = "") {
  const clean = (t) => t.toLowerCase().replace(/[. ]/g, "");
  const value = clean(raw);
  if (value === "midnight") return "00:00";
  if (value === "noon") return "12:00";
  const parts = value.match(/^(1[012]|0?[1-9])(?::([0-5]\d))?(am|pm)?$/);
  const meridiem = parts?.[3] || clean(end).match(/(am|pm)$/)?.[1];
  if (!parts || !meridiem) throw Error("Unclear broadcast time");
  return (
    String((+parts[1] % 12) + (meridiem === "pm" ? 12 : 0)).padStart(2, "0") +
    ":" +
    (parts[2] || "00")
  );
}
function slot(day, start, end, title) {
  const a = clock(start, end),
    b = clock(end);
  if (!day || !title || (b <= a && b !== "00:00") || b === a)
    throw Error("Unclear recurring slot");
  return [day, a, b, title];
}
export function wcpe(raw) {
  const $ = load(raw),
    rules = [];
  $("li").each((_, el) => {
    const m = tidy($(el).text()).match(
      /^([^:]+): (\w+)s, (.+?)\s*[–—-]\s*(.+)$/i,
    );
    if (m) rules.push(slot(weekday(m[2]), m[3], m[4], m[1]));
  });
  // A line with only a start time (e.g. Saturdays on Point) is not a slot.
  if (rules.length < 6 || !rules.some((x) => x[3] === "Great Sacred Music"))
    throw Error("WCPE specialty schedule incomplete");
  return rules;
}

const series = new Map([
  ["MORNINGS", "Mornings"],
  ["PERFORMANCE TODAY", "Performance Today"],
  ["MID-DAYS", "Mid-Days"],
  ["ALEXIS IN THE AFTERNOONS", "Alexis in the Afternoons"],
  ["WEEKNIGHTS", "Weeknights"],
  ["SATURDAY MORNINGS", "Saturday Mornings"],
  ["WFMT ORCHESTRA SERIES", "WFMT Orchestra Series"],
  ["THE SACRED HOURS", "The Sacred Hours"],
  ["SUNDAY BAROQUE", "Sunday Baroque"],
  ["SUNDAY AFTERNOON", "Sunday Afternoon"],
  ["FROM THE TOP", "From the Top"],
  ["CHICAGO SYMPHONY ORCHESTRA", "Chicago Symphony Orchestra"],
]);
export function khfm(raw) {
  const $ = load(raw),
    rules = [];
  const lines = $(".vc_row")
    .toArray()
    .filter((el) => !$(el).find(".vc_row").length)
    .map((el) => tidy($(el).text()));
  // A monthly feature displaces some, but not all, weekday afternoons.
  // Exclude its entire weekday slot until exact dated substitutions are known.
  const features = lines
    .filter((t) => /\(Monthly\)/i.test(t))
    .map((t) => {
      const m = t.match(
        /^\d+(?:st|nd|rd|th) (Mon|Tue|Wed|Thu|Fri) (\d+(?::\d+)?[ap]m) /,
      );
      if (!m) throw Error("Unrecognized KHFM monthly exception");
      return [weekday(days.find((d) => d.startsWith(m[1]))), clock(m[2])];
    });
  if (features.length < 3) throw Error("KHFM monthly exceptions need review");
  let current;
  for (const line of lines) {
    if (["Monday-Friday", "Saturday", "Sunday"].includes(line)) {
      current = dayList(line);
      continue;
    }
    if (/approx\.|\(Monthly\)/i.test(line)) continue;
    const m = line.match(
      /^(\d+(?::\d+)?[ap]m)\s*[-–]\s*(\d+(?::\d+)?[ap]m|Midnight) (.+)$/i,
    );
    if (!m) continue;
    const [show, host] = m[3].split(" HOST: ");
    const key = show
      .split(" A front row")[0]
      .split(" National show")[0]
      .replace(/ WITH \S+$/, "");
    const name = series.get(key);
    if (
      !name ||
      (!host &&
        ![
          "PERFORMANCE TODAY",
          "WFMT ORCHESTRA SERIES",
          "FROM THE TOP",
        ].includes(key))
    )
      throw Error("KHFM program or presenter needs review");
    const row = slot(current, m[1], m[2], name + (host ? " with " + host : ""));
    for (const [day, at] of features)
      if (at >= row[1] && at < (row[2] === "00:00" ? "24:00" : row[2]))
        row[0] = row[0].replace(day, "");
    if (row[0]) rules.push(row);
  }
  if (
    rules.length < 12 ||
    !rules.some((r) => r[0] === "6") ||
    !rules.some((r) => r[0] === "7")
  )
    throw Error("KHFM schedule incomplete");
  return rules;
}

export function californiaShow(raw, title) {
  const $ = load(raw),
    heading = $("h1").first(),
    entries = [];
  if (tidy(heading.text()) !== title)
    throw Error("Classical California show changed: " + title);
  heading
    .next()
    .children()
    .each((_, el) => {
      const fields = $(el).children("span");
      if (!fields.length) return;
      const times = tidy(fields.eq(1).text()).split(/\s*[-–]\s*/);
      if (fields.length !== 2 || times.length !== 2)
        throw Error("Invalid California show hours");
      entries.push(
        slot(dayList(tidy(fields.first().text())), times[0], times[1], title),
      );
    });
  const result = [];
  for (const day of "1234567") {
    const applicable = entries.filter((r) => r[0].includes(day));
    // A specific day overrides the range at the same start. Keep a second
    // broadcast on the same day, e.g. Sunday's midnight and 10 pm shows.
    const exact = new Set(
      applicable.filter((r) => r[0] === day).map((r) => r[1]),
    );
    const slots = applicable.filter((r) => r[0] === day || !exact.has(r[1]));
    if (new Set(slots.map((r) => r[2])).size < slots.length) {
      if (day === "6" && title === "Classical Music with Solomon Reynolds")
        continue;
      throw Error("Conflicting start times for " + title);
    }
    result.push(...slots.map((r) => [day, ...r.slice(1)]));
  }
  if (!result.length) throw Error("Missing hours for " + title);
  return result;
}
export async function california(shows, fetchHtml) {
  const rules = [];
  for (const [name, url] of Object.entries(shows))
    rules.push(...californiaShow(await fetchHtml(url), name));
  if (rules.length < 42)
    throw Error("Classical California schedule incomplete");
  return rules;
}
