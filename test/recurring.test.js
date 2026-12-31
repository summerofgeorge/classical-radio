import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { wcpe, khfm, californiaShow } from "../scripts/recurring.js";
import {
  changedHours,
  gridLink,
  inspect,
  monitor,
} from "../scripts/monitor.js";
import { maintenance } from "../scripts/maintenance.js";
import { weekly, validate, exceptions } from "../scripts/adapters.js";
import { program } from "../scripts/programs.js";

const read = (name) => JSON.parse(fs.readFileSync("data/" + name + ".json"));
const stations = read("stations"),
  review = read("reviewed");
const station = (id) => stations.find((s) => s.id === id);
const wrap = (tag, lines) =>
  lines
    .map((line) => "<" + tag + ">" + line + "</" + tag.split(" ")[0] + ">")
    .join("");

test("only review adapters use reviewed rules, with a distinct source per service", () => {
  assert.deepEqual(
    stations
      .filter((s) => s.adapter === "review")
      .map((s) => s.id)
      .sort(),
    Object.keys(review).sort(),
  );
  for (const id of ["khfm", "wcpe", "kusc"])
    assert.notEqual(station(id).adapter, "review");
});
test("each reviewed service has a daily check or a dedicated day in the weekly rotation", async () => {
  const sources = {};
  for (const s of stations.filter((s) => s.adapter === "review")) {
    sources[s.id] = {
      monitor: await monitor(s, review[s.id], undefined, 0, async () => {
        throw Error("offline test");
      }),
    };
  }
  const report = maintenance(
    { stations, events: [], programs: [] },
    sources,
    0,
  );
  const assigned = report.manual.filter((r) => r.reviewDay);
  assert.equal(new Set(assigned.map((r) => r.reviewDay)).size, 7);
  assert.ok(
    report.manual.every((r) => Boolean(r.reviewDay) !== Boolean(r.monitor)),
  );
  assert.equal(report.automated + report.manual.length, stations.length);
});

test("WCPE handles noon, midnight and a shared meridiem, excluding open-ended slots", () => {
  const page = wrap("li", [
    "Great Sacred Music: Sundays, 8:00 a.m.–noon",
    "Evening: Sundays, 9:00 p.m.–midnight",
    "Symphony: Mondays, 7:15–8:00 p.m.",
    "Strings: Thursdays, 7:00–10:00 p.m.",
    "Voices: Tuesdays, 1:00-3:00 p.m.",
    "Hour: Fridays, 2:00–3:00 p.m.",
    "Encore: Saturdays from 1pm",
  ]);
  const rules = wcpe(page);
  assert.equal(rules.length, 6);
  assert.deepEqual(
    rules.slice(0, 3).map((r) => r.slice(0, 3)),
    [
      ["7", "08:00", "12:00"],
      ["7", "21:00", "00:00"],
      ["1", "19:15", "20:00"],
    ],
  );
  assert.throws(() => wcpe(page.replace("7:15", "17:15")));
  assert.throws(() => wcpe("Access denied"), /incomplete/);
  assert.throws(
    () =>
      validate(
        weekly(
          wcpe(page.replace("9:00 p.m.", "9:00 a.m.")),
          "2027-01-01",
          "America/New_York",
        ),
        [],
        0,
      ),
    /Conflicting/,
  );
});
test("KHFM keeps host changes and omits uncertain opera times and monthly preemptions", () => {
  const page = wrap('div class="vc_row"', [
    "Monday-Friday",
    "6am-9am MORNINGS WITH ANN HOST: Ann Smith",
    "9am-11am PERFORMANCE TODAY",
    "11am-3pm MID-DAYS WITH AMY HOST: Amy O’Brien",
    "3pm-7pm ALEXIS IN THE AFTERNOONS HOST: Alexis Corbin",
    "7pm-Midnight WEEKNIGHTS WITH DAVID HOST: David Sinkus",
    "1st Fri 6pm Feature (Monthly)",
    "3rd Wed 6pm Feature (Monthly)",
    "3rd Thu 6pm Feature (Monthly)",
    "Saturday",
    "7am-11am SATURDAY MORNINGS HOST: Brent Stevens",
    "11am-1pm (approx.) Opera",
    "7pm-9pm WFMT ORCHESTRA SERIES",
    "Sunday",
    "7am-10am THE SACRED HOURS HOST: Kathlene Ritch",
    "10am-1pm SUNDAY BAROQUE HOST: Suzanne Bona",
    "1pm-7pm SUNDAY AFTERNOON WITH BRENT HOST: Brent Stevens",
    "7pm-8pm FROM THE TOP",
    "8pm-10pm CHICAGO SYMPHONY ORCHESTRA HOST: Lisa Simeone",
  ]);
  const rules = khfm(page);
  assert.equal(rules[0][3], "Mornings with Ann Smith");
  assert.equal(rules[3][0], "12");
  assert.equal(rules.length, 12);
  assert.throws(() => khfm(page.replace("(Monthly)", "")), /exceptions/);
  assert.throws(
    () => khfm(page.replace("PERFORMANCE TODAY", "SOMETHING ELSE")),
    /review/,
  );
});
const ca = (name, slots) =>
  californiaShow(
    "<h1>" +
      name +
      "</h1><div>" +
      slots
        .map(
          ([day, t]) =>
            "<div><span>" + day + "</span><span>" + t + "</span></div>",
        )
        .join("") +
      "</div>",
    name,
  );
