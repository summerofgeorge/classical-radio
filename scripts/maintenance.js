// The site and the cloud check read the same published schedule. Keep the
// compact report independent of job success, which can include retained data.
export function maintenance(
  { stations, events, programs },
  sources,
  now = Date.now(),
) {
  const ends = new Map();
  for (const [, end, index] of events) {
    const id = programs[index].station;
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
    listings: events.length,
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
    if (manual)
      result.manual.push({ code, checked: verified, source: s.schedule });
    if (failures) result.retained.push({ code, failures, verified });
    const reasons = [];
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
