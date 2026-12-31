import { Temporal as T } from "@js-temporal/polyfill";
import { load } from "cheerio";
import { request } from "./http.js";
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
export async function collect(s, today) {
  const start = date(today, -1),
    end = date(today, 9),
    zone = s.zone;
  let rows, rules, verified;
  const reviewed = read("reviewed")[s.id];
  if (reviewed) {
    rules = reviewed.rules;
    verified = reviewed.checked;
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
  rows = exceptions(rows, read("exceptions")[s.id], zone);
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