test("California limits day overrides to the matching start and quarantines variable Saturdays", () => {
  const slots = ca("Evening", [
    ["Monday - Friday", "5:00 PM - 8:00 PM"],
    ["Wednesday", "5:00 PM - 7:00 PM"],
  ]);
  assert.deepEqual(
    slots.map((x) => x[2]),
    ["20:00", "20:00", "19:00", "20:00", "20:00"],
  );
  const nights = ca("Night", [
    ["Sunday, Saturday", "12:00 AM - 7:00 AM"],
    ["Sunday", "10:00 PM - 12:00 AM"],
  ]);
  assert.equal(nights.length, 3);
  const options = [
    ["Saturday", "1:00 PM - 6:00 PM"],
    ["Saturday", "1:15 PM - 6:00 PM"],
    ["Sunday", "11:00 AM - 7:00 PM"],
  ];
  assert.deepEqual(ca("Classical Music with Solomon Reynolds", options), [
    ["7", "11:00", "19:00", "Classical Music with Solomon Reynolds"],
  ]);
  assert.throws(() => ca("Other", options), /Conflicting/);
  assert.throws(
    () => californiaShow("<h1>New host</h1>", "Old host"),
    /changed/,
  );
});
test("text monitors isolate the announced hours from changing playlists and headlines", () => {
  const hours = {
    kbyu: [["12345", "21:00", "22:00", "Exploring Music"]],
    klef: [
      ["7", "06:00", "09:00", "Sacred Concert"],
      ["7", "18:00", "19:00", "From the Top"],
    ],
    wqed: [
      ["12345", "06:00", "10:00", "WQED-FM Morning Show with Jim Cunningham"],
    ],
  };
  const check = (id, text) => changedHours(id, text, hours[id]);
  const ut =
    "<h2>Exploring Music</h2><p>Weekdays at 9pm</p><p>Bill presents the show.</p>";
  assert.deepEqual(check("kbyu", ut), []);
  assert.deepEqual(check("kbyu", ut.replace("9pm", "9am")), [
    "Exploring Music",
  ]);
  const ak =
    "Sacred Concert Sunday Mornings: 6am-9am Alaska time. From the Top, Sundays at 6pm";
  assert.deepEqual(check("klef", ak), []);
  assert.deepEqual(check("klef", ak.replace("9am", "10am")), [
    "Sacred Concert",
  ]);
  const pa =
    "Jim Cunningham hosts the WQED-FM Morning Show weekday mornings from 6 to 10 a.m.";
  assert.deepEqual(check("wqed", pa), []);
  assert.equal(check("wqed", pa.replace("Jim", "John")).length, 1);
  assert.throws(() =>
    check("wqed", "Please wait while your request is being verified."),
  );
});
test("both PDF monitors discover new editions, including a replaced file at the same URL", async () => {
  for (const id of ["wpr", "kxpr"]) {
    let href = review[id].pdf.url,
      content = "%PDF-original";
    const fetcher = async (url) =>
      new Response(
        url === href ? content : '<a href="' + href + '">Schedule</a>',
      );
    const original = await inspect(station(id), {}, fetcher);
    const approved = { pdf: original };
    assert.equal(
      (await inspect(station(id), approved, fetcher)).status,
      "matched",
    );
    content = "%PDF-replacement";
    assert.equal(
      (await inspect(station(id), approved, fetcher)).status,
      "changed",
    );
    href = href.replace(".pdf", "-new.pdf");
    content = "%PDF-original";
    assert.equal(
      (await inspect(station(id), approved, fetcher)).status,
      "changed",
    );
    content = "verification page";
    await assert.rejects(
      inspect(station(id), approved, fetcher),
      /PDF unavailable/,
    );
    assert.throws(
      () => gridLink(id, '<a href="https://example.org/schedule.pdf">'),
      /missing/,
    );
  }
});
test("an outage cannot clear pending changes or advance a manual verification", async () => {
  const s = station("kbyu"),
    r = review.kbyu,
    now = Date.parse(r.checked) + 86400000;
  let attempts = 0;
  const fail = async () => {
    attempts++;
    throw Error("HTTP 403");
  };
  let previous = { status: "changed" };
  for (let i = 0; i < 3; i++)
    previous = await monitor(s, r, previous, now + i * 86400000, fail);
  assert.equal(previous.status, "changed");
  await monitor(s, r, previous, now + 2 * 86400000 + 1000, fail);
  assert.equal(attempts, 3);
  const report = maintenance(
    {
      stations: [{ ...s, verified: r.checked }],
      events: [[now, now + 604800000, 0]],
      programs: [{ station: s.id }],
    },
    { [s.id]: { monitor: previous } },
    now + 2 * 86400000,
  );
  assert.equal(report.manual[0].checked, r.checked);
  assert.equal(report.attention[0].reasons.length, 2);
});
test("Atlanta's holiday override splits the correct service and Detroit distinguishes local and network shows", () => {
  const s = station("wabe");
  const rows = validate(
    exceptions(
      weekly(review.wabe.rules, "2026-12-31", s.zone),
      [["2027-01-01", "11:00", "13:00", "New Year's Day from Vienna"]],
      s.zone,
    ),
    [],
    0,
  );
  assert.equal(
    rows.filter((r) => r[3] === "Special" && r[2].includes("Vienna")).length,
    1,
  );
  assert.ok(rows.every((row, i) => !i || rows[i - 1][1] === row[0]));
  assert.equal(
    program(s, "Atlanta Symphony Orchestra with Lois Reitzes").origin,
    "Local",
  );
  assert.equal(
    program(station("wrcj"), "Midday Music with Haley Taylor").origin,
    "Local",
  );
  assert.equal(
    program(station("wrcj"), "Exploring Music with Bill McGlaughlin").origin,
    "National",
  );
});
