import { createHash } from "node:crypto";
import { load } from "cheerio";
import { request } from "./http.js";

const indexes = {
  wpr: "https://www.wpr.org/find-your-station",
  kxpr: "https://www.capradio.org/schedule",
};
const textChecks = {
  klef: [
    [
      "Sacred Concert",
      /sacred concert sunday mornings?: (\d+(?::\d+)?[ap]m)\s*[-–]\s*(\d+(?::\d+)?[ap]m) alaska time/i,
      "7",
    ],
    [
      "From the Top",
      /from the top.{0,110}?sundays at (\d+(?::\d+)?[ap]m)\b/i,
      "7",
    ],
  ],
  wqed: [
    [
      "WQED-FM Morning Show with Jim Cunningham",
      /jim cunningham hosts the wqed-fm morning show weekday mornings from (\d+(?::\d+)?) to (\d+(?::\d+)?) a\.m\./i,
      "12345",
    ],
  ],
  kbyu: [
    [
      "Exploring Music",
      /exploring music weekdays at (\d+(?::\d+)?[ap]m)\b/i,
      "12345",
    ],
  ],
};

function time(t) {
  const m = t.match(/^(\d{1,2})(?::(\d\d))?([ap]m)?$/i);
  if (!m || +m[1] < 1 || +m[1] > 12 || +m[2] >= 60)
    throw Error("Unrecognized published hour");
  return (
    String((+m[1] % 12) + (/^pm$/i.test(m[3]) ? 12 : 0)).padStart(2, "0") +
    ":" +
    (m[2] || "00")
  );
}
export function changedHours(id, raw, rules) {
  const $ = load(raw);
  $("header,nav,script,style,footer,noscript,svg").remove();
  $("p,h1,h2,h3,h4,br,li").after(" ");
  const body = $("body").text().replace(/\s+/g, " ").trim();
  if (
    body.length < 50 ||
    /captcha|request is being verified|just a moment/i.test(body)
  )
    throw Error("Schedule page unavailable");
  const changed = [];
  for (const [name, pattern, days] of textChecks[id]) {
    const found = body.match(pattern);
    if (
      !found ||
      !rules.some(
        ([d, a, b, t]) =>
          t === name &&
          d === days &&
          a === time(found[1]) &&
          (!found[2] || b === time(found[2])),
      )
    )
      changed.push(name);
  }
  return changed;
}
export function gridLink(id, raw) {
  const $ = load(raw);
  const index = new URL(indexes[id]);
  const links = new Set();
  for (const link of $("a[href]").toArray()) {
    const href = $(link).attr("href");
    if (!/schedule.*\.pdf(?:[?#]|$)/i.test(href)) continue;
    const url = new URL(href, index);
    if (url.origin !== index.origin || url.username || url.password) continue;
    url.hash = "";
    links.add(url.href);
  }
  if (links.size !== 1) throw Error("Schedule PDF link missing or ambiguous");
  return [...links][0];
}
export async function inspect(s, review, fetchPage = request) {
  if (indexes[s.id]) {
    const index = await fetchPage(indexes[s.id]);
    const url = gridLink(s.id, await index.text());
    const response = await fetchPage(url);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.subarray(0, 5).toString() !== "%PDF-")
      throw Error("Schedule PDF unavailable");
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const same = url === review.pdf?.url && sha256 === review.pdf?.sha256;
    return { status: same ? "matched" : "changed", url, sha256 };
  }
  const page = await fetchPage(s.schedule);
  const changes = changedHours(s.id, await page.text(), review.rules);
  return changes.length
    ? { status: "changed", changes }
    : { status: "matched" };
}

// Preserve a change signal across outages. Neither a successful download nor
// matching a subset of the hours is sufficient to renew a review date.
export async function monitor(
  s,
  review,
  previous,
  now = Date.now(),
  fetchPage = request,
) {
  if (!indexes[s.id] && !textChecks[s.id]) return;
  if (
    previous &&
    previous.reviewed === review.checked &&
    now - Date.parse(previous.checked) < 20 * 3600000
  )
    return previous;
  const attempt = {
    checked: new Date(now).toISOString(),
    reviewed: review.checked,
  };
  try {
    return { ...attempt, ...(await inspect(s, review, fetchPage)) };
  } catch (e) {
    return {
      ...attempt,
      status: previous?.status === "changed" ? "changed" : "unavailable",
      error: e.message.slice(0, 100),
      failures: (previous?.failures || 0) + 1,
    };
  }
}
