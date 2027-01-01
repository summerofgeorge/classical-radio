import { regions, parentRegion, normalizeLocation } from "./geography.js";
import {
  bounds,
  match,
  group,
  ics,
  toWall,
  distance,
  minute,
  hour,
  day,
} from "./core.js";
import { configured, consent, track } from "./analytics.js";
import { addPoliticalBasemap } from "../dist/political-map.js";
import { article } from "./pages.js";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  main = $("main"),
  dialog = $("dialog"),
  audio = $("audio");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const unique = (a) =>
  [...new Set(a.filter(Boolean))].sort((a, b) => a.localeCompare(b));
function read(k, v) {
  try {
    return JSON.parse(localStorage.getItem("radio-" + k)) ?? v;
  } catch {
    return v;
  }
}
function save(k, v) {
  try {
    localStorage.setItem("radio-" + k, JSON.stringify(v));
  } catch {
    notify("Browser storage is unavailable. Changes last for this visit.");
  }
}
let expanded = false;
let timer;
function notify(t) {
  const toast = $("#toast");
  toast.hidden = false;
  toast.textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.hidden = true), 3600);
}
const periods = {
  now: "On now",
  soon: "Starting soon",
  hour: "Next hour",
  three: "Next 3 hours",
  today: "Today",
  tomorrow: "Tomorrow",
  week: "This week",
  custom: "Pick a time",
};
const labels = {
  q: "Search",
  region: "Census region",
  division: "Census division",
  station: "Station",
  origin: "Production",
  genre: "Program type",
  format: "Presentation",
  host: "Host",
  network: "Provider",
  country: "Country",
  state: "State or territory",
  near: "Near",
  radius: "Distance",
  favorites: "Favorites",
  zone: "Time zone",
};
const originLabels = {
  Local: "Station-produced",
  Regional: "Regional",
  National: "National",
  International: "International",
  Mixed: "Mixed",
  Unknown: "Unverified",
};
const zones = {
  "America/New_York": "Eastern",
  "America/Chicago": "Central",
  "America/Denver": "Mountain",
  "America/Phoenix": "Arizona",
  "America/Los_Angeles": "Pacific",
  "America/Anchorage": "Alaska",
  "Pacific/Honolulu": "Hawaii",
  "Pacific/Guam": "Guam",
  "America/Puerto_Rico": "Puerto Rico",
};
const destinations = {
  us: {
    bounds: [
      [24, -125],
      [50, -66],
    ],
  },
  alaska: {
    name: "Alaska",
    state: "AK",
    bounds: [
      [54.5, -157],
      [66.5, -130],
    ],
  },
  hawaii: {
    name: "Hawaiʻi",
    state: "HI",
    bounds: [
      [18.8, -160.3],
      [22.3, -154.7],
    ],
  },
  guam: {
    name: "Guam",
    state: "GU",
    bounds: [
      [13.18, 144.52],
      [13.7, 145.1],
    ],
    zoom: 9,
  },
  puertoRico: {
    name: "Puerto Rico",
    state: "PR",
    bounds: [
      [17.88, -67.4],
      [18.56, -65.2],
    ],
    zoom: 9,
  },
};
const destinationFor = (state) =>
  state &&
  Object.keys(destinations).find((k) => destinations[k].state === state);
const areas = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  DC: "District of Columbia",
  FL: "Florida",
  GA: "Georgia",
  GU: "Guam",
  HI: "Hawaiʻi",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  PR: "Puerto Rico",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
};
const areaSearch = (s) =>
  [
    areas[s.state],
    s.division,
    ...(s.aliases || []),
    s.id === "ksjn" ? "Minneapolis Twin Cities" : "",
    s.city === "New York City" ? "NYC Manhattan" : "",
    ["IL", "IN", "MI", "MN", "NY", "OH", "PA", "WI"].includes(s.state)
      ? "Great Lakes"
      : "",
    s.state === "HI" ? "Hawaii" : "",
    s.territory ? "US territories" : "",
    s.id === "kprg" ? "Northern Mariana Islands CNMI" : "",
  ].join(" ");
const defaultZone =
  Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
let zoneChoice = read("selectedZone", "");
function applyInstant(ms) {
  f.at = toWall(ms, f.zone);
  f.fold = "";
  if (bounds(f, now)[0] !== Math.floor(ms / minute) * minute) f.fold = "later";
}
const defaults = {
  when: "now",
  zone: defaultZone,
  radius: "200",
  group: "yes",
};
const routes = {
  list: "./",
  grid: "./grid.html",
  map: "./map.html",
  directory: "./stations.html",
  mine: "./my-radio.html",
  method: "./methodology.html",
  about: "./about.html",
  support: "./support.html",
};
let now = Date.now(),
  stations,
  programs,
  rows,
  lookup,
  latest,
  f,
  view,
  map,
  position,
  more = false,
  offset = 0,
  limit = 36,
  gridStart,
  active,
  locating = false,
  dirQuery = "",
  rememberScroll = 0;
const favs = new Set(read("saved", []));
const fmtCache = new Map();
function fmt(t, type = "time", zone = f.zone) {
  const key = type + zone;
  if (!fmtCache.has(key))
    fmtCache.set(
      key,
      new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        ...{
          time: { hour: "numeric", minute: "2-digit" },
          hour24: { hour: "2-digit", hourCycle: "h23" },
          short: { weekday: "short", month: "short", day: "numeric" },
          long: { weekday: "long", month: "long", day: "numeric" },
          clock: { hour: "numeric", minute: "2-digit", timeZoneName: "short" },
          zone: { timeZoneName: "short", hour: "numeric" },
        }[type],
      }),
    );
  return fmtCache.get(key).format(t);
}
const dayLabel = (t) => fmt(t, "short"),
  time = (t) => fmt(t),
  on = (e) => e.a <= now && now < e.b,
  stationRows = (s) => rows.filter((e) => e.s === s);
const status = (s) =>
  !s.verified
    ? "Unavailable"
    : now - Date.parse(s.verified) > (s.adapter === "review" ? 45 : 3) * day
      ? "Stale"
      : s.error
        ? "Retained"
        : s.partial
          ? "Partial"
          : "Checked";
const current = (s) => rows.find((e) => e.s === s && on(e));
const cities = (s) => (s.extraCity ? [s, s.extraCity] : [s]);
const stationName = (s) =>
  cities(s)
    .map((c) => c.code + " · " + c.city)
    .join(" / ") +
  ", " +
  s.state;
const cityLookup = (id) =>
  lookup[id] || stations.find((s) => s.extraCity?.id === id)?.extraCity;
const locationLabel = (s) =>
  cities(s)
    .map((c) => c.city)
    .join(" & ") +
  ", " +
  s.state;
