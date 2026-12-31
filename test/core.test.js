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
  dayton,
  toledo,
  mpr,
} from "../scripts/adapters.js";
import { program } from "../scripts/programs.js";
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
  region: "Great Lakes",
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
    region: "Great Lakes",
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
    program(data.stations.find((s) => s.id === station), title);
  assert.equal(find("hpr2", "Classical Pacific")?.origin, "Local");
  assert.equal(find("hpr2", "Classical 24")?.origin, "National");
  assert.equal(find("khfm", "Weeknights with David Sinkus")?.origin, "Local");
  assert.equal(find("khfm", "Sunday Baroque")?.origin, "National");
  assert.ok(
    find("wbaa", "Anytime Classical")?.evidence.includes(
      "classicalmusicindy.org",
    ),
  );
  assert.equal(find("kxpr", "Classical Music with Victor Forman")?.origin, "Local");
});
