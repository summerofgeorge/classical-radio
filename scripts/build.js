import fs from "node:fs";
import { build } from "esbuild";
import { program, relevant } from "./programs.js";
import { validate } from "./adapters.js";
import { maintenance } from "./maintenance.js";
import { geography } from "../src/geography.js";
const load = (k) => JSON.parse(fs.readFileSync("data/" + k + ".json"));
const stations = load("stations"),
  sources = load("sources"),
  reviewed = load("reviewed"),
  health = load("health");
const programs = [],
  events = [],
  index = new Map(),
  report = [];
let latest = 0;
if (stations.length !== new Set(stations.map((s) => s.id)).size)
  throw Error("Duplicate ID");
for (const s of stations) {
  // Only point listeners to a replacement grid after its contents were reviewed.
  const pdf = reviewed[s.id]?.pdf;
  if (pdf) {
    const field = s.id === "wpr" ? "schedule" : "grid";
    if (new URL(pdf.url).origin !== new URL(s[field]).origin)
      throw Error("Unrecognized schedule PDF origin for " + s.code);
    s[field] = pdf.url;
  }
  if (s.territory && geography.has(s.state))
    throw Error("Invalid territory " + s.code);
  Object.assign(
    s,
    s.territory ? { region: null, division: null } : geography.get(s.state),
  );
  for (let url of [
    s.url,
    s.player,
    s.schedule,
    s.stream,
    s.streamSource,
    s.staff,
    s.grid,
    ...Object.values(s.shows || {}),
  ].filter(Boolean))
    if (new URL(url).protocol !== "https:") throw Error("Bad URL");
  if (
    !s.schedule ||
    !s.name ||
    !s.zone ||
    !s.city ||
    (!s.territory && (!s.region || !s.division)) ||
    !s.country ||
    !s.lat ||
    !s.lng
  )
    throw Error("Missing metadata for " + s.code);
  const { rows = [], verified, error } = sources[s.id] || {};
  if (rows.length) validate(rows, [], 0);
  let gaps = 0,
    unknown = 0,
    count = 0;
  const distinct = new Set();
  for (let i = 0; i < rows.length; i++) {
    const [a, b, t, kind] = rows[i];
    if (i && a - rows[i - 1][1] > 120000) gaps++;
    if (!relevant(s, t)) continue;
    let key = s.id + "|" + t;
    if (!index.has(key)) {
      index.set(key, programs.length);
      programs.push({ ...program(s, t), station: s.id });
    }
    const id = index.get(key);
    distinct.add(id);
    if (programs[id].origin === "Unknown") unknown++;
    count++;
    events.push([a, b, id, kind]);
  }
  Object.assign(s, {
    verified,
    error: error ? "Refresh failed" : undefined,
    health: health[s.id],
    gaps,
    unknown,
    count,
  });
  latest = Math.max(latest, Date.parse(verified) || 0);
  report.push(
    [
      s.code,
      count,
      distinct.size,
      unknown,
      gaps,
      verified || "unverified",
      error ||
        (s.health?.reviewLinkProblem
          ? "Review link · " + s.health.reviewLinkProblem
          : s.adapter === "review"
            ? "Manual"
            : "OK"),
      s.health?.audio ? "audio header" : s.health?.issue || "unchecked",
    ].join(" | "),
  );
}
if (!events.length) throw Error("Empty dataset");
if (fs.existsSync("dist/radio.json")) {
  const before = JSON.parse(fs.readFileSync("dist/radio.json"));
  for (const [k, list] of Object.entries({ stations, events, programs }))
    if (
      list.length < before[k].length * 0.8 ||
      list.length > before[k].length * 1.3
    )
      console.warn(
        "::warning::Unexpected " +
          k +
          " count change from " +
          before[k].length +
          " to " +
          list.length,
      );
}
const data = { latest, stations, programs, events };
fs.writeFileSync("dist/radio.json", JSON.stringify(data));
const checks = maintenance(data, sources);
fs.writeFileSync(
  "dist/maintenance.json",
  JSON.stringify(checks, null, 2) + "\n",
);
console.log("Schedule health", JSON.stringify(checks));
if (checks.coverage.missingStates.length)
  console.warn(
    "::warning::States without classical listings in the next seven days — " +
      checks.coverage.missingStates.join(", "),
  );
if (checks.coverage.missingMarkets.length)
  console.warn(
    "::warning::No upcoming classical listings for " +
      checks.coverage.missingMarkets.join(", "),
  );
if (checks.attention.length)
  console.warn(
    "::warning::Check station schedules for " +
      checks.attention.map((s) => s.code).join(", "),
  );
const reportText = [
  "Service | Listings | Titles | Unknown origin | Source gaps >2 min | Verified | Schedule | Stream",
  "---|---:|---:|---:|---:|---|---|---",
  ...report,
].join("\n");
console.log(reportText);
if (process.env.GITHUB_STEP_SUMMARY)
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, reportText + "\n");
await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  minify: true,
  format: "esm",
  outfile: "dist/app.js",
  define: { GA_ID: JSON.stringify(process.env.GA_MEASUREMENT_ID || "") },
});
const root = "https://classicalradio.stringfestanalytics.com/";
const pages = {
  "index.html": "Classical Radio Watch · What’s on now",
  "methodology.html": "Coverage & methodology",
  "about.html": "About Classical Radio Watch",
  "support.html": "Support the guide",
  "stations.html": "Station directory",
  "map.html": "Station map",
  "grid.html": "Program guide",
  "my-radio.html": "My Radio",
};
for (const [path, title] of Object.entries(pages))
  fs.writeFileSync(
    "dist/" + path,
    fs
      .readFileSync("src/index.html", "utf8")
      .replace(
        /(name="description"\s+content="|property="og:description"\s+content=")([^"]*)"/g,
        (tag, prefix) =>
          path === "support.html"
            ? prefix +
              'Meet George Mount, share the free radio guide and introduce a colleague to Excel training from Stringfest Analytics."'
            : tag,
      )
      .replaceAll(
        "@TITLE@",
        title + (path === "index.html" ? "" : " · Classical Radio Watch"),
      )
      .replaceAll("@URL@", root + (path === "index.html" ? "" : path)),
  );
fs.writeFileSync(
  "dist/sitemap.xml",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    Object.keys(pages)
      .filter((x) => x !== "my-radio.html")
      .map(
        (x) =>
          "<url><loc>" + root + (x === "index.html" ? "" : x) + "</loc></url>",
      )
      .join("") +
    "</urlset>",
);
console.log(
  stations.length,
  "stations",
  programs.length,
  "station titles",
  events.length,
  "listings",
);