const pathFor = (route) => new URL(routes[route], location.href).pathname;
function stateFromURL() {
  view =
    Object.keys(routes).find((k) => location.pathname === pathFor(k)) || "list";
  const query = new URLSearchParams(location.search);
  let init =
    query.has("view") ||
    [...query.keys()].some((x) => x in labels || x === "when")
      ? {}
      : read("preferences", {});
  zoneChoice = query.get("zone") || read("selectedZone", "");
  f = { ...defaults, ...init, zone: zoneChoice || defaultZone };
  if (f.when === "custom" && !f.at) f.when = "now";
  for (let [key, value] of query)
    if (
      [...Object.keys(labels), "when", "at", "group", "fold"].includes(key) &&
      value.length < 180
    )
      f[key] = value;
  normalizeLocation(f);
  if (!Object.hasOwn(periods, f.when)) f.when = "now";

  if (f.near === "device" && !position) delete f.near;
  try {
    fmt(now, "time", f.zone);
  } catch {
    zoneChoice = "";
    f.zone = defaultZone;
  }
  if (f.when === "custom" && /^\d{11,14}$/.test(query.get("instant") || ""))
    applyInstant(Number(query.get("instant")));
  if (f.when === "custom" && !f.at) f.when = "now";
  expanded = f.when === "custom";
  if (!["50", "100", "200", "500", "1000"].includes(f.radius)) f.radius = "200";
}
function persist() {
  let prefs = { ...f };
  for (let k of ["when", "at", "fold", "q", "favorites", "zone"])
    delete prefs[k];
  if (prefs.near === "device") delete prefs.near;
  save("preferences", prefs);
}
function encodeInstant(u) {
  try {
    u.searchParams.set("instant", String(bounds(f, now)[0]));
    for (const k of ["at", "fold", "zone"]) u.searchParams.delete(k);
  } catch {
    /* Invalid clock changes are explained in results. */
  }
}
function address(dest = view) {
  let u = new URL(routes[dest], location.href);
  if (["list", "grid", "map", "mine"].includes(dest)) {
    u.searchParams.set("when", f.when);
    for (let [k, v] of Object.entries(f))
      if (
        v &&
        v !== "device" &&
        k !== "when" &&
        (k !== "zone" || !!zoneChoice) &&
        (k !== "radius" || f.near) &&
        ((k !== "at" && k !== "fold") || f.when === "custom")
      )
        u.searchParams.set(k, v);
    if (f.when === "custom" && f.at && !zoneChoice) encodeInstant(u);
  }
  return u;
}
const updateURL = () => {
  if (["list", "grid", "map", "mine"].includes(view))
    history.replaceState({}, "", address());
};
function navigate(dest, reset = false) {
  if (reset) {
    f = { ...defaults, zone: f.zone };
    persist();
  }
  history.pushState({}, "", address(dest));
  view = dest;
  gridStart = null;
  offset = 0;
  limit = 36;
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}
const ext = (url, label, attrs = "") =>
  `<a href="${esc(url)}" rel="noopener noreferrer" target="_blank" ${attrs}>${esc(label)} <span aria-hidden="true">↗</span></a>`;
const button = (action, title, cls = "", attr = "") =>
  `<button type="button" data-do="${esc(action)}" class="${cls}" ${attr}>${title}</button>`;
