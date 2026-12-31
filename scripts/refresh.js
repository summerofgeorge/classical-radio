import fs from "node:fs";
import { Temporal } from "@js-temporal/polyfill";
import { collect, validate } from "./adapters.js";
import { pool } from "./http.js";
import { check } from "./check.js";
import { monitor } from "./monitor.js";
const get = (name, def) =>
  fs.existsSync("data/" + name + ".json")
    ? JSON.parse(fs.readFileSync("data/" + name + ".json"))
    : def;
const save = (name, data) => {
  const path = "data/" + name + ".json";
  fs.writeFileSync(path + ".tmp", JSON.stringify(data, null, 2) + "\n");
  fs.renameSync(path + ".tmp", path);
};
const stations = get("stations"),
  reviewed = get("reviewed"),
  sources = get("sources", {}),
  health = get("health", {});
const selected = stations.filter(
  (x) => process.argv.length === 2 || process.argv.slice(2).includes(x.id),
);
let ok = 0;
async function refresh(s) {
  const old = sources[s.id] || { rows: [] };
  try {
    const today = Temporal.Now.plainDateISO(s.zone).toString();
    const next = await collect(s, today);
    validate(next.rows, old.rows);
    if (s.adapter === "review") {
      const result = await monitor(s, reviewed[s.id], old.monitor);
      if (result) {
        next.monitor = result;
        console.log(s.code, "schedule monitor", result.status);
      }
    }
    sources[s.id] = next;
    ok++;
    console.log(s.code, next.rows.length);
  } catch (e) {
    console.error(s.code, e.message.slice(0, 120));
    sources[s.id] = {
      ...old,
      error: e.message.slice(0, 120),
      failures: (old.failures || 0) + 1,
    };
  }
}
await Promise.all([
  pool(
    selected.filter((s) => s.adapter === "cadence"),
    refresh,
    1,
  ),
  pool(
    selected.filter((s) => s.adapter !== "cadence"),
    refresh,
    2,
  ),
]);
if (!ok) throw Error("No successful refresh. Data retained.");
save(
  "sources",
  Object.fromEntries(
    stations.map((s) => [s.id, sources[s.id]]).filter((x) => x[1]),
  ),
);
if (process.env.HEAD_CHECK !== "skip") {
  const updated = await check(
    selected.filter(
      (s) =>
        !health[s.id] ||
        (s.adapter === "review" && !health[s.id].reviewChecked) ||
        Date.now() - Date.parse(health[s.id].checked) > 20 * 3600000,
    ),
  );
  save("health", { ...health, ...updated });
}
