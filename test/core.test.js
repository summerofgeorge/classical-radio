import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  at,
  weekly,
  exceptions,
  validate,
  cadence,
  composer,
  coastAlaska,
  dayton,
  toledo,
  mpr,
  wqxr,
  spinitron,
} from "../scripts/adapters.js";
import {
  geography,
  parentRegion,
  regions,
  normalizeLocation,
} from "../src/geography.js";
import { program, relevant } from "../scripts/programs.js";
import { maintenance, coverage } from "../scripts/maintenance.js";
import {
  bounds,
  day,
  hour,
  minute,
  ics,
  match,
  distance,
  group,
  toWall,
} from "../src/core.js";
const zone = "America/New_York";
test("Coverage notices a missing market even after registry removal", () => {
  const j = JSON.parse(fs.readFileSync("dist/radio.json"));
  const active = new Set(j.stations.filter((s) => s.count).map((s) => s.id));
  const report = coverage(j.stations, active);
  assert.equal(report.statesWithListings, 50);
  assert.deepEqual(report.missingStates, []);
  assert.deepEqual(report.missingMarkets, []);
  assert.ok(report.partialMarkets.includes("Pittsburgh"));
  assert.ok(!report.missingStates.includes("WA"));
  assert.deepEqual(
    coverage(
      j.stations.filter((s) => s.city !== "New York City"),
      active,
    ).missingMarkets,
    ["New York City"],
  );
  active.delete("king");
  assert.deepEqual(coverage(j.stations, active).missingMarkets, ["Seattle"]);
  assert.deepEqual(coverage(j.stations, active).missingStates, ["WA"]);
  active.delete("wvud");
  assert.deepEqual(coverage(j.stations, active).missingStates, ["DE", "WA"]);
});
test("A state with only expired listings or distant events is a coverage gap", () => {
  const t = Date.parse("2026-12-31T15:00Z");
  const data = {
    stations: [
      { id: "wvud", state: "DE", verified: new Date(t).toISOString() },
    ],
    programs: [{ station: "wvud" }],
    events: [
      [t - hour, t, 0],
      [t + 7 * day, t + 7 * day + hour, 0],
    ],
  };
  assert.ok(maintenance(data, {}, t).coverage.missingStates.includes("DE"));
  data.events.push([t + day, t + day + hour, 0]);
  assert.ok(!maintenance(data, {}, t).coverage.missingStates.includes("DE"));
});
test("WVUD calendar data is station-specific, scoped to Fine Tuning", () => {
  const entry = {
    title: "Fine Tuning",
    text: "Evan MacBride",
    url: "/WVUD/show/222808/Fine-Tuning",
    start: "2026-12-31T11:00:00-0500",
    end: "2026-12-31T13:00:00-0500",
  };
  assert.throws(() => spinitron([entry], 0, Infinity, "WKCR"), /Invalid WKCR/);
  const [[a, b, t]] = spinitron([entry], 0, Infinity, "WVUD");
  assert.equal(b - a, 2 * hour);
  assert.equal(program({ id: "wvud", code: "WVUD" }, t).host, "Evan MacBride");
  assert.equal(relevant({ id: "wvud" }, "Jazz"), false);
  assert.equal(
    relevant({ id: "wmpn", mixed: true }, "Baroque Down Palace"),
    false,
  );
  assert.ok(relevant({ id: "kcnd", mixed: true }, "Prebys on Classics"));
  assert.equal(relevant({ id: "wcnh" }, "NH News Recap"), false);
  assert.ok(!relevant({ id: "kcnd", mixed: true }, "Prebys on Jazz"));
});
test("NYC is a city query and is not a substring of SymphonyCast", () => {
  const f = { q: "NYC" };
  assert.equal(
    match({ s: { city: "Cleveland" }, search: "symphonycast" }, f),
    false,
  );
  assert.equal(
    match({ s: { city: "New York City" }, search: "wqxr" }, f),
    true,
  );
});
test("Only classical listings appear on the new mixed schedules", () => {
  const j = JSON.parse(fs.readFileSync("dist/radio.json"));
  const on = (id) => j.programs.filter((p) => p.station === id);
  assert.ok(on("weta").some((p) => p.host && p.origin === "Local"));
  assert.ok(!on("weta").some((p) => /news/i.test(p.title)));
  assert.ok(
    on("kuhf").some(
      (p) => p.title === "Classical 24" && p.origin === "National",
    ),
  );
  assert.ok(
    on("wkcr").some((p) => /cereal music|bach|classical|opera/i.test(p.title)),
  );
  assert.ok(on("king").some((p) => p.host && p.origin === "Local"));
});
test("All states and DC have one Census division, territories remain separate", () => {
  assert.equal(geography.size, 51);
  assert.equal(Object.keys(regions).length, 4);
  assert.equal(parentRegion.size, 9);
  for (const state of ["AK", "HI", "WA", "CA", "OR"])
    assert.deepEqual(geography.get(state), {
      region: "West",
      division: "Pacific",
    });
  assert.equal(geography.get("DC").division, "South Atlantic");
  assert.equal(geography.get("NY").division, "Middle Atlantic");
  assert.equal(geography.get("OH").division, "East North Central");
  for (const state of ["PR", "GU"]) assert.ok(!geography.has(state));
  const f = { division: "Middle Atlantic" };
  normalizeLocation(f);
  assert.equal(f.region, "Northeast");
  assert.ok(match({ s: geography.get("NY") }, f));
  assert.ok(!match({ s: geography.get("MA") }, f));
  const old = { region: "Caribbean" };
  normalizeLocation(old);
  assert.deepEqual(old, { state: "PR" });
});
test("WQXR verifies the date and service and uses local midnight across DST", () => {
  const raw =
    '<title>WQXR 105.9 FM</title><link rel="canonical" href="https://www.wqxr.org/schedule/2027/mar/14/?scheduleStation=wqxr"><div class="schedule-table"><div class="event"><div class="head"><b class="time">12:00 AM</b><i class="program">New York At Night</i></div><div class="head"><b class="time">05:30 AM</b><i class="program">Mornings</i></div></div></div>';
  const x = wqxr(raw, "2027-03-14", zone);
  assert.equal(x[1][1] - x[0][0], 23 * hour);
  assert.equal(x[0][1], x[1][0]);
  assert.throws(() => wqxr(raw, "2027-03-15", zone), /mismatch/);
  assert.throws(
    () => wqxr(raw.replace("105.9 FM", "Operavore"), "2027-03-14", zone),
    /mismatch/,
  );
});
test("WKCR removes overlaps and respects preemptions on a mixed schedule", () => {
  const item = (title, a, b, kind = "show") => ({
    title,
    url: "/WKCR/" + kind + "/1",
    start: "2027-01-01T" + a + ":00:00-0500",
    end: "2027-01-01T" + b + ":00:00-0500",
  });
  const slots = spinitron(
    [
      item("Afternoon Classical", 15, 18),
      item("Bach Hour", 17, 18),
      item("Jazz", 16, 17, "pl"),
    ],
    0,
    Infinity,
    "WKCR",
  );
  validate(slots, [], 0);
  assert.deepEqual(
    slots.map((x) => x[2]),
    ["Afternoon Classical", "Jazz", "Bach Hour"],
  );
  assert.ok(slots.every((x) => x[1] - x[0] === hour));
  assert.deepEqual(
    slots.filter((x) => relevant({ id: "wkcr" }, x[2])).map((x) => x[2]),
    ["Afternoon Classical", "Bach Hour"],
  );
});
test("A directly verified schedule must identify the expected station", () => {
  const episode = {
    programName: "Morning Classics",
    start: { utc: "2027-01-01T13:00:00Z" },
    end: { utc: "2027-01-01T14:00:00Z" },
  };
  const feed = { episodes: [{ episode }], total: 1 };
  assert.throws(() => cadence(feed, "KBACH"), /branding/);
  episode.programName = "KBACH's Up All Night";
  assert.equal(cadence(feed, "KBACH").length, 1);
});
test("Sunday-only schedules keep two complete weeks at every weekday boundary", () => {
  const rules = [
    ["7", "06:00", "09:00", "Sacred Concert"],
    ["7", "18:00", "19:00", "From the Top"],
  ];
  let before = [];
  for (let n = 1; n <= 14; n++) {
    const fresh = weekly(
      rules,
      "2027-01-" + String(n).padStart(2, "0"),
      "America/Anchorage",
    );
    assert.equal(fresh.length, 4);
    before = validate(fresh, before, 0);
  }
});
test("Maintenance distinguishes manual reviews, transient failures and expiring data", () => {
  const t = Date.parse("2027-02-03T12:00:00Z");
  const station = {
    id: "a",
    code: "A",
    adapter: "cadence",
    verified: new Date(t - hour).toISOString(),
    error: "Refresh failed",
  };
  const data = {
    stations: [station],
    programs: [{ station: "a" }],
    events: [[t, t + 48 * hour, 0]],
    latest: t - hour,
  };
  const run = (failures) => maintenance(data, { a: { failures } }, t);
  assert.equal(run(1).retained.length, 1);
  assert.deepEqual(run(1).attention, []);
  assert.ok(
    run(3).attention[0].reasons.includes("repeated collection failures"),
  );
  data.events[0][1] = t + hour;
  assert.ok(
    run(1).attention[0].reasons.includes("retained schedule ending soon"),
  );
  delete station.error;
  station.adapter = "review";
  station.verified = "2027-01-02";
  assert.deepEqual(run(0).attention[0].reasons, ["review due"]);
  assert.equal(run(0).manual[0].checked, station.verified);
  assert.equal(run(0).lastAutomaticCheck, null);
  data.events = [];
  assert.ok(run(0).attention[0].reasons.includes("no upcoming listings"));
});
test("CoastAlaska maps rowspans from Sunday through Saturday and rejects malformed grids", () => {
  const grid =
    '<table class="ss_schedule"><thead><tr>' +
    "Time Sun Mon Tue Wed Thu Fri Sat"
      .split(" ")
      .map((d) => "<th>" + d + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    Array.from({ length: 48 }, (_, i) => {
      const time =
        (Math.floor(i / 2) % 12 || 12) +
        (i % 2 ? ":30" : ":00") +
        (i < 24 ? " am" : " pm");
      const cells =
        i === 0
          ? '<td rowspan="12">Morning</td>' +
            '<td rowspan="48">Other</td>'.repeat(5) +
            '<td rowspan="12">Morning</td>'
          : i === 12
            ? '<td rowspan="4">Sunday Classical</td><td rowspan="4">Early Classical</td>'
            : i === 16
              ? '<td rowspan="32">Later</td>'.repeat(2)
              : "";
      return "<tr><th>" + time + "</th>" + cells + "</tr>";
    }).join("") +
    "</tbody></table>";
  const rules = coastAlaska(grid);
  assert.deepEqual(
    rules.filter((r) => r[1] === "06:00"),
    [
      ["7", "06:00", "08:00", "Sunday Classical"],
      ["6", "06:00", "08:00", "Early Classical"],
    ],
  );
  assert.throws(
    () => coastAlaska(grid.replace('rowspan="4"', 'rowspan="3"')),
    /Missing/,
  );
  assert.throws(() => coastAlaska(grid.replace("Sun", "Mon")), /Unexpected/);
});
test("Alaska uses daylight time, Puerto Rico and Guam stay fixed across seasons", () => {
  for (const date of ["2027-01-04", "2027-07-05"]) {
    const t = at(date, "11:00", "Pacific/Guam");
    assert.equal(new Date(t).toISOString(), date + "T01:00:00.000Z");
    assert.equal(
      toWall(t, "America/Puerto_Rico"),
      date.slice(0, 8) + (date.includes("-01-") ? "03" : "04") + "T21:00",
    );
    assert.equal(
      toWall(t, "America/Anchorage").slice(-5),
      date.includes("-01-") ? "16:00" : "17:00",
    );
  }
});
test("Production credit follows the station, excluding meeting alternatives and classic rock", () => {
  for (const [id, t] of [
    ["kuac", "Afternoon Concert"],
    ["krbd", "Early Classical"],
    ["klef", "Sacred Concert"],
    ["wipr", "Allegro Driving Time"],
  ])
    assert.equal(program({ id }, t).origin, "Local");
  assert.equal(program({ id: "kprg" }, "Exploring Music").origin, "National");
  assert.equal(
    relevant({ id: "kstk", mixed: true }, "Classic Rock Friday with Nell"),
    false,
  );
  assert.equal(
    relevant(
      { id: "kuac", mixed: true },
      "SymphonyCast or FNSB Borough Assembly Meeting",
    ),
    false,
  );
  assert.equal(
    relevant(
      { id: "kstk", mixed: true },
      "CBW Assembly Meeting or Classical Guitar Alive",
    ),
    false,
  );
});
const d = "2027-03-14",
  now = at(d, "06:00", zone);
test("DST days span 23 and 25 elapsed hours", () => {
  for (const [date, n] of [
    [d, 23],
    ["2027-11-07", 25],
  ]) {
    const [start, end] = bounds(
      { zone, when: "today" },
      at(date, "12:00", zone),
    );
    assert.equal(end - start, n * hour);
  }
});
test("spring gap rejected, fall ambiguity selectable", () => {
  assert.throws(
    () => bounds({ zone, when: "custom", at: d + "T02:15" }, now),
    /skipped/,
  );
  const f = { zone, when: "custom", at: "2027-11-07T01:30" };
  assert.equal(
    bounds({ ...f, fold: "later" }, now)[0] - bounds(f, now)[0],
    hour,
  );
});
test("East, Central, Mountain, Pacific, Arizona, Alaska and Hawaii", () => {
  for (let [tz, t] of Object.entries({
    "America/New_York": "06:00",
    "America/Chicago": "05:00",
    "America/Denver": "04:00",
    "America/Los_Angeles": "03:00",
    "America/Phoenix": "03:00",
    "America/Anchorage": "01:00",
    "Pacific/Honolulu": "00:00",
  })) {
    assert.equal(toWall(now, tz).slice(-5), t);
  }
});
test("overnight weekly rule crosses spring transition", () => {
  const r = weekly(
    [["6", "23:00", "04:00", "overnight"]],
    "2027-03-13",
    zone,
    8,
  );
  assert.equal(r[0][1] - r[0][0], 4 * hour);
  assert.equal(r[1][1] - r[1][0], 5 * hour);
});
test("holiday override splits a regular slot, cancellation leaves gap", () => {
  const regular = weekly(
    [["5", "05:00", "09:00", "regular"]],
    "2027-01-01",
    zone,
    1,
  );
  const r = exceptions(
    regular,
    [
      ["2027-01-01", "06:00", "07:00", "holiday"],
      ["2027-01-01", "08:00", "09:00", null],
    ],
    zone,
  );
  assert.deepEqual(
    validate(r, [], 0).map((x) => x[2]),
    ["regular", "holiday", "regular"],
  );
  assert.equal(r[2][1], at("2027-01-01", "08:00", zone));
});
test("empty, overlapping and truncated schedules fail before replacement", () => {
  const old = [
    [1, 2, "a"],
    [2, 3, "b"],
    [3, 4, "c"],
  ];
  for (let r of [
    [],
    [[1, 2, "c"]],
    [
      [1, 3, "x"],
      [2, 4, "y"],
    ],
  ])
    assert.throws(() => validate(r, old, 0));
  assert.equal(old.length, 3);
});
test("Cadence dates preserve the overnight cutoff and incomplete results fail", () => {
  const x = {
    episode: {
      start: { utc: "2026-12-31T23:00:00Z" },
      end: { utc: "2026-12-31T23:59:59Z" },
      programName: "test",
    },
  };
  assert.equal(
    cadence({ episodes: [x], total: 1 })[0][1],
    Date.parse("2027-01-01T00:00Z"),
  );
  assert.throws(() => cadence({ episodes: [], total: 2 }));
});
test("malformed official feeds fail safely", () => {
  for (let fn of [composer, dayton, mpr])
    assert.throws(() => fn("<html></html>"));
  assert.deepEqual(toledo(""), []);
});
const s = {
  id: "wclv",
  code: "WCLV",
  city: "Cleveland",
  region: "Midwest",
  state: "OH",
  lat: 41.5,
  lng: -81.69,
  url: "https://example.org",
  schedule: "https://example.org/schedule",
};
const p = program(s, "Classical Music with Jacqueline Gerber");
const event = {
  s,
  p,
  a: now,
  b: now + hour,
  search: "classical cleveland gerber wclv",
};
test("station-specific production evidence, independent presentation", () => {
  assert.equal(p.origin, "Local");
  assert.equal(
    program({ ...s, id: "other" }, "Classical Music with Jacqueline Gerber")
      .origin,
    "Unknown",
  );
  assert.equal(
    program(s, "Classical Music with Peter van de Graaff").origin,
    "National",
  );
  assert.equal(program(s, "Great Lakes Concerts").format, "Recorded");
  assert.equal(program(s, "Great Lakes Concerts").origin, "Regional");
  assert.equal(program(s, "The Metropolitan Opera").origin, "International");
  assert.equal(program(s, "With Heart & Voice").tags[0], "Sacred");
});
test("group only known provider, matching times, hosts and episodes", () => {
  const a = { ...event, p: program(s, "Sunday Baroque"), episode: "1" };
  const b = { ...a, s: { ...s, id: "other" } };
  assert.equal(group([a, b], true).length, 1);
  for (let changed of [
    { a: now + minute },
    { b: now + minute },
    { episode: "2" },
    { p: { ...a.p, host: "another" } },
  ])
    assert.equal(group([a, { ...b, ...changed }], true).length, 2);
  assert.equal(group([event, event], true).length, 2);
  assert.equal(group([a, b], false).length, 2);
});
test("location, host, region, search and favorite intersection", () => {
  const f = {
    origin: "Local",
    host: p.host,
    region: "Midwest",
    q: "Gerber cleve",
    favorites: true,
    radius: "200",
  };
  assert.ok(match(event, f, new Set([s.id]), s));
  assert.ok(!match(event, f, new Set(), s));
  assert.ok(!match(event, { ...f, state: "NY" }, new Set([p.key]), s));
  assert.ok(distance(s, { lat: 42.89, lng: -78.87 }) > 150);
});
test("ICS uses absolute times and CRLF", () => {
  assert.match(
    ics(event, now),
    /DTSTART:20270314T100000Z\r\nDTEND:20270314T110000Z/,
  );
});
test("production registry and public data agree", () => {
  const j = JSON.parse(fs.readFileSync("dist/radio.json")),
    registry = JSON.parse(fs.readFileSync("data/stations.json"));
  assert.equal(registry.length, j.stations.length);
  assert.ok(registry.length >= 40);
  for (let s of j.stations) {
    assert.ok(
      s.count && s.schedule.startsWith("https://") && s.verified,
      s.code,
    );
    assert.ok(!s.stream || s.stream.startsWith("https://"));
  }
  for (let [a, b, i] of j.events) {
    assert.ok(b > a && j.programs[i].title);
  }
});

test("KUSC and KDFC share one regional schedule with two service cities", () => {
  const j = JSON.parse(fs.readFileSync("dist/radio.json"));
  const feed = j.stations.find((s) => s.id === "kusc");
  assert.equal(feed.extraCity.code, "KDFC");
  assert.equal(distance(feed, feed.extraCity), 0);
  assert.ok(distance(feed, { lat: 34.06, lng: -118.24 }) < 1);
  assert.ok(!j.stations.some((s) => s.id === "kdfc"));
  const ca = j.programs.filter((p) => p.station === "kusc");
  assert.ok(
    ca.length > 1 &&
      ca.every(
        (p) => p.origin === "Regional" && p.evidence.includes("/shows/"),
      ),
  );
});

test("Production follows the specific show, independently of geography", () => {
  const data = JSON.parse(fs.readFileSync("dist/radio.json"));
  const find = (station, title) =>
    program(
      data.stations.find((s) => s.id === station),
      title,
    );
  assert.equal(find("hpr2", "Classical Pacific")?.origin, "Local");
  assert.equal(find("hpr2", "Classical 24")?.origin, "National");
  assert.equal(find("khfm", "Weeknights with David Sinkus")?.origin, "Local");
  assert.equal(find("khfm", "Sunday Baroque")?.origin, "National");
  assert.ok(
    find("wbaa", "Anytime Classical")?.evidence.includes(
      "classicalmusicindy.org",
    ),
  );
  assert.equal(
    find("kxpr", "Classical Music with Victor Forman")?.origin,
    "Local",
  );
});
