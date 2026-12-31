import { Temporal as T } from "@js-temporal/polyfill";
import { load } from "cheerio";
import { request } from "./http.js";
import { relevant } from "./programs.js";
import { california, khfm, wcpe } from "./recurring.js";
import fs from "node:fs";
const read = (name) => JSON.parse(fs.readFileSync("data/" + name + ".json"));
export const date = (d, n = 0) =>
  T.PlainDate.from(d).add({ days: n }).toString();
export const at = (d, t, zone) =>
  T.PlainDate.from(d).toPlainDateTime(t).toZonedDateTime(zone)
    .epochMilliseconds;
export const wall = (day, min, zone) =>
  at(
    date(day, Math.floor(min / 1440)),
    String(Math.floor((min % 1440) / 60)).padStart(2, "0") +
      ":" +
      String(min % 60).padStart(2, "0"),
    zone,
  );
const tidy = (str) => str?.replace(/\s+/g, " ").trim();
const html = async (url) => (await request(url)).text();
// Use whole weeks so Sunday-only schedules don't halve as the window moves.
export function weekly(rules, start, zone, n = 14) {
  let rows = [];
  for (let i = 0; i < n; i++) {
    let d = date(start, i),
      day = T.PlainDate.from(d).dayOfWeek;
    for (let [days, from, to, title, since, until] of rules) {
      if (
        !days.includes(String(day)) ||
        (since && d < since) ||
        (until && d > until)
      )
        continue;
      let a = at(d, from, zone),
        b = at(to <= from ? date(d, 1) : d, to, zone);
      if (b > a) rows.push([a, b, title, "Weekly"]);
    }
  }
  return rows;
}
export function exceptions(rows, changes = [], zone) {
  for (let [day, start, end, title] of changes) {
    let a = at(day, start, zone),
      b = at(end <= start ? date(day, 1) : day, end, zone);
    rows = rows.flatMap(([s, e, ...rest]) =>
      s >= b || e <= a
        ? [[s, e, ...rest]]
        : [
            ...(s < a ? [[s, a, ...rest]] : []),
            ...(e > b ? [[b, e, ...rest]] : []),
          ],
    );
    if (title) rows.push([a, b, title, "Special"]);
  }
  return rows;
}
export function cadence(json, brand) {
  if (!Array.isArray(json.episodes) || json.episodes.length !== json.total)
    throw Error("Incomplete response");
  if (
    brand &&
    !json.episodes.some(
      ({ episode }) =>
        episode.programName?.startsWith(brand + " ") ||
        episode.programName?.startsWith(brand + "'s ") ||
        episode.programName?.startsWith(brand + "’s "),
    )
  )
    throw Error("Expected station branding missing from schedule");
  return json.episodes.map(({ episode: e }) => {
    const s = Date.parse(e.start.utc),
      end = Date.parse(e.end.utc);
    return [
      s,
      end % 60000 === 59000 ? end + 1000 : end,
      tidy(e.programName),
      e.priority > 0 ? "Special" : "Dated",
    ];
  });
}
function clock(x) {
  const m = x.trim().match(/^(\d+)(?::(\d+))?\s*(AM|PM)$/i);
  if (!m) throw Error("Unreadable time " + x);
  return (
    String((+m[1] % 12) + (/pm/i.test(m[3]) ? 12 : 0)).padStart(2, "0") +
    ":" +
    (m[2] || "00")
  );
}
// CoastAlaska grids run Sunday first. A rowspan occupies that day until
// the next start, so the cell index alone does not identify a weekday.
export function coastAlaska(raw) {
  const $ = load(raw),
    grid = $("table.ss_schedule"),
    days = grid
      .find("thead tr")
      .first()
      .children()
      .map((_, el) => tidy($(el).text()))
      .get(),
    lines = grid.find("tbody tr"),
    rules = [],
    busy = Array(7).fill(0);
  if (
    grid.length !== 1 ||
    lines.length !== 48 ||
    days.join(" ") !== "Time Sun Mon Tue Wed Thu Fri Sat"
  )
    throw Error("Unexpected CoastAlaska grid");
  const time = (i) =>
    String(Math.floor(i / 2) % 24).padStart(2, "0") + (i % 2 ? ":30" : ":00");
  lines.each((i, tr) => {
    if (clock(tidy($(tr).children("th").text())) !== time(i))
      throw Error("Unexpected CoastAlaska time");
    let col = 0;
    $(tr)
      .children("td")
      .each((_, el) => {
        while (busy[col] > i) col++;
        const span = Number(el.attribs.rowspan || 1);
        if (
          col >= 7 ||
          !Number.isInteger(span) ||
          span < 1 ||
          span + i > 48 ||
          (el.attribs.colspan || "1") !== "1"
        )
          throw Error("Invalid CoastAlaska span");
        busy[col] = i + span;
        const title = tidy($(el).text());
        if (title)
          rules.push([String(col || 7), time(i), time(i + span), title]);
        col++;
      });
    if (busy.some((end) => end <= i)) throw Error("Missing CoastAlaska cell");
  });
  return rules;
}
export function dayton(raw) {
  let $ = load(raw),
    rules = [];
  if ($("dd").length !== 7) throw Error("Expected seven days");
  $("dd").each((i, x) => {
    $(x).find("br").replaceWith("¦");
    for (let line of $(x).text().split("¦")) {
      let m = tidy(line).match(
        /^(\d+(?::\d+)?[AP]M)\s*[-–]\s*(\d+(?::\d+)?[AP]M)\s*(.+)/i,
      );
      if (!m) continue;
      let label = m[3].replace(/\s*\([^()]*@[^()]*\)/g, "");
      if (/\((moves January 3|ends December 27)\)/i.test(label)) continue;
      const start = /begins January 3/i.test(label) ? "2027-01-03" : undefined;
      label = label.replace(/\s*\(begins January 3\)/i, "");
      if (/\((begins|moves|ends) /i.test(label))
        throw Error("New Dayton change date needs review");
      rules.push([String(i + 1), clock(m[1]), clock(m[2]), label, start]);
    }
  });
  if (rules.length < 40) throw Error("Short Dayton week");
  return rules;
}
export function portland(raw) {
  let $ = load(raw),
    t = $("table").first(),
    days = [
      ...new Set(
        t
          .find("[data-column-id]")
          .map((i, x) => x.attribs["data-column-id"])
          .get()
          .filter(Boolean),
      ),
    ];
  if (days.length !== 7) throw Error("Bad column count");
  let rules = [];
  t.find(".mptt-event-container").each((i, x) => {
    let times = $(x)
      .find("time")
      .map((i, x) => clock($(x).text()))
      .get();
    rules.push([
      String(days.indexOf($(x).closest("td").attr("data-column-id")) + 1),
      ...times,
      tidy($(x).find(".event-title").text()),
    ]);
  });
  return rules;
}
export function toledo(raw, zone) {
  let $ = load(raw),
    items = [];
  $(".schedule-programs a").each((i, x) => {
    const m = x.attribs.href.match(
      /\/(\d\d)-(\d\d)-(\d\d)\/(\d\d)-(\d\d)-(\d\d)$/,
    );
    if (!m) throw Error("Unknown WGTE date");
    const day = "20" + m[3] + "-" + m[1] + "-" + m[2];
    items.push([
      at(day, m[4] + ":" + m[5] + ":" + m[6], zone),
      tidy($(x).text()).replace(/ \(\d+:\d+ [ap]m\)$/i, ""),
      day,
    ]);
  });
  items.sort((a, b) => a[0] - b[0]);
  return items.map(([s, title, d], i) => [
    s,
    items[i + 1]?.[0] || at(date(d, 1), "00:00", zone),
    title,
    "Dated",
  ]);
}
export function composer(raw, monday, zone) {
  const $ = load(raw),
    busy = Array(7).fill(0),
    rows = [];
  if ($("table.weekly tbody tr").length !== 1440)
    throw Error("Changed minute grid");
  $("table.weekly tbody tr").each((min, tr) => {
    let col = 0;
    $(tr)
      .children("td")
      .slice(1)
      .each((_, td) => {
        while (busy[col] > min) col++;
        const span = Number(td.attribs.rowspan || 1);
        if (col > 6 || span < 1) throw Error("Unexpected column or duration");
        busy[col] = min + span;
        let title = tidy(
          $(td).find("strong").first().clone().find("p").remove().end().text(),
        );
        const host = tidy($(td).find("p").text()).match(
          /^Hosted by ([\p{L} .'-]{3,45})$/u,
        )?.[1];
        let d = date(monday, col++);
        if (title)
          rows.push([
            wall(d, min, zone),
            wall(d, min + span, zone),
            title + (host && !title.includes(host) ? " with " + host : ""),
            "Dated",
          ]);
      });
  });
  return rows;
}
export function mpr(raw) {
  const $ = load(raw),
    hosts = JSON.parse($("#__NEXT_DATA__").text()).props.pageProps.data.hosts;
  return hosts.map((x) => [
    Date.parse(x.startTime),
    Date.parse(x.endTime),
    x.showName.replaceAll("®", "") + (x.hostName ? " with " + x.hostName : ""),
    "Dated",
  ]);
}
function wqxrPath(d) {
  const month = new Date(d + "T12:00Z")
    .toLocaleString("en-US", { month: "short", timeZone: "UTC" })
    .toLowerCase();
  return (
    "/schedule/" +
    d.slice(0, 4) +
    "/" +
    month +
    "/" +
    d.slice(-2) +
    "/?scheduleStation=wqxr"
  );
}
export function wqxr(raw, d, zone) {
  const $ = load(raw);
  if (
    !$("title").text().includes("WQXR 105.9 FM") ||
    $('link[rel="canonical"]').attr("href") !==
      "https://www.wqxr.org" + wqxrPath(d)
  )
    throw Error("WQXR date or channel mismatch for " + d);
  const entries = $(".schedule-table .event .head")
    .toArray()
    .map((el) => [
      at(d, clock(tidy($(el).find(".time").text())), zone),
      tidy($(el).find(".program").text()),
    ]);
  if (entries[0]?.[0] !== at(d, "00:00", zone))
    throw Error("Incomplete WQXR day " + d);
  return entries.map(([start, title], i) => [
    start,
    entries[i + 1]?.[0] ?? at(date(d, 1), "00:00", zone),
    title,
    "Dated",
  ]);
}
// A recorded playlist supersedes the recurring schedule. A shorter segment
// such as Bach Hour can also be nested inside a longer afternoon show.
export function spinitron(items, from, until, code) {
  const path = "/" + code + "/";
  const slots = items
    .map((x) => {
      const a = Date.parse(x.start),
        b = Date.parse(x.end);
      if (!x.url?.startsWith(path) || !(b > a) || !tidy(x.title))
        throw Error("Invalid " + code + " calendar");
      let title = tidy(x.title);
      // WVUD sometimes puts the presenter in a separate calendar field.
      if (
        code === "WVUD" &&
        title === "Fine Tuning" &&
        x.text === "Evan MacBride"
      )
        title += " with " + x.text;
      return {
        a,
        b,
        title,
        priority: x.url.startsWith(path + "pl/") ? 2 : x.oneOff ? 1 : 0,
      };
    })
    .filter((x) => x.b > from && x.a < until)
    .sort((x, y) => y.priority - x.priority || x.b - x.a - (y.b - y.a));
  const cuts = [...new Set(slots.flatMap((x) => [x.a, x.b]))].sort(
    (a, b) => a - b,
  );
  const rows = [];
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1],
      b = cuts[i];
    const show = slots.find((x) => x.a <= a && b <= x.b);
    if (!show) continue;
    const prev = rows.at(-1);
    if (prev && prev[1] === a && prev[2] === show.title && prev[0] >= show.a)
      prev[1] = b;
    else rows.push([a, b, show.title, "Dated"]);
  }
  return rows;
}
const weekdays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
function daySlots(entries, label) {
  if (
    entries[0]?.[0] !== "00:00" ||
    entries.some(
      ([t, name], i) => !t || !name || (i > 0 && t <= entries[i - 1][0]),
    )
  )
    throw Error("Incomplete schedule for " + label);
  return entries.map(([time, name], i) => [
    time,
    entries[i + 1]?.[0] || "00:00",
    name,
  ]);
}
export function broadcastWeek(raw, id) {
  const $ = load(raw);
  return weekdays.flatMap((day, i) => {
    const slots =
      id === "weta"
        ? $("#" + day + " .schedule-item")
            .toArray()
            .map((el) => {
              const link = $(el).find(".schedule-item__title");
              return [
                clock(tidy($(el).find(".schedule-item__time").text())),
                (link.find('a[href^="/fm/hosts/"]').length
                  ? "WETA Classical with "
                  : "") + tidy(link.text()),
              ];
            })
        : $("#panel_" + day + " .kxt-schedule-block")
            .toArray()
            .map((el) => [
              clock(
                tidy($(el).find(".timeslot").text())
                  .replace(/^midnight$/i, "12am")
                  .replace(/^noon$/i, "12pm"),
              ),
              tidy($(el).find(".show").text()),
            ]);
    return daySlots(slots, day).map((slot) => [String(i + 1), ...slot]);
  });
}
export function king(raw) {
  const $ = load(raw);
  const blocks = JSON.parse(
    $("#__NEXT_DATA__").text(),
  ).props.data.airBlocks.nodes.map((n) => n.airBlock);
  function time(n) {
    if (n == null || n === 24) return "00:00";
    return T.PlainTime.from("00:00")
      .add({ minutes: Math.round(n * 60) })
      .toString({ smallestUnit: "minute" });
  }
  return weekdays.flatMap((day, i) => {
    // Embedded features are already part of the host's larger block.
    const entries = blocks
      .filter(
        (b) =>
          !b.parentShow && b.days.toLowerCase() === day && b.weeks === "Weekly",
      )
      .sort((a, b) => a.startTime - b.startTime);
    const times = daySlots(
      entries.map((b) => {
        const host = b.linkedHost?.[0]?.hostFields.fullname;
        const title = b.show[0].showFields.title;
        return [time(b.startTime), title + (host ? " with " + host : "")];
      }),
      day,
    );
    return times.map((slot, j) => {
      if (slot[1] !== time(entries[j].endTime))
        throw Error("Unresolved KING slot on " + day);
      return [String(i + 1), ...slot];
    });
  });
}
export function kmfa(raw, start, end, zone) {
  const $ = load(raw);
  // Short shows share the printed time scale. Match the top of each
  // program to its labeled half-hour tick, and check any explicit times.
  const ticks = new Map();
  const top = (el) =>
    $(el)
      .attr("style")
      ?.match(/top:\s*([\d.]+)px/)?.[1];
  $(".days")
    .prev()
    .find(".program:not(.cornerSpacer)")
    .each((_, el) => ticks.set(top(el), clock(tidy($(el).text()))));
  if (ticks.size !== 48) throw Error("KMFA time scale changed");
  const dates = new Map();
  for (let d = start; d <= end; d = date(d, 1)) {
    const label = new Date(d + "T12:00Z")
      .toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      })
      .replaceAll(",", "")
      .toUpperCase();
    dates.set(label, d);
  }
  const rows = [];
  $(".days .day").each((_, day) => {
    const d = dates.get(tidy($(day).find(".dayLabel").text()).toUpperCase());
    if (!d) return;
    const cells = $(day).find(".program").toArray();
    const entries = cells.map((el) => [
      ticks.get(top(el)),
      tidy($(el).find("a").text()).replace(" With ", " with "),
    ]);
    for (const [i, [a, b, name]] of daySlots(entries, d).entries()) {
      const times = $(cells[i])
        .find("span")
        .toArray()
        .map((el) => clock(tidy($(el).text())));
      if (times.length && (a !== times[0] || b !== times[1]))
        throw Error("KMFA clock mismatch");
      rows.push([
        at(d, a, zone),
        at(b === "00:00" ? date(d, 1) : d, b, zone),
        name,
        "Dated",
      ]);
    }
  });
  if (!rows.length || rows.at(-1)[1] < at(date(start, 6), "00:00", zone))
    throw Error("Short KMFA calendar");
  return rows;
}
export function houston(raw, d, zone) {
  const $ = load(raw);
  const day = new Date(d + "T12:00Z").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  if (!$("h3").text().includes(day))
    throw Error("Houston schedule date changed");
  const entries = $(".proglist > li > h2")
    .toArray()
    .map((el) => {
      const label = tidy($(el).find("strong").text());
      const title = $(el).find('a[href*="classical24.org"]').length
        ? "Classical 24"
        : tidy($(el).text().replace(label, ""));
      return [clock(label.replace(/:$/, "")), title];
    });
  return daySlots(entries, d).map(([a, b, name]) => [
    at(d, a, zone),
    at(b === "00:00" ? date(d, 1) : d, b, zone),
    name,
    "Dated",
  ]);
}
export async function collect(s, today) {
  const start = date(today, -1),
    end = date(today, 9),
    zone = s.zone;
  let rows, rules, verified;
  const reviewed = read("reviewed")[s.id];
  if (s.adapter === "review") {
    if (!reviewed) throw Error("Missing reviewed schedule");
    rules = reviewed.rules;
    verified = reviewed.checked;
  } else if (s.adapter === "california") {
    rules = await california(s.shows, html);
  } else if (s.adapter === "kuhf") {
    rows = [];
    for (let d = start; d <= end; d = date(d, 1))
      rows.push(
        ...houston(
          await html(s.schedule + d.replaceAll("-", "/") + "/"),
          d,
          zone,
        ),
      );
  } else if (s.adapter === "wqxr") {
    rows = [];
    for (let d = start; d <= end; d = date(d, 1)) {
      const raw = await html(
        "https://wqxr-legacy.prod.nypr.digital" + wqxrPath(d),
      );
      rows.push(...wqxr(raw, d, zone));
    }
  } else if (s.adapter === "spinitron") {
    const until = date(end, 1);
    const feed = await request(
      s.schedule + "-feed?timeslot=30&start=" + start + "&end=" + until,
    );
    rows = spinitron(
      await feed.json(),
      at(start, "00:00", zone),
      at(until, "00:00", zone),
      s.code,
    );
    const todayStart = at(today, "00:00", zone);
    if (!rows.some(([, b, title]) => b > todayStart && relevant(s, title)))
      throw Error("No upcoming " + s.code + " classical schedule");
  } else if (s.adapter === "mpr") {
    rows = [];
    for (let d = start; d <= end; d = date(d, 1))
      rows.push(...mpr(await html(s.schedule + "/" + d)));
  } else {
    // A confirmed branded Cadence feed can identify itself independently
    // of the presentation page. Reject missing branding, even for a full grid.
    const branded = s.adapter === "cadence" && s.channelBrand;
    const page = branded ? null : await html(s.schedule);
    if (!branded && s.channelId && !page.includes(s.channelId))
      throw Error("Channel changed on station page");
    switch (s.adapter) {
      case "khfm":
        rules = khfm(page);
        break;
      case "wcpe":
        rules = wcpe(page);
        break;
      case "weta":
      case "wrr":
        rules = broadcastWeek(page, s.adapter);
        break;
      case "king":
        rules = king(page);
        break;
      case "kmfa":
        rows = kmfa(page, start, end, zone);
        break;
      case "cadence": {
        const result = await request(
          "https://cadence.nprstations.org/api/cadence/widget/",
          "POST",
          0,
          {
            channelId: s.channelId,
            startDate: start,
            endDate: end,
            from: 0,
            size: 500,
            includeProgramDetails: true,
          },
        );
        rows = cadence(await result.json(), branded);
        break;
      }
      case "composer": {
        rows = [];
        const monday = date(start, 1 - T.PlainDate.from(start).dayOfWeek);
        for (let d = monday; d <= end; d = date(d, 7))
          rows.push(
            ...composer(
              await html(
                "https://api.composer.nprstations.org/v1/widget/" +
                  s.channelId +
                  "/week?date=" +
                  d +
                  "," +
                  date(d, 6),
              ),
              d,
              zone,
            ),
          );
        break;
      }
      case "coastAlaska":
        rules = coastAlaska(page);
        break;
      case "dayton":
        rules = dayton(page);
        break;
      case "portland":
        rules = portland(page);
        break;
      case "toledo":
        rows = toledo(page, zone);
        break;
      default:
        throw Error("No adapter");
    }
  }
  if (rules) rows = weekly(rules, start, zone);
  const specials = read("exceptions")[s.id]?.filter(
    ([d]) => d >= start && d <= date(start, rules ? 13 : 10),
  );
  rows = exceptions(rows, specials, zone);
  return { rows, verified: verified || new Date().toISOString() };
}
export function validate(rows, previous = [], now = Date.now()) {
  if (!rows.length || rows.length < previous.length * 0.55)
    throw Error("Missing or unusually short schedule");
  rows.sort((a, b) => a[0] - b[0]);
  let end = 0;
  for (let [a, b, title] of rows) {
    if (
      !Number.isFinite(a) ||
      !Number.isFinite(b) ||
      a >= b ||
      b - a > 86400000 * 1.1 ||
      !title?.trim() ||
      title.length > 210
    )
      throw Error("Invalid schedule entry");
    if (a < end)
      throw Error("Conflicting listings at " + new Date(a).toISOString());
    end = b;
  }
  if (end <= now) throw Error("No upcoming data");
  return rows;
}
