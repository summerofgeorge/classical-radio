import robotsParser from "robots-parser";
import { setTimeout as delay } from "node:timers/promises";
const agent = "ClassicalRadioWatch",
  robots = new Map(),
  last = new Map();
async function get(url, method, pace = 1000, payload) {
  const u = new URL(url);
  if (u.protocol !== "https:" || u.username || u.password)
    throw Error("HTTPS required");
  await delay(Math.max(0, (last.get(u.host) || 0) + pace - Date.now()));
  last.set(u.host, Date.now());
  return fetch(url, {
    method,
    body: payload ? JSON.stringify(payload) : undefined,
    redirect: "manual",
    headers: {
      ...(payload ? { "content-type": "application/json" } : {}),
      "user-agent": agent + "/1.0 (+https://stringfestanalytics.com/contact)",
    },
    signal: AbortSignal.timeout(12500),
  });
}
async function rules(origin) {
  let u = origin + "/robots.txt",
    r = await get(u, "GET");
  for (let i = 0; i < 4 && r.status >= 300 && r.status < 400; i++)
    r = await get(new URL(r.headers.get("location"), r.url), "GET");
  if (!r.ok && ![404, 410].includes(r.status))
    throw Error("robots " + r.status);
  return robotsParser(u, r.ok ? await r.text() : "");
}
export async function request(url, method = "GET", remaining = 5, payload) {
  const u = new URL(url);
  if (!robots.has(u.origin)) robots.set(u.origin, rules(u.origin));
  const policy = await robots.get(u.origin);
  if (policy.isAllowed(u.href, agent) === false)
    throw Error("robots disallows");
  const r = await get(
    u,
    method,
    Math.max(1100, (policy.getCrawlDelay(agent) || 0) * 1000),
    payload,
  );
  if (
    remaining &&
    r.status >= 300 &&
    r.status < 400 &&
    r.headers.has("location")
  )
    return request(
      new URL(r.headers.get("location"), u),
      method,
      remaining - 1,
    );
  if (!r.ok) throw Error("HTTP " + r.status);
  if (method === "GET" && /audio|video/.test(r.headers.get("content-type"))) {
    await r.body.cancel();
    throw Error("Not a schedule");
  }
  return r;
}
export async function pool(items, fn, n = 6) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}
