import { chromium } from "playwright";
import { createRequire } from "node:module";
import fs from "node:fs";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url),
  d = JSON.parse(fs.readFileSync("dist/radio.json"));
const base = process.env.RADIO_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (process.platform === "win32"
      ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
      : undefined),
});
const issues = [],
  errors = [];
try {
  const p = await browser.newPage({
    timezoneId: "America/New_York",
    acceptDownloads: true,
  });
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => errors.push(e.message));
  let calls = 0;
  await p.route("**/*", async (route) => {
    const req = route.request();
    if (req.resourceType() === "media") {
      calls++;
      if (calls >= 3) return route.abort();
      const rate = 8000,
        n = rate * 50,
        b = Buffer.alloc(44 + n, 128);
      b.write("RIFF");
      b.writeUInt32LE(n + 36, 4);
      b.write("WAVEfmt ", 8);
      b.writeUInt32LE(16, 16);
      b.writeUInt16LE(1, 20);
      b.writeUInt16LE(1, 22);
      b.writeUInt32LE(rate, 24);
      b.writeUInt32LE(rate, 28);
      b.writeUInt16LE(1, 32);
      b.writeUInt16LE(8, 34);
      b.write("data", 36);
      b.writeUInt32LE(n, 40);
      return route.fulfill({ status: 200, contentType: "audio/wav", body: b });
    }
    if (!req.url().startsWith(base)) return route.abort();
    await route.continue();
  });
  const go = async (url) => {
    await p.goto(base + url);
    await p.locator("main h1").waitFor();
  };
  const click = async (sel) => p.locator(sel).first().click();
  const axe = async (name) => {
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const violations = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
          },
        })
      ).violations.map((v) => [
        v.id,
        v.nodes.length,
        v.nodes[0].target,
        v.nodes[0].failureSummary?.slice(0, 130),
      ]),
    );
    if (violations.length) issues.push([name, violations]);
    console.log(name, JSON.stringify(violations));
  };
  const noOverflow = async (label) => {
    const excess = await p.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    assert.ok(excess < 2, label + " overflows by " + excess);
  };
  await go("?when=now");
  assert.equal(calls, 0);
  await p.locator("#frontMap .school-pin").first().waitFor();
  assert.ok(
    await p.evaluate(
      () =>
        document.querySelector("#map").getBoundingClientRect().bottom <
        document.querySelector(".listing").getBoundingClientRect().top,
    ),
  );
  assert.ok(
    await p.evaluate(
      () =>
        new Set(
          [...document.querySelectorAll(".listing")].map(
            (el) => getComputedStyle(el).backgroundColor,
          ),
        ).size === 2,
    ),
  );
  assert.equal(await p.locator(".listing .Unknown").count(), 0);
  assert.equal(await p.locator("[data-key=zone]").inputValue(), "");
  await axe("home");
  await p.keyboard.press("Tab");
  assert.ok(
    await p.locator(".skip").evaluate((e) => e === document.activeElement),
  );
  await click("#install summary");
  assert.equal(await p.locator("#install[open] h2").count(), 2);
  await noOverflow("phone installation steps");
  await click("#install summary");
  await click('[data-do="togglemap"]');
  assert.equal(await p.locator("#map").count(), 0);
  await click('[data-do="togglemap"]');
  await go("?when=week");
  assert.deepEqual(
    await p.locator("[data-key=region] option").allTextContents(),
    ["All regions", "Northeast", "Midwest", "South", "West"],
  );
  assert.equal(await p.locator("[data-key=division] option").count(), 10);
  assert.equal(await p.locator("[data-do=focus]").count(), 1);
  await p.selectOption("[data-key=division]", "Pacific");
  assert.equal(await p.locator("[data-key=region]").inputValue(), "West");
  assert.equal(await p.locator("[data-key=state] option[value=GU]").count(), 0);
  assert.equal(await p.locator("[data-key=state] option[value=HI]").count(), 1);
  await p.selectOption("[data-key=region]", "Northeast");
  assert.equal(await p.locator("[data-key=division]").inputValue(), "");
  await p.selectOption("[data-key=division]", "Middle Atlantic");
  await p.selectOption("[data-key=state]", "NY");
  await p.fill("#q", "NYC");
  await p.locator('.school-pin[title^="WQXR"]').waitFor();
  await p.locator('.school-pin[title^="WKCR"]').waitFor();
  assert.match(await p.locator("#count").innerText(), /2 stations/);
  await p.reload();
  await p.locator('.school-pin[title^="WKCR"]').waitFor();
  assert.equal(
    await p.locator("[data-key=division]").inputValue(),
    "Middle Atlantic",
  );
  await click("[data-do=focus]");
  await go("?when=week&region=Great+Lakes");
  assert.equal(await p.locator("#q").inputValue(), "Great Lakes");
  await go("?when=week");
  assert.equal(
    await p.locator("[data-key=state] option[value]:not([value=''])").count(),
    53,
  );
  for (const [state, code] of Object.entries({
    DE: "WVUD",
    MS: "WMPN-HD2",
    NE: "KUCV",
    NH: "WCNH",
    ND: "KCND",
    RI: "WCRI",
    SD: "KUSD-HD2",
  })) {
    await p.selectOption("[data-key=state]", state);
    await p
      .locator('.school-pin[title^="' + code + '"]')
      .first()
      .waitFor();
    assert.ok((await p.locator("#results").innerText()).includes(code), state);
  }
  await go("?when=now&state=DE");
  if (!(await p.locator(".listing").count())) {
    await p.locator(".schedulePin").first().waitFor();
    await click("[data-do=areaWeek]");
    assert.match(await p.locator("#results").innerText(), /Fine Tuning/);
  }
  for (const [state, code] of [
    ["AK", "KLEF"],
    ["HI", "HPR2"],
    ["GU", "KPRG"],
    ["PR", "WIPR"],
  ]) {
    await go("?when=now");
    await p.selectOption("[data-key=state]", state);
    await p.locator('.mapSchedule [data-id="' + state + '"]').waitFor();
    await click("[data-do=areaWeek]");
    await p.locator(".listing").first().waitFor();
    assert.equal(new URL(p.url()).searchParams.get("state"), state);
    assert.ok((await p.locator("#results").innerText()).includes(code));
    assert.equal(await p.locator("[data-key=zone]").inputValue(), "");
    await go("?when=week");
  }
  await go("?when=week&station=kqac&origin=Local");
  const portland = p.locator('.school-pin[title*="Portland"]');
  await portland.waitFor();
  assert.equal(await portland.getAttribute("title"), "KQAC · Portland, OR");
  assert.equal(await p.locator(".school-pin.local").count(), 0);
  assert.doesNotMatch(
    await p.locator(".mapBar").innerText(),
    /station-produced|syndicated|other shows/i,
  );
  assert.ok((await p.locator(".listing .Local").count()) > 0);
  const pinColor = await portland.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  await go("?when=week&q=Puerto+Rico");
  await p.locator('.school-pin[title*="San Juan"]').waitFor();
  assert.match(await p.locator("#results").innerText(), /Allegro Driving Time/);
  await go("?when=week&q=Guam");
  await p.locator('.school-pin[title*="Mangilao"]').waitFor();
  assert.equal(
    await p
      .locator('.school-pin[title*="Mangilao"]')
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    pinColor,
  );
  assert.match(await p.locator("#results").innerText(), /Exploring Music/);
  await axe("Guam schedule");
  await go("?when=week");
  await p.locator("#browseSections .jump").last().click();
  assert.ok(await p.locator(".sectionBanner").first().isVisible());
  await click("[data-do=backlist]");
  await click("#browseSections .jump");
  await go("?when=week&q=KDFC");
  await p.locator('.school-pin[title*="San Francisco"]').waitFor();
  assert.ok((await p.locator(".listing .Regional").count()) > 0);
  await go("?when=now");
  await p.selectOption("[data-key=region]", "Midwest");
  await p.selectOption("[data-key=division]", "East North Central");
  await click("#local");
  assert.ok(
    (await p.locator(".listing").count()) ===
      (await p.locator(".listing .Local").count()),
  );
  let shared = p.url();
  assert.ok(shared.includes("origin=Local"));
  assert.ok(!new URL(shared).searchParams.has("zone"));
  await p.reload();
  await p.locator("#local").waitFor();
  assert.ok(await p.isChecked("#local"));
  await click("[data-id=week]");
  await p.fill("#q", "Cleveland");
  await p.locator(".listing").first().waitFor();
  await click(".listing .heart");
  await p.reload();
  await p.locator(".listing .heart[aria-pressed=true]").first().waitFor();
  await click(".listing .title");
  await p.locator("dialog[open]").waitFor();
  await click("dialog .heart");
  await p.keyboard.press("Escape");
  await click("[data-id=map]");
  await p.locator(".school-pin").first().waitFor();
  await click(".school-pin");
  await p.locator(".popup").waitFor();
  await p.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".leaflet-popup")).opacity ===
      "1",
  );
  await axe("map popup");
  await click(".popup .listen");
  await p.waitForFunction(() =>
    document.querySelector(".playing")?.innerText.includes("Playing"),
  );
  await click("[data-id=grid]");
  await p.locator(".gridScroll").waitFor();
  assert.equal(await p.locator("audio").evaluate((a) => a.paused), false);
  await click('[data-id="3"]');
  await click('[data-id="-3"]');
  await axe("guide");
  await click('header a[href="./stations.html"]');
  await p.fill("#directorySearch", "WDPR");
  await click(".directory .listen");
  await p.waitForFunction(() =>
    document.querySelector(".playing")?.innerText.includes("Playing"),
  );
  assert.equal(calls, 2);
  await click(".mute");
  assert.ok(await p.locator("audio").evaluate((a) => a.muted));
  await click("#player .listen");
  await click("#player .listen");
  await p
    .locator(".playing")
    .getByText(/unavailable/)
    .waitFor();
  await click("[data-do=stop]");
  await click(".directory .stationLink");
  await axe("station");
  await p.keyboard.press("Escape");
  await go("?when=tomorrow&favorites=1");
  await p.locator(".listing").first().waitFor();
  let [file] = await Promise.all([
    p.waitForEvent("download"),
    click("[data-do=ics]"),
  ]);
  assert.match(fs.readFileSync(await file.path(), "utf8"), /BEGIN:VEVENT/);
  await click('header a[href="./my-radio.html"]');
  await p.locator(".saved .chip").first().waitFor();
  await go("?when=week&genre=Sacred");
  assert.ok((await p.locator(".listing").count()) > 0);
  await go("?when=week&genre=Orchestras");
  assert.ok((await p.locator(".listing").count()) > 0);
  await go("?when=week");
  assert.ok((await p.locator(".listing summary").count()) > 0);
  await click("#group");
  assert.equal(await p.locator(".listing summary").count(), 0);
  await click("[data-id=custom]");
  await p.fill(
    "#custom",
    await p
      .locator("#custom")
      .inputValue()
      .then((x) => x.slice(0, 11) + "06:00"),
  );
  await p.locator("#custom").blur();
  const customLink = p.url();
  assert.ok(new URL(customLink).searchParams.has("instant"));
  const pacific = await browser.newPage({ timezoneId: "America/Los_Angeles" });
  await pacific.goto(customLink);
  assert.match(await pacific.locator("#custom").inputValue(), /T03:00$/);
  assert.equal(await pacific.locator("[data-key=zone]").inputValue(), "");
  await pacific.close();
  await p.selectOption("[data-key=zone]", "America/Phoenix");
  assert.match(p.url(), /Phoenix/);
  await click('header a[href="./support.html"]');
  assert.match(await p.locator("main h1").innerText(), /station you love/);
  assert.equal(
    await p
      .locator(".supportPage a[href*='utm_source=classicalradio']")
      .count(),
    2,
  );
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copiedNote = text;
        },
      },
    }),
  );
  await click("[data-do=copyNote]");
  assert.equal(
    await p.evaluate(() => window.copiedNote),
    await p.locator("#introNote").textContent(),
  );
  await click(".supportPage a[data-nav]");
  await p.locator("#count").waitFor();
  for (let path of [
    "about.html",
    "support.html",
    "methodology.html",
    "stations.html",
    "my-radio.html",
  ]) {
    await go(path);
    await axe(path);
  }
  for (let width of [320, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 835 });
    for (let path of [
      "?when=now",
      "?when=week",
      "grid.html?when=now",
      "stations.html",
      "methodology.html",
      "support.html",
      "map.html?when=now",
    ]) {
      await go(path);
      await noOverflow(width + path);
      if (width === 390 && path === "?when=now") {
        await click("[data-do=expand]");
        await click("[data-do=more]");
        await noOverflow("mobile expanded");
        await axe("mobile filters");
      }
      if (width < 721 && path.startsWith("grid"))
        assert.ok((await p.locator(".slot").count()) > 0);
    }
  }
  console.log(
    "35 layout checks, playback with silent fixture, URL, keyboard, calendar, filters, views and persistence passed",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