const icons = {
  heart:
    '<path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.2 8.8-8.2a5.5 5.5 0 0 0 0-7.8Z"/>',
  play: '<path d="M6 4L20 12 6 20Z" fill="currentColor"/>',
  pause: '<path d="M8 4v16M16 4v16" stroke-width="5"/>',
  map: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
  grid: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 10v5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
  filter:
    '<path d="M3 7h5M12 7h9M3 17h10M17 17h4"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  share: '<path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
};
const icon = (k) =>
  `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;
const favorite = (id, name, text = "") =>
  button(
    "fav",
    icon("heart") + text,
    "heart",
    `data-id="${esc(id)}" aria-pressed="${favs.has(id)}" aria-label="${esc(text.trim() || "Favorite")} ${esc(name)}" title="Save ${esc(name)}"`,
  );
const station = (s) =>
  button("station", esc(s.code), "stationLink", `data-id="${s.id}"`);
const playing = (s) => active === s && !audio.paused;
const listen = (s) =>
  s.stream
    ? button(
        "listen",
        icon(playing(s) ? "pause" : "play") + (playing(s) ? "Pause" : "Listen"),
        "listen",
        `data-id="${s.id}" aria-label="${playing(s) ? "Pause" : "Listen live to"} ${s.code}" title="Live station stream"`,
      )
    : ext(
        s.player || s.url,
        s.id === "wvud" ? "Listen on TuneIn" : "Station player",
        `data-site="${s.id}" class="listen web"`,
      );
const tag = (p) =>
  p.origin === "Unknown"
    ? ""
    : `<span class="tag ${p.origin}">${p.confidence.startsWith("Likely") ? "Likely " : ""}${originLabels[p.origin]}</span>`;
function select(key, values, placeholder, chosen = f[key]) {
  const choices = Array.isArray(values)
    ? values.map((x) => [x, x])
    : Object.entries(values);
  return `<label>${labels[key] || esc(key)}<select data-key="${key}" aria-label="${labels[key] || esc(key)}">${placeholder ? `<option value="">${placeholder}</option>` : ""}${choices.map(([k, v]) => `<option value="${esc(k)}" ${k === chosen ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
}
const stationOptions = (city) =>
  Object.fromEntries(
    (city ? stations.flatMap(cities) : stations.slice())
      .sort((a, b) =>
        (city ? a.city : a.code).localeCompare(city ? b.city : b.code),
      )
      .map((s) => [s.id, city ? s.city + ", " + s.state : stationName(s)]),
  );
const timezone = () =>
  select(
    "zone",
    {
      "":
        "Automatic · " +
        (zones[defaultZone] ||
          defaultZone.split("/").pop().replaceAll("_", " ")),
      ...zones,
      ...Object.fromEntries(
        unique([
          ...stations.map((s) => s.zone),
          ...Intl.supportedValuesOf("timeZone"),
          f.zone,
        ])
          .filter((x) => !zones[x])
          .map((x) => [x, x.replaceAll("_", " ")]),
      ),
    },
    "",
    zoneChoice,
  );
function heading(h) {
  return `<section class="intro"><div><p class="eyebrow" id="date">${fmt(now, "long")}</p><h1>${h}</h1></div><div class="clock"><strong id="clock">${fmt(now, "clock")}</strong>${timezone()}</div></section>`;
}
function geographyControls() {
  const divisions = f.region
    ? Object.keys(regions[f.region])
    : [...parentRegion.keys()];
  const choices = stations.filter(
    (s) =>
      (!f.region || s.region === f.region) &&
      (!f.division || s.division === f.division),
  );
  const states = Object.fromEntries(
    unique(choices.map((s) => s.state))
      .map((code) => [code, areas[code] || code])
      .sort((a, b) => a[1].localeCompare(b[1])),
  );
  return `<div class="geoBar" role="group" aria-label="Browse by location">
  ${select("region", Object.keys(regions), "All regions")}
  ${select("division", divisions, "All divisions")}
  ${select("state", states, f.region ? "All states" : "All states & territories")}
  </div>`;
}
function controls() {
  return `<section aria-label="Find programs" class="controls ${expanded ? "expanded" : ""}"><div class="compact">${button("backnow", "On now", "secondary", `aria-pressed="${f.when === "now"}"`)}${button("expand", icon("filter") + (expanded ? "Hide options" : (f.when === "now" ? "Time & filters" : periods[f.when]) + " ▾"), "secondary", `aria-expanded="${expanded}"`)}</div><div class="periods">${Object.entries(
    periods,
  )
    .map(([k, v]) =>
      button("period", v, "", `data-id="${k}" aria-pressed="${f.when === k}"`),
    )
    .join("")}</div>
 ${f.when === "custom" ? `<div class="line custom"><label>Local date and time<input id="custom" type="datetime-local" value="${esc(f.at)}"></label>${button("backnow", "Back to now", "link")}<label class="check"><input type="checkbox" id="late" ${f.fold === "later" ? "checked" : ""}>Use second occurrence if clocks repeat</label></div>` : ""}
 <div class="fields"><label class="search">Find a program<span>${icon("search")}<input type="search" id="q" placeholder="Station, host, program or city" value="${esc(f.q)}"></span></label>${select("genre", ["General", "Orchestras", "Concerts", "Opera", "Chamber", "Early & Baroque", "Sacred", "Contemporary", "Interviews & commentary"], "All programs")}
 ${button("more", icon("filter") + (more ? "Fewer filters" : "More filters"), "secondary", `aria-expanded="${more}" aria-controls="extra"`)}</div>
 <div class="extra" id="extra" ${more ? "" : "hidden"}>
 ${select("station", stationOptions(false), "All stations")}${select("origin", originLabels, "All origins")}${select("host", unique(programs.map((p) => p.host)), "All hosts")}${select("network", unique(programs.map((p) => p.provider)), "All providers")}
 ${select("format", ["Live host", "Recorded", "Continuous", "Unspecified"], "All formats")}${select("country", { US: "United States" }, "All countries")}
 ${select("near", { ...stationOptions(true), ...(position ? { device: "My location" } : {}) }, "Any city")}${select("radius", Object.fromEntries([50, 100, 200, 500, 1000].map((n) => [n, n + " miles"])))}
 ${button("locate", icon("map") + "Use my location", "link")}<p class="muted">Choose a city or share your location for this tab. Distance is measured to station cities.</p></div>
 <div class="actions"><label class="check"><input id="local" type="checkbox" ${f.origin === "Local" ? "checked" : ""}>Produced by the station</label><label class="check"><input type="checkbox" id="favonly" ${f.favorites || view === "mine" ? "checked" : ""} ${view === "mine" ? "disabled" : ""}>Favorites only</label>
 ${view === "list" || view === "mine" ? `<label class="check"><input type="checkbox" id="group" ${f.group === "yes" ? "checked" : ""}>Group shared shows</label>` : ""}${button("reset", "Reset", "link")}${button("share", icon("share") + "Share view", "link share")}</div>
 <div id="chips"></div></section>`;
}
function chips() {
  $("#chips").innerHTML = Object.entries(labels)
    .filter(
      ([key]) =>
        f[key] &&
        key !== "zone" &&
        key !== "radius" &&
        key !== "favorites" &&
        !(key === "origin" && f.origin === "Local"),
    )
    .map(([key, label]) =>
      button(
        "remove",
        label +
          " · " +
          esc(
            key === "near"
              ? (cityLookup(f.near)?.city || "My location") +
                  " + " +
                  f.radius +
                  " mi"
              : key === "station"
                ? lookup[f[key]]?.code || f[key]
                : f[key],
          ) +
          " ×",
        "chip",
        `data-id="${key}"`,
      ),
    )
    .join("");
}
function filters() {
  const b = bounds(f, now),
    near = f.near === "device" ? position : cityLookup(f.near);
  const selected = rows.filter((e) =>
    match(e, view === "mine" ? { ...f, favorites: "1" } : f, favs, near),
  );
  let hits = selected.filter(
    (e) => e.a < b[1] && e.b > b[0] && (f.when !== "soon" || e.a > now),
  );
  const rank = {
    Local: 0,
    Regional: 1,
    Mixed: 2,
    National: 3,
    International: 4,
    Unknown: 5,
  };
  const order = (a, b) =>
    rank[a.p.origin] - rank[b.p.origin] ||
    (near ? distance(a.s, near) - distance(b.s, near) : 0) ||
    a.s.city.localeCompare(b.s.city);
  hits.sort((a, c) => (b[1] - b[0] === 1 ? 0 : a.a - c.a) || order(a, c));
  return { hits, selected, b, near };
}
const eventButton = (e, txt = esc(e.p.title), cls = "title") =>
  button("event", txt, cls, `data-id="${e.id}"`);
const hostButton = (p) =>
  p.host
    ? button("host", esc(p.host), "under", `data-id="${esc(p.host)}"`)
    : "";
function progress(e) {
  if (!on(e)) return "";
  const left = Math.ceil((e.b - now) / minute);
  return `<progress max="${e.b - e.a}" value="${now - e.a}" aria-label="Scheduled progress"></progress><small>${left > 59 ? Math.floor(left / 60) + "h " : ""}${left % 60} min left</small>`;
}
function flags(s) {
  return ["Retained", "Stale", "Unavailable"].includes(status(s))
    ? `<span class="warning">${status(s)} schedule</span>`
    : "";
}
function listing(e, alts = [], near) {
  const { p, s } = e;
  const today = dayLabel(e.a) === dayLabel(now);
  const familiar =
    p.host &&
    /^(Classical Music|Mornings|Middays|Afternoons|Evenings|Mid-Days|Classical Weekend)$/i.test(
      p.title,
    );
  return `<article class="listing">
 <div class="times">${!today || !["now", "hour", "three", "soon"].includes(f.when) ? `<small>${dayLabel(e.a)}</small>` : ""}<b>${time(e.a)}</b><span>– ${time(e.b)}${dayLabel(e.a) !== dayLabel(e.b) ? " +1" : ""}</span>${progress(e)}</div>
 <div class="program"><div class="byline">${tag(p)}${p.provider && p.provider !== s.code ? esc(p.provider) : p.tags[0] !== "General" ? esc(p.tags[0]) : ""}${flags(s)}</div>
 <h3>${familiar ? eventButton(e, esc(p.host)) : eventButton(e)}</h3>${familiar ? `<div class="host">${esc(p.title)} · ${button("host", "Host schedule", "under", `data-id="${esc(p.host)}"`)}</div>` : p.host ? `<div class="host">with ${hostButton(p)}</div>` : ""}
 ${alts.length ? `<details><summary>${alts.length + 1} stations · compare sources</summary><p>Matching series and time. Episodes and audio can differ.</p>${[e, ...alts].map((x) => `<div class="alt">${station(x.s)} ${esc(x.s.city)} ${eventButton(x, "Details", "link")} ${listen(x.s)}</div>`).join("")}</details>` : ""}</div>
 <div class="place"><div>${station(s)} <span>${esc(s.frequency)}</span></div><div class="stationName">${esc(s.name)}</div>${esc(locationLabel(s))}${near ? " · " + Math.round(distance(s, near)) + " mi" : ""}</div>
 <div class="tune">${on(e) ? listen(s) : e.a > now ? button("ics", "+ Calendar", "secondary", `data-id="${e.id}"`) : eventButton(e, "Details", "link")}${favorite(s.id, s.code)}</div></article>`;
}
const sections = {
  Local: ["Station-produced", "From the station", "ruby"],
  Regional: ["Regional", "Across the region", "forest"],
  Mixed: ["Shared", "Shared broadcasts", "ocean"],
  National: ["Shared", "Shared broadcasts", "ocean"],
  International: ["Shared", "Shared broadcasts", "ocean"],
  Unknown: ["More shows", "More to explore", "ink"],
};
const parts = [
  ["Overnight", "ink"],
  ["Morning", "ruby"],
  ["Afternoon", "forest"],
  ["Evening", "ocean"],
];
function listHTML(hits, near) {
  const groups = group(hits, f.group === "yes");
  const snapshot = ["now", "custom"].includes(f.when);
  const sectionsByTime = ["today", "week", "tomorrow"].includes(f.when);
  const split = groups.length > 5 && (snapshot || sectionsByTime);
  const headings = new Map(),
    links = new Map();
  const cutoff = sectionsByTime ? bounds(f, now)[0] : 0;
  let preceding;
  if (split)
    groups.forEach(([e], index) => {
      const ts = Math.max(cutoff, e.a);
      let [jump, label, tint] = sections[e.p.origin];
      if (!snapshot) {
        const [part, color] = parts[Math.floor(+fmt(ts, "hour24") / 6)];
        label = dayLabel(ts) + " · " + part;
        jump = f.when === "week" ? dayLabel(ts) : part;
        tint = color;
      }
      if (preceding !== label) {
        headings.set(index, { label, tint });
        if (!links.has(jump)) links.set(jump, index);
        preceding = label;
      }
    });
  if (offset >= groups.length) offset = 0;
  const nav =
    links.size > 1
      ? '<nav id="browseSections" aria-label="Jump to listings" tabindex="-1"><b>Jump to</b>' +
        [...links]
          .map(([name, i]) =>
            button("jumpto", esc(name), "jump", 'data-id="' + i + '"'),
          )
          .join("") +
        "</nav>"
      : "";
  let html = nav;
  if (offset > 0)
    html += button("jumpto", "↑ Start of listings", "link", 'data-id="0"');
  const end = snapshot
    ? groups.length
    : Math.min(groups.length, offset + limit);
  for (let i = offset; i < end; i++) {
    const [e, ...alts] = groups[i],
      h = headings.get(i);
    if (h && (headings.size > 1 || sectionsByTime)) {
      html +=
        '<div class="sectionBanner ' +
        h.tint +
        '" id="band-' +
        i +
        '" tabindex="-1"><h2>' +
        esc(h.label) +
        '</h2><i aria-hidden="true"></i>' +
        (nav
          ? button(
              "backlist",
              "↑",
              "backlist",
              'aria-label="Back to section links"',
            )
          : "") +
        "</div>";
    }
    html += listing(e, alts, near);
  }
  if (end < groups.length)
    html += button(
      "load",
      "Show more programs · " + (groups.length - end) + " left",
      "secondary load",
    );
  return html;
}
function views() {
  return `<div class="switch"><div class="tabs" aria-label="Guide view">${["list", "grid", "map"].map((k, i) => button("view", icon(k) + ["List", "Guide", "Map"][i], "", `data-id="${k}" aria-pressed="${view === k || (k === "list" && view === "mine")}"`)).join("")}</div><div id="count" role="status"></div></div><div id="results"></div>`;
}
const empty = () =>
  `<section class="empty"><h2>${view === "mine" && !favs.size ? "Your listening list is empty." : "No matching programs here."}</h2><p>${view === "mine" && !favs.size ? "Use a heart to save a station. Open a program to save the series or its host." : "Try a broader search or a different time. We show published classical slots only. Some stations have partial schedules."}</p>${button("reset", "Browse all programs", "secondary")}</section>`;
let hideMap = false;
function results() {
  map?.remove();
  map = null;
  $("#frontMap")?.replaceChildren();
  chips();
  const holder = $("#results");
  let result;
  try {
    result = filters();
  } catch (e) {
    $("#count").textContent = "";
    holder.innerHTML = '<p role="alert">' + esc(e.message) + "</p>";
    return;
  }
  const { hits, b, near } = result,
    stationCount = new Set(hits.map((e) => e.s.id)).size;
  const count = group(
    hits,
    f.group === "yes" && ["list", "mine"].includes(view),
  ).length;
  $("#count").textContent =
    count +
    " listing" +
    (count === 1 ? "" : "s") +
    " · " +
    stationCount +
    " station" +
    (stationCount === 1 ? "" : "s");
  let note =
    f.when === "soon"
      ? "Starts in the next 30 minutes."
      : f.when === "week"
        ? "Seven days starting today."
        : f.when === "custom"
          ? "Scheduled at " + fmt(b[0], "clock") + " on " + dayLabel(b[0]) + "."
          : f.when === "now"
            ? "Station-produced shows first."
            : "In order of airtime.";
  if (b[0] < now - 2 * minute && f.when === "custom")
    note +=
      " Past listings are limited to retained schedules, not a broadcast archive.";
  if (!hits.length) {
    if ($("#frontMap")) showMap([], near, result.selected);
    holder.innerHTML = '<p class="note">' + esc(note) + "</p>" + empty();
    return;
  }
  holder.innerHTML = `<p class="note">${esc(note)} Times come from station schedules. Live broadcasts may differ. <span class="tip">${view === "map" ? "Markers show service cities, not FM range." : "Open a program for sources and station links."}</span></p><div id="content"></div>`;
  if ($("#frontMap")) showMap(hits, near, result.selected);
  if (view === "grid") showGrid(result);
  else if (view !== "map") $("#content").innerHTML = listHTML(hits, near);
}

function script(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.onload = resolve;
    el.onerror = reject;
    el.src = src;
    document.head.append(el);
  });
}
let libraries;
async function showMap(hits, near, selected) {
  const points = [...new Set(hits.map((e) => e.s))];
  const places = points.flatMap(cities);
  const panel = $("#frontMap");
  if (view === "list" && hideMap) {
    panel.innerHTML = button(
      "togglemap",
      icon("map") + "Show station map",
      "link",
      'aria-expanded="false"',
    );
    return;
  }
  panel.innerHTML = `<div id="map" aria-label="Station service cities"></div>
  <div class="mapBar">${button("focus", "Fit results", "secondary", 'data-id="fit"')}
  <div class="key">Numbers group nearby stations</div>
  ${view === "list" ? button("togglemap", "Hide map", "link", 'aria-expanded="true"') : ""}</div><div class="mapSchedule" role="status" hidden></div>`;
  if (view === "map" && hits.length)
    $("#content").innerHTML =
      `<h2>Stations on this map</h2><div class="mapList">${points.map((s) => button("pin", esc(stationName(s)), "under", `data-id="${s.id}"`)).join("")}</div>`;
  if (!places.length)
    panel.querySelector(".key").textContent = "No stations match these filters";
  const pane = $("#map");
  try {
    libraries ??= script("./vendor/leaflet/leaflet.js").then(() =>
      Promise.all([
        script("./vendor/cluster/leaflet.markercluster.js"),
        script("./vendor/topojson/topojson-client.min.js"),
      ]),
    );
    await libraries;
    if (!pane.isConnected) return;
    const m = (map = L.map(pane, {
      fadeAnimation: false,
      zoomAnimation: false,
      zoomSnap: 0.25,
      maxZoom: 12,
      minZoom: 0,
      scrollWheelZoom: false,
    }));

    const layer = L.markerClusterGroup({
      maxClusterRadius: 48,
      animate: false,
      showCoverageOnHover: false,
      iconCreateFunction: (c) =>
        L.divIcon({
          html: `<span>${c.getChildCount()}</span>`,
          className:
            "school-cluster" +
            (c.getAllChildMarkers().every((x) => x.options.preview)
              ? " schedulePin"
              : ""),
          iconSize: [37, 37],
        }),
    });
    const markers = {};
    for (const s of points)
      for (const city of cities(s)) {
        const at = hits.find((e) => e.s === s),
          live = current(s);
        const marker = (markers[city.id] = L.marker([city.lat, city.lng], {
          title: city.code + " · " + city.city + ", " + city.state,
          alt: city.code,
          icon: L.divIcon({
            html: `<span>${favs.has(s.id) ? "♥" : esc(city.code)}</span>`,
            className: "school-pin",
            iconSize: [city.code.length > 5 ? 58 : 42, 35],
          }),
        }));
        marker.bindPopup(
          () =>
            `<div class="popup"><b>${station(s)} · ${esc(s.name)}</b><div>${esc(locationLabel(s))}</div><div>${dayLabel(at.a)} · ${time(at.a)} – ${time(at.b)}</div>${eventButton(at)} ${tag(at.p)}<p>Now · ${esc(live?.p.title || "No listed classical program")}</p>${listen(s)} ${favorite(s.id, s.code)}</div>`,
        );
        layer.addLayer(marker);
      }
    m.radioFavorite = (id) => {
      if (!lookup[id]) return;
      for (const c of cities(lookup[id])) {
        const marker = markers[c.id];
        if (!marker) continue;
        const icon = marker.options.icon;
        icon.options.html =
          "<span>" + (favs.has(id) ? "♥" : esc(c.code)) + "</span>";
        marker.setIcon(icon);
      }
    };
    m.addLayer(layer);
    const preview = panel.querySelector(".mapSchedule");
    let upcoming = [];
    m.radioFocus = (k) => {
      const dest =
          k === "state" && Object.hasOwn(areas, f.state)
            ? { state: f.state, name: areas[f.state] }
            : destinations[k],
        state = dest?.state;
      m.radioDestination = k;
      m.closePopup();
      if (upcoming.length) layer.removeLayers(upcoming);
      upcoming = [];
      preview.hidden = !state;
      preview.replaceChildren();
      if (state) {
        // A part-time station can be between shows. Keep its next listing
        // discoverable without counting it as a match for the chosen time.
        const others = new Set(
          selected
            .filter(
              (e) => e.s.state === state && !points.includes(e.s) && e.b > now,
            )
            .map((e) => e.s),
        );
        for (const s of others) {
          const marker = L.marker([s.lat, s.lng], {
            title: s.code + " · " + s.city + " · View schedule",
            preview: true,
            icon: L.divIcon({
              html: esc(s.code),
              className: "school-pin schedulePin",
              iconSize: [45, 35],
            }),
          });
          marker.on("click", () => stationDetail(s));
          upcoming.push(marker);
        }
        if (upcoming.length) layer.addLayers(upcoming);
        const n = points.filter((s) => s.state === state).length;
        const summary = n
          ? n + " matching station" + (n === 1 ? "" : "s")
          : "No matching listings";
        const fullWeek =
          Object.keys(f).every(
            (key) =>
              key in defaults ||
              ["state", "region", "division"].includes(key) ||
              !f[key],
          ) &&
          f.when === "week" &&
          f.state === state;
        preview.innerHTML = `<span><b>${dest.name}</b> · ${summary}${upcoming.length ? " · Outlined pins show other times." : ""}</span>${fullWeek ? "" : button("areaWeek", dest.name + " this week →", "link", `data-id="${state}"`)}`;
      }
      const coords = places.map((s) => [s.lat, s.lng]);
      for (const pin of upcoming) coords.push(pin.getLatLng());
      if (!coords.length && state)
        coords.push(
          ...stations
            .filter((s) => s.state === state)
            .flatMap(cities)
            .map((s) => [s.lat, s.lng]),
        );
      const fit =
        dest?.bounds || (coords.length ? coords : destinations.us.bounds);
      const compact = m.getSize().x < 520;
      m.fitBounds(fit, {
        paddingTopLeft: [compact ? 29 : 52, 35],
        paddingBottomRight: [compact ? 29 : 34, 35],
        maxZoom: dest?.zoom || (places.length > 1 ? 11 : 7),
        animate: false,
      });
    };
    m.radioPin = (id) => {
      const marker = markers[id];
      pane.scrollIntoView({ block: "center" });
      layer.zoomToShowLayer(marker, () => marker.openPopup());
    };
    const states = new Set(selected.map((e) => e.s.state));
    const target =
      destinationFor(f.state || (states.size === 1 && selected[0].s.state)) ||
      (f.state && !places.length && "state");
    m.radioFocus(
      target ||
        (places.length &&
        (f.region || f.state || f.station || near || f.q || f.favorites)
          ? "fit"
          : "us"),
    );
    m.on("moveend", () => m.fire("schoolmarkerschange"));
    await addPoliticalBasemap(m);
  } catch {
    if (pane.isConnected)
      notify("Map unavailable. Choose a station from the list below.");
  }
}
function showGrid({ selected, hits, b }) {
  const points = [...new Set(hits.map((e) => e.s))].sort((a, b) =>
    a.code.localeCompare(b.code),
  );
  const start =
    gridStart ?? Math.floor((f.when === "today" ? now : b[0]) / hour) * hour;
  const width = 188,
    steps = 12,
    end = start + steps * hour,
    x = (t) => ((t - start) * width) / hour;
  const list = selected.filter(
    (e) => points.includes(e.s) && e.b > start && e.a < end,
  );
  const mobile = matchMedia("(max-width:720px)").matches;
  const controls = `<div class="mapBar">${button("shift", "← 3 hours", "secondary", 'data-id="-3"')}${button("backnow", "Now", "link")}${button("shift", "3 hours →", "secondary", 'data-id="3"')}<b>${dayLabel(start)} · ${time(start)}</b></div>`;
  const grid = `<div class="gridScroll" tabindex="0" role="region" aria-label="Twelve hours of programming. Scroll for later hours."><div class="grid" style="width:${width * steps + 142}px"><div class="axis"><b class="col">Station</b>${Array.from({ length: steps }, (_, i) => `<div style="width:${width}px">${fmt(start + i * hour, "clock")}</div>`).join("")}</div>
 ${points
   .map(
     (s) =>
       `<div class="lane"><div class="col">${station(s)}<small>${esc(locationLabel(s))}</small></div><div class="track">${list
         .filter((e) => e.s === s)
         .map((e) => {
           const left = x(Math.max(e.a, start)),
             w = x(Math.min(e.b, end)) - left;
           return button(
             "event",
             `<b>${esc(e.p.title)}</b><span>${e.p.origin === "Unknown" ? esc(e.p.tags[0]) : originLabels[e.p.origin]} · ${time(e.a)}</span>`,
             "block " + e.p.origin,
             `data-id="${e.id}" style="left:${left}px;width:${w}px" title="${esc(e.p.title)} · ${time(e.a)} – ${time(e.b)} · ${e.p.origin === "Unknown" ? esc(e.p.tags[0]) : originLabels[e.p.origin]}"`,
           );
         })
         .join("")}</div></div>`,
   )
   .join("")}
 ${now >= start && now < end ? `<div class="needle" style="left:${142 + x(now)}px"></div>` : ""}</div></div>`;
  $("#content").innerHTML =
    controls +
    `<p class="note">12 hours for matching stations. Gaps include filtered shows and times without listings.</p>` +
    (mobile
      ? points
          .map(
            (s) =>
              `<h2>${station(s)} · ${esc(s.city)}</h2>${agenda(list.filter((e) => e.s === s))}`,
          )
          .join("")
      : grid);
}
function agenda(events) {
  return events.length
    ? events
        .map(
          (e) =>
            `<div class="slot"><div>${dayLabel(e.a)}<br><b>${time(e.a)} – ${time(e.b)}</b></div><div>${eventButton(e)}<small>${esc(e.s.code)} · ${esc(e.p.host)} ${esc(e.kind)}</small></div>${tag(e.p)}</div>`,
        )
        .join("")
    : "<p>No listings in this window.</p>";
}

function showDialog(title, body) {
  dialog.innerHTML = `<div class="dialog-top">${button("close", "×", "close", 'aria-label="Close details"')}</div><div class="dialogBody"><h2 id="dialog-title">${esc(title)}</h2>${body}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector("button").focus({ preventScroll: true });
}
function links(s) {
  return `<div class="line">${ext(s.url, "Station website", `data-site="${s.id}"`)}${ext(s.schedule, "Official schedule")}${s.grid ? ext(s.grid, "Weekly schedule (PDF)") : ""} ${s.staff ? ext(s.staff, "Station programs & people") : ""}</div>`;
}
function stationDetail(s) {
  const live = current(s),
    next = stationRows(s).filter((e) => e.b > now && e.a < now + day * 7);
  const voices = unique(
    next.filter((e) => e.p.origin === "Local").map((e) => e.p.host),
  );
  const specials = unique(
    next.filter((e) => !e.p.tags.includes("General")).map((e) => e.p.title),
  );
  showDialog(
    s.code + " · " + s.name,
    `<p>${esc(s.frequency)} · ${esc(locationLabel(s))}, US · ${esc(s.zone)}</p>
 <div class="line">${listen(s)} ${favorite(s.id, s.code, " Save station")}</div>
 ${s.note ? `<p>${esc(s.note)}</p>` : ""}
 <h3>Scheduled now</h3>${live ? agenda([live]) : "<p>No current classical listing. Check the station for other programming.</p>"}${links(s)}
 <p>${status(s)} · ${s.verified?.slice(0, 10) || "No check"} · ${s.partial ? "Selected hours only. " : ""}${s.mixed ? "This service also airs other formats." : ""}</p>
 ${voices.length ? `<h3>Local voices</h3>${voices.map((host) => hostButton({ host })).join(" · ")}` : ""}
 ${specials.length ? `<p><b>Listen for</b> · ${esc(specials.slice(0, 7).join(", "))}</p>` : ""}
 <h3>Next seven days</h3><p>${esc(f.zone.replaceAll("_", " "))} · Weekly times follow the regular timetable. Dated listings use the station’s published dates.</p>${agenda(next)}`,
  );
}
function eventDetail(e) {
  const { p, s } = e;
  track("program_selected", { station: s.code });
  const more = rows
    .filter((x) => x !== e && x.p.key === p.key && x.b > now)
    .sort((a, b) => a.a - b.a);
  showDialog(
    p.title,
    `<div class="line">${station(s)} ${esc(s.name)} · ${esc(locationLabel(s))}, US</div>
 ${p.host ? `<p>Scheduled host · ${hostButton(p)}</p>` : ""}
 <p><b>${dayLabel(e.a)} · ${fmt(e.a, "clock")} – ${dayLabel(e.b) !== dayLabel(e.a) ? dayLabel(e.b) + " " : ""}${fmt(e.b, "clock")}</b></p>
 <p>${esc(e.kind)} schedule · ${on(e) ? "Scheduled now, unconfirmed" : e.b <= now ? "Past scheduled slot" : "Upcoming"} · ${esc(p.tags.join(", "))}</p>
 <div class="line">${tag(p)} ${esc(p.provider)} ${p.format !== "Unspecified" ? esc(p.format) : ""}</div>
 <p>${esc(p.description)}</p>
 <p>${p.confidence === "Unknown" ? "Production source not yet verified." : esc(p.confidence) + " · " + ext(p.evidence, "Source")} ${flags(s)}</p>
 <div class="line">${on(e) ? listen(s) : e.a > now ? button("ics", "Add to calendar", "secondary", `data-id="${e.id}"`) : ""} ${favorite(p.key, p.title, " Save show")} ${favorite(s.id, s.code, " Save station")}</div>
 ${links(s)}<p>Schedule checked ${s.verified?.slice(0, 10)}. The station controls changes and substitutions.</p>
 ${more.length ? "<h3>Other scheduled airings</h3>" + agenda(more.slice(0, 25)) : ""}`,
  );
}
function hostDetail(name) {
  showDialog(
    name,
    `<div class="line">${favorite(name, name, " Save host")}</div><h3>Where to listen</h3>${agenda(rows.filter((x) => x.b > now && x.p.host === name).sort((a, b) => a.a - b.a))}`,
  );
}
function directory() {
  let shown = stations.filter((s) =>
    dirQuery.trim().toLowerCase() === "nyc"
      ? s.city === "New York City"
      : [
          s.city,
          s.code,
          s.name,
          stationName(s),
          s.name.replaceAll("ʻ", ""),
          s.state,
          areaSearch(s),
          s.region,
          status(s),
        ]
          .join(" ")
          .toLowerCase()
          .includes(dirQuery.toLowerCase()),
  );
  $("#directory").innerHTML =
    `<p role="status">${shown.length} services · Dates in UTC. Audio headers are not playback tests.</p>` +
    shown
      .map(
        (s) =>
          `<article class="directory"><div><h3>${station(s)} ${esc(s.frequency)}</h3>${esc(s.name)} · ${esc(locationLabel(s))}${links(s)}</div><div><b>${status(s)} · ${s.verified?.slice(0, 10) || "—"}</b><small>${s.count} listings · ${s.count - s.unknown} classified · ${s.gaps} source gaps</small><small>${s.health?.audio ? "Audio header received" : !s.stream ? "Station player only" : s.health?.issue === "robots disallows" ? "Automated stream check unavailable" : "Stream not confirmed"} · ${s.health?.checked?.slice(0, 10) || "—"}</small>${s.streamSource ? ext(s.streamSource, "Stream source") : ""}</div><div class="tune">${listen(s)} ${favorite(s.id, s.code)}</div></article>`,
      )
      .join("");
}
function render() {
  now = Date.now();
  map?.remove();
  map = null;
  dialog.close();
  let title = {
    list: "What’s on the air?",
    grid: "Program guide",
    map: "Station map",
    mine: "My Radio",
    directory: "Station directory",
    method: "Coverage & methodology",
    about: "About Classical Radio Watch",
    support: "Support the guide",
  }[view];
  document.title = title + " · Classical Radio Watch";
  $("link[rel=canonical]").href =
    "https://classicalradio.stringfestanalytics.com" + pathFor(view);
  all("header nav a").forEach((a) => {
    if (
      new URL(a.href).pathname ===
      pathFor(["map", "grid"].includes(view) ? "list" : view)
    )
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  track("page_view", { view });
  if (["map", "grid", "method"].includes(view))
    track(
      {
        map: "map_opened",
        grid: "schedule_grid_opened",
        method: "methodology_visited",
      }[view],
    );
  if (["method", "about", "support"].includes(view)) {
    main.innerHTML = article({
      view,
      stations,
      programs,
      latest,
      status,
      configured,
      choice: read("analytics", null),
      unique,
      fmt,
    });
    if (location.hash === "#privacy") $("#privacy")?.scrollIntoView();
    return;
  }
  if (view === "directory") {
    const activeStates = new Set(
      rows
        .filter(
          (e) =>
            e.b > now &&
            e.a < now + 7 * day &&
            !e.s.territory &&
            e.s.state !== "DC",
        )
        .map((e) => e.s.state),
    );
    main.innerHTML =
      heading(title) +
      `<p><b>${activeStates.size === 50 ? "All 50" : activeStates.size} states</b> have listings in the next seven days. Open a station for its weekly schedule. “Partial” means we cover selected hours or only have channel-level listings. Source gaps are intervals over two minutes between published slots, before filtering.</p><label>Search coverage<input id="directorySearch" type="search" placeholder="Station, region, division, state or schedule status" value="${esc(dirQuery)}"></label><div id="directory"></div>`;
    directory();
    return;
  }
  let saved = `<div class="saved"><div class="line">${button("export", "Export favorites", "link")}<label class="link import">Import favorites<input id="import" type="file" accept="application/json"></label></div>${[...favs].map((id) => button("saved", esc(lookup[id]?.code || programs.find((p) => p.key === id)?.title || id), "chip", `data-id="${esc(id)}"`)).join("")}</div>`;
  main.innerHTML =
    heading(title) +
    (view === "list" ? $("#phone-guide").innerHTML : "") +
    (["list", "map"].includes(view)
      ? '<section id="frontMap" aria-label="Station map"></section>'
      : "") +
    (view === "mine" ? saved : "") +
    (now - latest > day * 2
      ? '<p class="warning">Refresh overdue. Check official schedules before tuning in.</p>'
      : "") +
    geographyControls() +
    controls() +
    views();
  results();
}

let playerState = "",
  loadTimer;
function player(state = playerState) {
  playerState = state;
  const pane = $("#player");
  pane.hidden = !active;
  document.body.classList.toggle("listening", !!active);
  if (active) {
    const p = current(active)?.p;
    pane.innerHTML = `<div class="wrap deck">${listen(active)}<div class="playing"><b>${esc(active.code)} · ${esc(active.city)}</b><span role="status">${esc(state)}${p ? " · Scheduled " + esc(p.title + (p.host ? " with " + p.host : "")) : ""}</span></div>
 ${button("mute", audio.muted ? "Unmute" : "Mute", "mute")}<input id="vol" aria-label="Volume" type="range" min="0" max="1" step="0.05" value="${audio.volume}">${ext(active.url, "Station player", `data-site="${active.id}"`)}${button("stop", "×", "close", 'aria-label="Close player"')}</div>`;
    if (navigator.mediaSession && window.MediaMetadata)
      navigator.mediaSession.metadata = new MediaMetadata({
        title: active.name,
        artist: active.code + " · " + active.city,
      });
  }
  all("button[data-do=listen]").forEach((el) => {
    const s = lookup[el.dataset.id];
    if (s) {
      const running = playing(s);
      el.innerHTML =
        icon(running ? "pause" : "play") + (running ? "Pause" : "Listen");
      el.setAttribute(
        "aria-label",
        running ? "Pause " + s.code : "Listen live to " + s.code,
      );
    }
  });
}
function tune(s) {
  if (playing(s)) {
    audio.pause();
    return;
  }
  if (dialog.open) dialog.close();
  active = s;
  track("station_playback_initiated", { station: s.code });
  audio.src = s.stream;
  audio.play().catch((err) => {
    if (s === active && err.name !== "AbortError") failure();
  });
  player("Connecting…");
  clearTimeout(loadTimer);
  loadTimer = setTimeout(() => {
    if (active === s && audio.readyState < 2)
      player("Still waiting. Try the station player.");
  }, 11000);
}
function failure() {
  if (active && playerState !== "Stream unavailable. Try the station player.") {
    clearTimeout(loadTimer);
    track("station_playback_error", { station: active.code });
    player("Stream unavailable. Try the station player.");
  }
}
audio.addEventListener("playing", () => {
  if (active) {
    clearTimeout(loadTimer);
    track("station_playback_started", { station: active.code });
    player("Playing");
  }
});
audio.addEventListener("pause", () => {
  if (active && audio.paused && !audio.error) {
    clearTimeout(loadTimer);
    player("Paused");
  }
});
audio.addEventListener("error", failure);
audio.addEventListener("ended", failure);
if (navigator.mediaSession) {
  navigator.mediaSession.setActionHandler("play", () => {
    if (active && audio.paused) tune(active);
  });
  navigator.mediaSession.setActionHandler("pause", () => audio.pause());
}
function download(content, type, name) {
  const el = document.createElement("a");
  el.href = URL.createObjectURL(new Blob([content], { type }));
  el.download = name;
  document.body.append(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(el.href), 3000);
}
function changed(key, rebuild = false) {
  gridStart = null;
  offset = 0;
  limit = 36;
  persist();
  updateURL();
  if (key === "when" || key === "zone" || key === "at")
    track("time_selection_changed", { period: f.when });
  else track("filter_applied", { filter: key });
  if (rebuild) {
    const focus = document.activeElement;
    let sel = focus?.dataset.key
      ? '[data-key="' + focus.dataset.key + '"]'
      : focus?.id
        ? "#" + focus.id
        : focus?.dataset.do === "period"
          ? "[data-do=period][aria-pressed=true]"
          : null;
    render();
    if (sel) $(sel)?.focus({ preventScroll: true });
  } else results();
}
function favoriteChange(id) {
  if (favs.has(id)) favs.delete(id);
  else {
    favs.add(id);
    track("favorite_added", {
      kind: lookup[id]
        ? "station"
        : programs.some((p) => p.key === id)
          ? "program"
          : "host",
    });
  }
  save("saved", [...favs]);
  map?.radioFavorite?.(id);
  for (let el of all("[data-do=fav]"))
    if (el.dataset.id === id) el.setAttribute("aria-pressed", favs.has(id));
  if (!dialog.open && (view === "mine" || f.favorites)) {
    if (view === "mine") render();
    else results();
  }
  if (dialog.open) dialog.dataset.changed = "yes";
  else notify(favs.has(id) ? "Saved to My Radio" : "Removed from My Radio");
}
dialog.addEventListener("close", () => {
  if (dialog.dataset.changed) {
    delete dialog.dataset.changed;
    if (view === "mine") render();
    else if ($("#results") && f.favorites) results();
  }
});
document.addEventListener("click", async (ev) => {
  if (!stations) return;
  const a = ev.target.closest("a");
  if (a?.dataset.site)
    track("station_website_opened", { station: a.dataset.site });
  if (
    a?.hasAttribute("data-nav") &&
    !ev.ctrlKey &&
    !ev.metaKey &&
    !ev.shiftKey
  ) {
    ev.preventDefault();
    const url = new URL(a.href);
    let dest =
      Object.keys(routes).find((k) => pathFor(k) === url.pathname) || "list";
    navigate(dest);
    if (url.hash) {
      history.replaceState({}, "", url);
      $(url.hash)?.scrollIntoView();
    }
    return;
  }
  const el = ev.target.closest("[data-do]");
  if (!el) return;
  const { do: action, id } = el.dataset;
  switch (action) {
    case "expand":
      expanded = !expanded;
      render();
      $("[data-do=expand]").focus({ preventScroll: true });
      break;
    case "listen":
      tune(lookup[id]);
      break;
    case "stop":
      active = null;
      clearTimeout(loadTimer);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (navigator.mediaSession) navigator.mediaSession.metadata = null;
      player();
      break;
    case "mute":
      audio.muted = !audio.muted;
      player();
      break;
    case "close":
      dialog.close();
      break;
    case "event":
      eventDetail(rows[+id]);
      break;
    case "station":
      stationDetail(lookup[id]);
      break;
    case "host":
      hostDetail(id);
      break;
    case "fav":
      favoriteChange(id);
      break;
    case "saved": {
      const e =
        rows.find((x) => x.p.key === id && x.b > now) ||
        rows.find((x) => x.p.key === id);
      if (lookup[id]) stationDetail(lookup[id]);
      else if (e) eventDetail(e);
      else hostDetail(id);
      break;
    }
    case "view":
      if (view === "mine" && id !== "list") f.favorites = "1";
      navigate(id);
      break;
    case "period":
    case "backnow":
      f.when = id || "now";
      if (f.when === "custom") f.at = f.at || toWall(now, f.zone);
      changed("when", true);
      if (f.when === "custom") $("#custom").focus();
      break;
    case "reset":
      expanded = false;
      more = false;
      navigate(view === "mine" ? "list" : view, true);
      break;
    case "remove":
      delete f[id];
      if (id === "region") delete f.division;
      changed(id, true);
      break;
    case "more":
      more = !more;
      $("#extra").hidden = !more;
      el.setAttribute("aria-expanded", more);
      el.innerHTML = icon("filter") + (more ? "Fewer filters" : "More filters");
      break;
    case "backlist":
      $("#browseSections")?.focus({ preventScroll: true });
      $("#browseSections")?.scrollIntoView({ block: "start" });
      break;
    case "jumpto": {
      const target = Number(id);
      if (!$("#band-" + target)) {
        offset = target;
        limit = 36;
        results();
      }
      const marker = $("#band-" + target) || $("#content .title");
      marker?.focus({ preventScroll: true });
      marker?.scrollIntoView({ block: "start" });
      break;
    }
    case "load": {
      const n = all(".listing").length;
      limit += 40;
      results();
      all(".listing .title")[n]?.focus({ preventScroll: true });
      break;
    }
    case "togglemap":
      hideMap = !hideMap;
      results();
      $("[data-do=togglemap]")?.focus({ preventScroll: true });
      break;
    case "focus":
      map?.radioFocus?.(id);
      break;
    case "areaWeek":
      f = { ...defaults, zone: f.zone, when: "week", state: id };
      expanded = false;
      navigate("list");
      break;
    case "pin":
      if (map?.radioPin) map.radioPin(id);
      else stationDetail(lookup[id]);
      break;
    case "shift":
      gridStart =
        (gridStart ??
          Math.floor((f.when === "today" ? now : bounds(f, now)[0]) / hour) *
            hour) +
        Number(id) * hour;
      results();
      break;
    case "locate": {
      if (!navigator.geolocation) {
        notify("Location unavailable. Choose a city instead.");
        return;
      }
      if (locating) return;
      locating = true;
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          locating = false;
          position = { lat: coords.latitude, lng: coords.longitude };
          f.near = "device";
          if ($("#results")) changed("near", true);
        },
        () => {
          locating = false;
          notify("Location unavailable. Choose a city instead.");
        },
        { timeout: 8500 },
      );
      break;
    }
    case "copyNote": {
      const note = $("#introNote");
      try {
        await navigator.clipboard.writeText(note.textContent.trim());
        notify("Introduction copied.");
      } catch {
        const selection = window.getSelection();
        selection.selectAllChildren(note);
        notify("The note is selected. Use Copy to save it.");
      }
      break;
    }
    case "share": {
      let u = address();
      u.searchParams.delete("zone");
      if (f.when === "custom") encodeInstant(u);
      if (f.when === "now" && view === "mine")
        u.searchParams.set("favorites", "1");
      try {
        await navigator.clipboard.writeText(String(u));
        notify(
          f.near === "device"
            ? "Link copied without your location."
            : "Link copied. Favorites stay on your device.",
        );
      } catch {
        showDialog(
          "Share this view",
          `<label>Copy this address<input readonly value="${esc(u)}"></label>`,
        );
        dialog.querySelector("input").select();
      }
      break;
    }
    case "ics":
      download(
        ics(rows[id]),
        "text/calendar;charset=utf-8",
        "radio-" + rows[id].s.id + ".ics",
      );
      track("calendar_downloaded", { station: rows[id].s.code });
      break;
    case "export":
      download(
        JSON.stringify({ version: 1, favorites: [...favs] }),
        "application/json",
        "my-radio.json",
      );
      break;
    case "consent":
      save("analytics", id === "yes");
      consent(id === "yes");
      render();
      $("#privacy")?.scrollIntoView();
      break;
  }
});
document.addEventListener("input", (ev) => {
  const { id, value } = ev.target;
  if (id === "q") {
    f.q = value;
    changed("q");
  }
  if (id === "directorySearch") {
    dirQuery = value;
    directory();
  }
  if (id === "vol") {
    audio.volume = Number(value);
    audio.muted = false;
    $(".mute").textContent = "Mute";
  }
});
document.addEventListener("change", async (ev) => {
  const el = ev.target,
    { id, checked, value } = el,
    key = el.dataset.key;
  if (key) {
    if (key === "zone") {
      let instant;
      if (f.when === "custom") {
        try {
          instant = bounds(f, now)[0];
        } catch {}
      }
      zoneChoice = value;
      save("selectedZone", zoneChoice);
      f.zone = value || defaultZone;
      if (instant != null) applyInstant(instant);
    } else f[key] = value;
    if (key === "region") {
      delete f.division;
      delete f.state;
    }
    if (key === "division") {
      delete f.state;
      if (value) f.region = parentRegion.get(value);
    }
    changed(
      key,
      ["region", "division", "state", "origin", "zone"].includes(key),
    );
    return;
  }
  if (id === "import") {
    try {
      const file = el.files[0];
      if (!file || file.size > 100000) throw Error();
      const j = JSON.parse(await file.text());
      if (j.version !== 1 || !Array.isArray(j.favorites)) throw Error();
      const valid = new Set(
        [
          ...stations.map((x) => x.id),
          ...programs.flatMap((x) => [x.key, x.host]),
        ].filter(Boolean),
      );
      const n = favs.size;
      for (let id of j.favorites) if (valid.has(id)) favs.add(id);
      save("saved", [...favs]);
      render();
      notify(favs.size - n + " new favorites imported.");
    } catch {
      notify("Choose a My Radio JSON export.");
    }
    return;
  }
  if (id === "custom") {
    if (value) {
      f.at = value;
      changed("at");
    }
  }
  if (id === "late") {
    f.fold = checked ? "later" : "";
    changed("at");
  }
  if (id === "local") {
    f.origin = checked ? "Local" : "";
    $("[data-key=origin]").value = f.origin;
    changed("origin");
  }
  if (id === "favonly") {
    f.favorites = checked ? "1" : "";
    changed("favorites");
  }
  if (id === "group") {
    f.group = checked ? "yes" : "no";
    changed("group");
  }
});
window.addEventListener("popstate", () => {
  offset = 0;
  limit = 36;
  stateFromURL();
  gridStart = null;
  render();
});
matchMedia("(max-width:720px)").addEventListener("change", () => {
  if (view === "grid") results();
});
async function init() {
  const response = await fetch("./radio.json", { cache: "no-cache" });
  if (!response.ok) throw Error("Schedule unavailable");
  const data = await response.json();
  stations = data.stations;
  programs = data.programs;
  latest = data.latest;
  lookup = Object.assign(
    Object.create(null),
    Object.fromEntries(stations.map((s) => [s.id, s])),
  );
  rows = data.events.map(([a, b, num, kind], id) => {
    const p = programs[num],
      s = lookup[p.station],
      search = [
        p.title,
        p.host,
        p.series,
        p.provider,
        s.code,
        s.name,
        s.state,
        areaSearch(s),
        s.city,
        s.region,
        s.frequency,
        stationName(s),
        s.name.replaceAll("ʻ", ""),
        ...p.tags,
      ]
        .join(" ")
        .toLowerCase();
    return { a, b, s, p, kind, id, search };
  });
  consent(read("analytics", false));
  stateFromURL();
  render();
  if (location.hash === "#install" && $("#install")) {
    $("#install").open = true;
    $("#install").scrollIntoView();
  }
  setInterval(() => {
    now = Date.now();
    if ($("#clock")) {
      $("#clock").textContent = fmt(now, "clock");
      $("#date").textContent = fmt(now, "long");
    }
    if (active) player();
    if (
      dialog.open ||
      document.activeElement?.matches(
        "input,select,#results button,#results a,#frontMap :focus",
      ) ||
      $("#results details[open]")
    )
      return;
    if ($("#results") && !map) {
      const scroll = $(".gridScroll")?.scrollLeft;
      results();
      if (scroll && $(".gridScroll")) $(".gridScroll").scrollLeft = scroll;
    } else if (map && !$(".leaflet-popup")) {
      const destination = map.radioDestination,
        pt = map.getCenter(),
        zoom = map.getZoom();
      results();
      queueMicrotask(() => {
        if (destination && map?.radioDestination !== destination)
          map?.radioFocus?.(destination);
        map?.setView(pt, zoom, { animate: false });
      });
    }
  }, 60000);
}
init().catch((err) => {
  console.error(err);
  main.innerHTML =
    '<h1>Schedules could not load</h1><p>Please reload the guide in a moment. <a href="./radio.json">Check the data file</a>.</p>';
});
