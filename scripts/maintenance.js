import { geography } from "../src/geography.js";
// One station per day for the cloud reviewer, in Eastern time. Keep these
// separate from machine checks that read pages or compare PDFs directly.
const reviewDays = {
  wfmt: "Monday",
  wrcj: "Tuesday",
  kvod: "Wednesday",
  wdav: "Thursday",
  wabe: "Friday",
  wcri: "Saturday",
  wipr: "Sunday",
};
// A fixed watchlist lets a missing market surface even if its last
// service disappears from the registry. Include both cities on a simulcast.
export const watchlist = {
  "New York City": ["wqxr", "wkcr"],
  "Los Angeles": ["kusc"],
  "San Francisco": ["kdfc"],
  Chicago: ["wfmt"],
  Dallas: ["wrr"],
  Houston: ["kuhf"],
  Washington: ["weta"],
  Miami: ["wlrn"],
  Atlanta: ["wabe"],
  Philadelphia: ["wrti"],
  Phoenix: ["kbaq"],
  Boston: ["wcrb"],
  Seattle: ["king"],
  Detroit: ["wrcj"],
  Minneapolis: ["ksjn"],
  "San Diego": ["kpbs"],
  Denver: ["kvod"],
  Baltimore: ["wbjc"],
  Charlotte: ["wdav"],
  "St. Louis": ["kwmu"],
  "San Antonio": ["kpac"],
  Portland: ["kqac"],
  Austin: ["kmfa"],
  Pittsburgh: ["wqed"],
  Sacramento: ["kxpr"],
  "Las Vegas": ["kcnv"],
  Cleveland: ["wclv"],
  Cincinnati: ["wguc"],
  Columbus: ["wosa"],
  "Kansas City": ["kc"],
  Albuquerque: ["khfm"],
  Honolulu: ["hpr2"],
  Anchorage: ["klef"],
  Raleigh: ["wcpe"],
  "Salt Lake City": ["kbyu"],
};
export function coverage(stations, upcoming) {
  const available = new Set(),
    states = new Set(),
    partial = new Set();
  for (const s of stations) {
    if (!upcoming.has(s.id)) continue;
    states.add(s.state);
    for (const id of [s.id, s.extraCity?.id].filter(Boolean)) {
      available.add(id);
      if (s.partial) partial.add(id);
    }
  }
  const markets = Object.keys(watchlist);
  const allStates = [...geography.keys()].filter((s) => s !== "DC");
  const missingStates = allStates.filter((s) => !states.has(s)).sort();
  return {
    statesWithListings: allStates.length - missingStates.length,
    marketsChecked: markets.length,
    missingMarkets: markets.filter(
      (m) => !watchlist[m].some((id) => available.has(id)),
    ),
    partialMarkets: markets.filter(
      (m) =>
        watchlist[m].some((id) => available.has(id)) &&
        watchlist[m].every((id) => !available.has(id) || partial.has(id)),
    ),
    missingStates,
  };
}
// The site and the cloud check read the same published schedule. Keep the
// compact report independent of job success, which can include retained data.
export function maintenance(
  { stations, events, programs },
  sources,
  now = Date.now(),
) {
  const ends = new Map(),
    upcoming = new Set();
  for (const [start, end, index] of events) {
    const id = programs[index].station;
    if (start < now + 7 * 86400000 && end > now) upcoming.add(id);
    ends.set(id, Math.max(ends.get(id) || 0, end));
  }
  const latest = Math.max(
    0,
    ...stations
      .filter((s) => s.adapter !== "review")
      .map((s) => Date.parse(s.verified) || 0),
  );
  const result = {
    lastAutomaticCheck: latest ? new Date(latest).toISOString() : null,
    services: stations.length,
    automated: stations.filter((s) => s.adapter !== "review").length,
    listings: events.length,
    coverage: coverage(stations, upcoming),
    manual: [],
    retained: [],
    attention: [],
  };
  const hour = 3600000;
  for (const s of stations) {
    const { code, verified, adapter } = s;
    const end = ends.get(s.id) || 0;
    const age = (now - Date.parse(verified)) / hour;
    const manual = adapter === "review";
    const failures = s.error ? sources[s.id]?.failures || 1 : 0;
    const monitor = manual && sources[s.id]?.monitor;
    if (manual) {
      result.manual.push({
        code,
        checked: verified,
        source: s.schedule,
        reviewDay: reviewDays[s.id],
        ...(monitor
          ? {
              monitor: {
                status: monitor.status,
                checked: monitor.checked,
                url: monitor.url,
                changes: monitor.changes,
                failures: monitor.failures,
              },
            }
          : {}),
      });
    }
    if (failures) result.retained.push({ code, failures, verified });
    const reasons = [];
    if (monitor) {
      if (monitor.status === "changed")
        reasons.push("published schedule changed or needs review");
      if (monitor.failures >= 3)
        reasons.push("schedule monitor repeatedly unavailable");
      if (
        !Number.isFinite(Date.parse(monitor.checked)) ||
        now - Date.parse(monitor.checked) > 48 * hour
      )
        reasons.push("schedule monitor overdue");
    }
    if (!Number.isFinite(age)) reasons.push("missing verification");
    else if (manual && age >= 30 * 24) reasons.push("review due");
    else if (!manual && age >= 36) reasons.push("overdue collection");
    if (end <= now) reasons.push("no upcoming listings");
    else if (failures && end - now < 24 * hour)
      reasons.push("retained schedule ending soon");
    if (failures >= 3) reasons.push("repeated collection failures");
    if (reasons.length)
      result.attention.push({
        code,
        reasons,
        verified,
        through: end ? new Date(end).toISOString() : null,
      });
  }
  return result;
}
