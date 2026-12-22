// UI check for the Gaming Calendar, run against a production build:
//   npm run build && npx next start -p 3100
//   node scripts/gaming-calendar-ui-check.mjs
//
// Checks phone and desktop screens: the page loads with listings and no
// script errors, nothing spills off the side, search works, Near me works
// with and without location permission, and (once the app manifest is on
// the page) the calendar still opens offline. Screenshots go to
// UI_CHECK_OUT (default ./ui-check-shots) for a person to look at.
//
// Features that aren't on the page yet are skipped, not failed, so the
// same check works as the calendar grows.

import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.UI_CHECK_BASE_URL ?? "http://127.0.0.1:3100";
const OUT = process.env.UI_CHECK_OUT ?? "ui-check-shots";
const CALENDAR = `${BASE}/gaming-calendar`;
mkdirSync(OUT, { recursive: true });

const failures = [];
const notes = [];
function check(ok, message) {
  if (ok) notes.push(`ok    ${message}`);
  else failures.push(message);
}
function skip(message) {
  notes.push(`skip  ${message}`);
}

const VIEWPORTS = [
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: "desktop", viewport: { width: 1280, height: 900 } },
];

// Errors from Vercel's analytics script are expected off Vercel.
const ignorable = (text) => /_vercel\/(insights|speed-insights)/.test(text);

// Script crashes always count. Console errors count only for this site's
// own files while online: a third-party image or a request made offline
// failing is not a bug in the calendar.
function watchErrors(page, label, { offline = false } = {}) {
  page.on("pageerror", (err) => failures.push(`${label}: page error: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() !== "error" || offline) return;
    const where = msg.location()?.url ?? "";
    if (ignorable(msg.text()) || ignorable(where)) return;
    if (where && !where.startsWith(BASE)) return;
    failures.push(`${label}: console error: ${msg.text()}`);
  });
}

// Follow, Directions, Share, Image and Add to calendar sit behind each
// card's More button; this opens every card's extras.
async function openMore(page) {
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('button[aria-expanded="false"][aria-label^="More options for"]')) b.click();
  });
}

// Saved is a bottom tab on phones and a chip on wider screens.
function savedButton(page, isMobile, desktopName = /^My Week \(\d+\)$/) {
  return isMobile
    ? page.getByRole("navigation", { name: "Calendar sections" }).getByRole("button", { name: "Show saved" })
    : page.getByRole("button", { name: desktopName });
}

// Every calendar action opens as a panel over the calendar, from the dragon
// menu at the top. These open and close one.
function hubButton(page, name) {
  return page.getByRole("navigation", { name: "Calendar menu" }).getByRole("button", { name, exact: true });
}
async function openPanel(page, name) {
  await hubButton(page, name).click();
  await page.getByRole("dialog").last().waitFor({ timeout: 5000 });
}
async function closePanel(page) {
  await page.getByRole("dialog").last().getByRole("button", { name: "Close", exact: true }).click();
  await page.waitForTimeout(250);
}
async function openSearch(page) {
  if (!(await page.locator("#location-search").isVisible().catch(() => false))) await openPanel(page, "Find games near you");
}

async function loadCalendar(page, label) {
  const response = await page.goto(CALENDAR, { waitUntil: "networkidle" });
  check(response?.status() === 200, `${label}: calendar returns 200`);
  check(await page.locator("h1", { hasText: /gaming calendar/i }).count() > 0, `${label}: page heading shows`);
  check((await page.getByRole("navigation", { name: "Calendar menu" }).getByRole("button").count()) >= 6, `${label}: dragon menu shows its buttons`);
  const cards = await page.locator("main h3, h3").count();
  check(cards >= 5, `${label}: listings render (${cards} found)`);
  await openMore(page);
  const dirs = page.getByRole("link", { name: "Directions", exact: true });
  if ((await dirs.count()) > 0) {
    const href = (await dirs.first().getAttribute("href")) ?? "";
    check(href.startsWith("https://www.google.com/maps/dir/?api=1&destination="), `${label}: Directions opens Google Maps`);
    check((await page.locator('#calendar [role="img"][aria-label]').count()) > 5, `${label}: cards show their game-type badge`);
  } else {
    skip(`${label}: Directions buttons (not on the page yet)`);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 1, `${label}: nothing spills off the side (${overflow}px)`);
  // Phones: the dragon menu comes first, then today's games.
  if (label === "phone") {
    const hubBox = await page.getByRole("navigation", { name: "Calendar menu" }).boundingBox();
    const todayBox = await page.getByRole("heading", { level: 3, name: /^today/i }).first().boundingBox().catch(() => null);
    check(Boolean(hubBox && todayBox && hubBox.y < todayBox.y), `${label}: dragon menu sits above today's games`);
    const current = page.getByRole("region", { name: "Current view" });
    check((await current.count()) === 0, `${label}: no top bar while the calendar bar is on screen`);
    await page.evaluate(() => document.getElementById("calendar-results")?.scrollIntoView({ behavior: "instant" }));
    await page.evaluate(() => window.scrollBy(0, 600));
    await page.waitForTimeout(400);
    check((await current.count()) > 0 && (await current.isVisible()), `${label}: top bar shows once the calendar bar scrolls away`);
    if ((await current.count()) > 0) {
      await current.getByRole("button", { name: "Open filters" }).click();
      await page.waitForTimeout(500);
      check(await page.locator("#calendar-filters").isVisible(), `${label}: top bar Filters button opens the filters`);
      await closePanel(page);
      check(!(await page.locator("#calendar-filters").isVisible()), `${label}: Close puts the filters away`);
      // A jump to the results leaves room for the bar.
      await page.evaluate(() => document.getElementById("calendar-results")?.scrollIntoView({ behavior: "instant" }));
      await page.waitForTimeout(400);
      const resultsTop = await page.evaluate(() => document.getElementById("calendar-results")?.getBoundingClientRect().top ?? 0);
      const barBottom = (await current.count()) ? ((await current.boundingBox())?.height ?? 0) : 0;
      check(resultsTop >= barBottom - 1, `${label}: top bar doesn't cover the results heading`);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const bar = page.getByRole("navigation", { name: "Calendar sections" });
    if ((await bar.count()) > 0) {
      const barBox = await bar.boundingBox();
      const vh = page.viewportSize()?.height ?? 0;
      check(Boolean(barBox && Math.abs(barBox.y + barBox.height - vh) <= 2), `${label}: tab bar sits at the bottom of the screen`);
      // Scrolled to the very end, the footer's last line clears the bar.
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      await page.waitForTimeout(300);
      const footerBottom = await page.evaluate(() => {
        const f = document.querySelector("footer");
        // Bottom of the footer's content, above its own bottom padding.
        return f ? f.getBoundingClientRect().bottom - parseFloat(getComputedStyle(f).paddingBottom) : null;
      });
      const barTop = (await bar.boundingBox())?.y ?? 0;
      if (footerBottom != null) check(footerBottom <= barTop + 1, `${label}: tab bar doesn't cover the footer`);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await bar.getByRole("button", { name: "Show today" }).click();
      await page.getByRole("heading", { level: 2, name: /^today$/i }).first().waitFor({ timeout: 5000 }).catch(() => {});
      check((await page.getByRole("heading", { level: 2, name: /^today$/i }).count()) > 0, `${label}: Today tab opens today's games`);
      await bar.getByRole("button", { name: "Show week" }).click();
      await page.waitForTimeout(300);
      check((await page.getByRole("heading", { level: 2, name: /^today$/i }).count()) === 0, `${label}: Week tab goes back to the week`);
      await bar.getByRole("button", { name: "Show map" }).click();
      await page.waitForTimeout(400);
      check(await page.locator("#calendar-map").isVisible(), `${label}: Map tab opens the map over the calendar`);
      await page.goBack();
      await page.waitForTimeout(400);
      check(
        (await page.locator("#calendar-map").count()) === 0 && page.url().includes("/gaming-calendar"),
        `${label}: the phone's back button closes a panel and stays on the calendar`,
      );
    } else {
      skip(`${label}: tab bar (not on the page yet)`);
    }
  }
}

const browser = await chromium.launch();
// The opening dragon screen shows once per visit. Most checks start past it;
// one check below opens a fresh visit to see it.
const freshContext = browser.newContext.bind(browser);
browser.newContext = async (options) => {
  const context = await freshContext(options);
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem("conington-calendar-splash", "1");
      localStorage.setItem("conington-calendar-quiz", "1");
    } catch {}
  });
  return context;
};
try {
  for (const vp of VIEWPORTS) {
    const label = vp.name;

    // Plain load, search, and filters.
    const ctx = await browser.newContext({ ...vp });
    const page = await ctx.newPage();
    watchErrors(page, label);
    // The town search looks places up on OpenStreetMap. Answer that here so
    // a slow or rate-limited outside service can't fail the check.
    await page.route("**/api/geocode*", (route) =>
      route.fulfill({ json: { found: true, lat: 39.1031, lng: -84.512 } }),
    );
    await loadCalendar(page, label);
    await page.screenshot({ path: `${OUT}/${label}-top.png`, fullPage: false });

    await openSearch(page);
    await page.fill("#location-search", "Cincinnati, OH");
    await page.getByRole("dialog").locator("form button[type=submit]").first().click();
    await page
      .getByText(/within \d+ miles of Cincinnati/i)
      .first()
      .waitFor({ timeout: 15000 })
      .then(() => check(true, `${label}: search by town updates the results`))
      .catch(() => check(false, `${label}: search by town updates the results`));

    const ongoing = page.getByRole("heading", { name: /check their calendar/i });
    if (await ongoing.count()) {
      check(await ongoing.isVisible(), `${label}: no-fixed-day listings show under Check their calendar`);
    } else {
      skip(`${label}: Check their calendar list (not on the page yet)`);
    }

    const filtersButton = page.getByRole("button", { name: /^filters/i }).first();
    check(!(await page.locator("#calendar-filters").isVisible()), `${label}: filters start put away`);
    await filtersButton.click();
    check(await page.locator("#calendar-filters").isVisible(), `${label}: Filters button opens them over the calendar`);
    await page.screenshot({ path: `${OUT}/${label}-calendar.png` });
    await closePanel(page);
    await ctx.close();

    // A nearby town typed with a stray space (tester report: "Cynthiana , KY"),
    // after Near me failed because the phone's location was off.
    const cyn = await browser.newContext({ ...vp });
    const tp2 = await cyn.newPage();
    watchErrors(tp2, `${label} nearby town`);
    let asked = "";
    await tp2.route("**/api/geocode*", (route) => {
      asked = new URL(route.request().url()).searchParams.get("location") ?? "";
      return route.fulfill({ json: { found: true, lat: 38.3903, lng: -84.2941 } });
    });
    await tp2.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_ok, fail) => fail({ code: 1, PERMISSION_DENIED: 1 });
    });
    await tp2.goto(CALENDAR, { waitUntil: "networkidle" });
    await openSearch(tp2);
    await tp2.getByRole("dialog").getByRole("button", { name: "Near me", exact: true }).click();
    check(await tp2.getByText(/Location is turned off for this site/).isVisible(), `${label}: Near me with location off says to type a town`);
    await tp2.fill("#location-search", "Cynthiana , KY");
    check((await tp2.getByText(/Location is turned off for this site/).count()) === 0, `${label}: typing a town clears the Near me message`);
    await tp2.getByRole("dialog").locator("form button[type=submit]").first().click();
    await tp2.getByText(/within \d+ miles of Cynthiana, KY/i).first().waitFor({ timeout: 15000 }).catch(() => {});
    check(asked === "Cynthiana, KY", `${label}: a stray space before the comma is cleaned up (${asked})`);
    check(await tp2.getByText(/within \d+ miles of Cynthiana, KY/i).first().isVisible(), `${label}: Cynthiana, KY shows the local calendar`);
    check((await tp2.getByText("Data Not Available Yet").count()) === 0 || !(await tp2.getByText("Data Not Available Yet").isVisible()), `${label}: Cynthiana is a covered area`);
    await tp2.waitForTimeout(1200);
    const resTop = await tp2.evaluate(() => document.getElementById("calendar-results")?.getBoundingClientRect().top ?? 9999);
    check(resTop < (vp.viewport?.height ?? 800) * 0.6, `${label}: Search takes you to the results (${Math.round(resTop)}px)`);
    await tp2.screenshot({ path: `${OUT}/${label}-cynthiana.png` });
    await cyn.close();

    // A place we don't cover yet: plain message and the closest covered area.
    const far = await browser.newContext({ ...vp });
    const fp = await far.newPage();
    watchErrors(fp, `${label} uncovered`);
    await fp.route("**/api/geocode*", (route) =>
      route.fulfill({ json: { found: true, lat: 41.8781, lng: -87.6298 } }),
    );
    await fp.goto(CALENDAR, { waitUntil: "networkidle" });
    await openSearch(fp);
    await fp.fill("#location-search", "Chicago, IL");
    await fp.getByRole("button", { name: "Search", exact: true }).click();
    await fp
      .getByText(/data not available yet/i)
      .first()
      .waitFor({ timeout: 15000 })
      .then(() => check(true, `${label}: an uncovered city says so plainly`))
      .catch(() => check(false, `${label}: an uncovered city says so plainly`));
    if (await fp.getByText(/closest area we cover/i).count()) {
      check(true, `${label}: uncovered city points to the closest covered area`);
    } else {
      skip(`${label}: closest covered area (not on the page yet)`);
    }
    await openPanel(fp, "Month");
    check((await fp.getByRole("dialog", { name: "Not covered yet" }).count()) === 1, `${label}: Month in an uncovered area says it isn't covered, not the last area's games`);
    await closePanel(fp);
    await openPanel(fp, "Conventions");
    check((await fp.getByRole("dialog", { name: "Conventions" }).getByText(/haven.t researched/i).count()) === 1, `${label}: Conventions in an uncovered area says so`);
    await closePanel(fp);
    await fp.screenshot({ path: `${OUT}/${label}-uncovered.png` });
    await far.close();

    // Opened on an uncovered city, then switched to a covered one: the map
    // was built while hidden and must still size itself and show its pins.
    const hid = await browser.newContext({ ...vp });
    const hp = await hid.newPage();
    watchErrors(hp, `${label} hidden map`);
    await hp.goto(`${CALENDAR}?loc=Chicago%2C%20IL&lat=41.8781&lng=-87.6298`, { waitUntil: "networkidle" });
    const showNearest = hp.getByRole("button", { name: /^show /i }).first();
    if ((await showNearest.count()) > 0 && (await showNearest.isVisible())) {
      await hp.route("**/api/geocode*", (route) =>
        route.fulfill({ json: { found: true, lat: 39.7684, lng: -86.1581 } }),
      );
      await showNearest.click();
      await hp.waitForTimeout(800);
      await openPanel(hp, "Map");
      await hp.waitForTimeout(2500);
      const ok = await hp.evaluate(() => {
        const box = document.querySelector("#calendar-map .leaflet-container")?.getBoundingClientRect();
        if (!box || box.width < 100) return false;
        const pins = [...document.querySelectorAll("#calendar-map path.leaflet-interactive")];
        const inside = pins.filter((p) => {
          const r = p.getBoundingClientRect();
          return r.left >= box.left - 2 && r.right <= box.right + 2 && r.top >= box.top - 2 && r.bottom <= box.bottom + 2;
        });
        return pins.length > 0 && inside.length >= Math.ceil(pins.length / 2);
      });
      check(ok, `${label}: map opened after switching cities shows its pins`);
    } else {
      skip(`${label}: hidden map (no closest-area button)`);
    }
    await hid.close();

    // Near me, with location allowed and refused.
    const nearMeProbe = await browser.newContext({ ...vp });
    const probe = await nearMeProbe.newPage();
    await probe.goto(CALENDAR, { waitUntil: "networkidle" });
    await openSearch(probe);
    const hasNearMe = (await probe.getByRole("button", { name: /near me/i }).count()) > 0;
    await nearMeProbe.close();
    if (hasNearMe) {
      const allowed = await browser.newContext({
        ...vp,
        permissions: ["geolocation"],
        geolocation: { latitude: 39.1031, longitude: -84.512 },
      });
      const p = await allowed.newPage();
      watchErrors(p, `${label} near-me`);
      await p.goto(CALENDAR, { waitUntil: "networkidle" });
      await openSearch(p);
      await p.getByRole("button", { name: /near me/i }).click();
      await p
        .getByText(/of your location/i)
        .first()
        .waitFor({ timeout: 10000 })
        .then(() => check(true, `${label}: Near me uses the device location`))
        .catch(() => check(false, `${label}: Near me uses the device location`));
      check((await p.getByText(/mi away/).count()) > 0, `${label}: listings show miles away`);
      await allowed.close();

      const refused = await browser.newContext({ ...vp, permissions: [] });
      const r = await refused.newPage();
      watchErrors(r, `${label} no-location`);
      await r.goto(CALENDAR, { waitUntil: "networkidle" });
      await openSearch(r);
      await r.getByRole("button", { name: /near me/i }).click();
      await r
        .getByRole("alert")
        .filter({ hasText: /location/i })
        .first()
        .waitFor({ timeout: 15000 })
        .then(() => check(true, `${label}: refused location shows a plain message`))
        .catch(() => check(false, `${label}: refused location shows a plain message`));
      await r.screenshot({ path: `${OUT}/${label}-no-location.png` });
      await refused.close();
    } else {
      skip(`${label}: Near me (not on the page yet)`);
    }

    // Save, Add to calendar, Share, and filters kept in the link.
    const sv = await browser.newContext({ ...vp, permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true });
    const sp = await sv.newPage();
    watchErrors(sp, `${label} saved`);
    await sp.goto(CALENDAR, { waitUntil: "networkidle" });
    const saveButtons = sp.getByRole("button", { name: "Save", exact: true });
    if ((await saveButtons.count()) > 0) {
      await saveButtons.first().click();
      const savedToggle = savedButton(sp, vp.isMobile);
      check((await savedToggle.textContent())?.includes("(1)"), `${label}: Save adds to the Saved count`);
      await sp.reload({ waitUntil: "networkidle" });
      check((await savedToggle.textContent())?.includes("(1)"), `${label}: saved listings survive a reload`);
      await savedToggle.click();
      check((await sp.getByRole("dialog").getByRole("heading", { level: 2, name: /^my week/i }).count()) > 0, `${label}: My Week opens over the calendar and lists them`);
      check(/[?&]saved=1/.test(sp.url()), `${label}: Saved view is in the link`);
      await sp.screenshot({ path: `${OUT}/${label}-saved.png` });

      const addButton = sp.getByRole("button", { name: /add to calendar/i }).first();
      await sp.goto(CALENDAR, { waitUntil: "networkidle" });
      await openMore(sp);
      if (await addButton.count()) {
        const [download] = await Promise.all([sp.waitForEvent("download"), addButton.click()]);
        const body = await (await download.createReadStream()).toArray();
        const text = Buffer.concat(body).toString("utf8");
        check(download.suggestedFilename().endsWith(".ics") && /BEGIN:VEVENT[\s\S]*DTSTART/.test(text), `${label}: Add to calendar downloads a calendar file`);
      } else {
        skip(`${label}: Add to calendar (no dated listing showing)`);
      }

      const game = sp.locator("#game-type-filter");
      await sp.getByRole("button", { name: /^filters/i }).first().click();
      await game.selectOption("board");
      await sp.waitForURL(/[?&]game=board/);
      await sp.reload({ waitUntil: "networkidle" });
      await sp.getByRole("button", { name: /^filters/i }).first().click();
      check((await game.inputValue()) === "board", `${label}: a shared link keeps its filters`);

      const firstId = await sp.evaluate(() => {
        const ids = JSON.parse(localStorage.getItem("conington-calendar-saved") || "[]");
        return ids[0];
      });
      await sp.goto(`${CALENDAR}?listing=${encodeURIComponent(firstId)}`, { waitUntil: "networkidle" });
      check((await sp.getByText(/shared with you/i).count()) > 0, `${label}: a shared listing link shows that listing`);
      await sp.screenshot({ path: `${OUT}/${label}-shared-listing.png` });
    } else {
      skip(`${label}: Save, Add to calendar, Share (not on the page yet)`);
    }
    await sv.close();

    // Follow a store or group: all of its nights show under Saved, kept on this device.
    const fv = await browser.newContext({ ...vp });
    const flp = await fv.newPage();
    watchErrors(flp, `${label} follow`);
    await flp.goto(CALENDAR, { waitUntil: "networkidle" });
    await openMore(flp);
    const followButtons = flp.getByRole("button", { name: /^Follow / });
    if ((await followButtons.count()) > 0) {
      const capstone = flp.getByRole("button", { name: "Follow Capstone Games" });
      const target = (await capstone.count()) > 0 ? capstone.first() : followButtons.first();
      const hostName = ((await target.getAttribute("aria-label")) ?? "").replace(/^Follow /, "");
      await target.click();
      check((await target.getAttribute("aria-pressed")) === "true", `${label}: Follow turns on`);
      check((await flp.getByRole("button", { name: `Follow ${hostName}`, pressed: true }).count()) >= 1, `${label}: every card from ${hostName} shows Following`);
      await flp.reload({ waitUntil: "networkidle" });
      const savedToggle = savedButton(flp, vp.isMobile);
      const count = Number(((await savedToggle.textContent()) ?? "").match(/\d+/)?.[0] ?? 0);
      check(count >= 1, `${label}: followed nights count under Saved (${count})`);
      await savedToggle.click();
      check((await flp.getByText(/saved and followed/i).count()) > 0, `${label}: Saved view shows followed nights`);
      check((await flp.getByText(`Following ${hostName}`).count()) > 0, `${label}: Saved view names who you follow`);
      await flp.screenshot({ path: `${OUT}/${label}-following.png` });
      if (label === "phone" && (await capstone.count()) > 0) check(count >= 2, `${label}: following a store keeps all of its nights (${count})`);
    } else {
      skip(`${label}: Follow (not on the page yet)`);
    }
    await fv.close();

    // Spotlights: themed picks for the week, each opening its view below.
    const spCtx = await browser.newContext({ ...vp });
    const spPage = await spCtx.newPage();
    watchErrors(spPage, `${label} spotlights`);
    await spPage.goto(CALENDAR, { waitUntil: "networkidle" });
    const spotHeading = spPage.getByRole("heading", { name: /spotlights this week/i });
    if ((await spotHeading.count()) > 0) {
      const tiles = spPage.locator('section[aria-labelledby="spotlights-heading"] > ul > li');
      check((await tiles.count()) >= 2, `${label}: spotlights show at least two themes (${await tiles.count()})`);
      const newTile = tiles.filter({ has: spPage.getByRole("heading", { name: /new players welcome/i }) });
      if (await newTile.count()) {
        await newTile.getByRole("button").click();
        await spPage.waitForURL(/[?&]new=1/, { timeout: 5000 }).catch(() => {});
        check(/[?&]new=1/.test(spPage.url()), `${label}: New players spotlight turns on that filter`);
      }
      const bigTile = tiles.filter({ has: spPage.getByRole("heading", { name: /conventions and big events/i }) });
      if (await bigTile.count()) {
        await bigTile.getByRole("button").click();
        await spPage.waitForTimeout(400);
        check(await spPage.getByRole("dialog").locator("#calendar-conventions").isVisible().catch(() => false), `${label}: Big events spotlight opens the conventions`);
        await closePanel(spPage);
      }
      await spPage.screenshot({ path: `${OUT}/${label}-spotlights.png` });
    } else {
      check(false, `${label}: spotlights show`);
    }
    await spPage.goto(`${CALENDAR}?kids=1`, { waitUntil: "networkidle" });
    check(/\(1 on\)/.test((await spPage.getByRole("button", { name: /^filters/i }).first().textContent()) ?? ""), `${label}: Filters button says one filter is on`);
    await spPage.getByRole("button", { name: /^filters/i }).first().click();
    check((await spPage.getByRole("button", { name: "Kids and families", pressed: true }).count()) > 0, `${label}: a kids=1 link opens with Kids and families on`);
    await spCtx.close();
    // The main screen keeps a small map and the swipe row of conventions.
    const mainCtx = await browser.newContext({ ...vp });
    const mainPage = await mainCtx.newPage();
    await mainPage.goto(CALENDAR, { waitUntil: "networkidle" });
    const preview = mainPage.getByRole("region", { name: "Map preview" });
    check(await preview.isVisible(), `${label}: a small map shows on the main screen`);
    const row = mainPage.getByRole("list", { name: "Conventions, swipe for more" });
    check(await row.isVisible(), `${label}: the convention swipe row shows on the main screen`);
    check(/CONington 2027/.test((await row.locator("li").first().locator("img").getAttribute("alt")) ?? ""), `${label}: CONington 2027 is the first convention card, shown as its banner art`);
    await mainPage.screenshot({ path: `${OUT}/${label}-main-map-cons.png` });
    await mainPage.getByRole("button", { name: "Open the map" }).click();
    check(await mainPage.getByRole("dialog", { name: "Map" }).isVisible(), `${label}: tapping the small map opens the full map`);
    await closePanel(mainPage);
    await mainPage.getByRole("button", { name: /^See all \d+ conventions$/ }).click();
    check(await mainPage.getByRole("dialog", { name: "Conventions" }).isVisible(), `${label}: See all opens the conventions panel`);
    await mainCtx.close();

    // The dragon guide: empty states, the empty My Week, and the map pin.
    const dgCtx = await browser.newContext({ ...vp });
    const dg = await dgCtx.newPage();
    watchErrors(dg, `${label} dragon guide`);
    await dg.goto(`${CALENDAR}?today=1&game=cosplay&kids=1&new=1`, { waitUntil: "networkidle" });
    const noToday = dg.getByText("No games today. Start one?", { exact: true });
    check(await noToday.isVisible(), `${label}: an empty Today shows the dragon with "No games today. Start one?"`);
    await dg.getByRole("button", { name: "Add your game night" }).click();
    check(await dg.getByRole("dialog", { name: "Add an event" }).isVisible(), `${label}: the dragon's Add your game night opens the add panel`);
    await closePanel(dg);
    await dg.goto(`${CALENDAR}?game=cosplay&kids=1&new=1`, { waitUntil: "networkidle" });
    check(await dg.getByText("Nothing matches", { exact: true }).isVisible(), `${label}: a week with no matches shows the dragon`);
    await dg.screenshot({ path: `${OUT}/${label}-dragon-empty.png` });
    await dg.locator("#calendar-results").getByRole("button", { name: "Clear filters" }).click();
    await dg.waitForTimeout(300);
    check(!/[?&](game|kids|new)=/.test(dg.url()), `${label}: the dragon's Clear filters clears them`);
    await openPanel(dg, "My Week");
    check(await dg.getByText("Your week is empty", { exact: true }).isVisible(), `${label}: an empty My Week shows the dragon`);
    await closePanel(dg);
    await openPanel(dg, "Map");
    await dg.waitForTimeout(800);
    check((await dg.getByRole("dialog", { name: "Map" }).locator(".leaflet-marker-pane img").count()) === 0, `${label}: no dragon on the map, only the pins`);
    await dgCtx.close();

    // Card buttons never sit on top of the card's own text (convention cards).
    const ovCtx = await browser.newContext({ ...vp });
    const ovPage = await ovCtx.newPage();
    await ovPage.goto(CALENDAR, { waitUntil: "networkidle" });
    await openPanel(ovPage, "Conventions");
    const overlaps = await ovPage.evaluate(() => {
      const bad = [];
      const box = document.getElementById("calendar-conventions");
      if (!box || box.querySelectorAll("a").length === 0) return ["no convention cards found"];
      for (const card of box.querySelectorAll("a")) {
        const actions = card.parentElement?.querySelector("button")?.closest("div.flex");
        if (!actions) continue;
        const a = actions.getBoundingClientRect();
        for (const p of card.querySelectorAll("p, h3")) {
          const r = p.getBoundingClientRect();
          if (r.height > 0 && r.bottom > a.top + 1 && r.top < a.bottom - 1) bad.push(card.textContent.slice(0, 30));
        }
      }
      return bad;
    });
    check(overlaps.length === 0, `${label}: convention card buttons don't cover their text${overlaps.length ? ` (${overlaps[0]})` : ""}`);
    await closePanel(ovPage);
    // A site link inside a panel goes to that page and stays there.
    await openPanel(ovPage, "Conventions");
    const inner = ovPage.getByRole("dialog").locator('a[href^="/"]').first();
    if (await inner.count()) {
      const target = new URL((await inner.getAttribute("href")) ?? "/", BASE).pathname;
      await inner.click();
      await ovPage.waitForURL((u) => u.pathname === target, { timeout: 8000 }).catch(() => {});
      await ovPage.waitForTimeout(800);
      check(new URL(ovPage.url()).pathname === target, `${label}: a link inside a panel stays on its page (${new URL(ovPage.url()).pathname})`);
      await ovPage.goto(CALENDAR, { waitUntil: "networkidle" });
    } else {
      skip(`${label}: link inside a panel (no site link in Conventions)`);
    }
    const heading = (await ovPage.locator("h1").first().textContent()) ?? "";
    check(/CONington/.test(heading) && /gaming calendar/i.test(heading), `${label}: the dragon menu says CONington Gaming Calendar`);
    await ovCtx.close();

    // Store and group pages, linked from cards.
    const hgCtx = await browser.newContext({ ...vp });
    const hgPage = await hgCtx.newPage();
    watchErrors(hgPage, `${label} group page`);
    await hgPage.goto(CALENDAR, { waitUntil: "networkidle" });
    // "All 3 from Capstone Games" waits behind a card's More button.
    const capMore = hgPage.getByRole("button", { name: /^More options for Capstone Games/i }).first();
    if (await capMore.count()) await capMore.click();
    const moreLink = hgPage.getByRole("link", { name: /^All \d+ from Capstone Games/i }).first();
    if (await moreLink.count()) {
      await moreLink.click();
      await hgPage.waitForURL(/\/gaming-calendar\/group\/capstone-games/, { timeout: 10000 }).catch(() => {});
      check(/\/gaming-calendar\/group\/capstone-games$/.test(new URL(hgPage.url()).pathname), `${label}: card links to the store's page`);
      check((await hgPage.getByRole("heading", { level: 1, name: /capstone games/i }).count()) > 0, `${label}: store page names the store`);
      check((await hgPage.locator("h3").count()) >= 2, `${label}: store page lists its nights`);
      check((await hgPage.getByText(/not by CONington/i).count()) > 0, `${label}: store page says it isn't CONington's event`);
      const follow = hgPage.getByRole("button", { name: "Follow Capstone Games" }).first();
      await follow.click();
      check((await follow.getAttribute("aria-pressed")) === "true", `${label}: Follow works on the store page`);
    } else {
      check(false, `${label}: cards link to their store's page`);
    }
    const missing = await hgCtx.request.get(`${BASE}/gaming-calendar/group/no-such-group-here`);
    check(missing.status() === 404, `${label}: unknown store page is a 404 (${missing.status()})`);
    await hgCtx.close();

    // Narrow phones: no button or heading text runs out of its box.
    if (vp.isMobile) {
      for (const width of [360, 412]) {
        const nCtx = await browser.newContext({ ...vp, viewport: { width, height: 800 } });
        const nPage = await nCtx.newPage();
        await nPage.goto(CALENDAR, { waitUntil: "networkidle" });
        await nPage.waitForTimeout(500);
        const cardButtons = await nPage.evaluate(() => {
          const more = [...document.querySelectorAll('#calendar-results button[aria-label^="More options for"]')].find((b) => b.offsetParent !== null);
          const card = more?.closest(".group");
          return card ? [...card.querySelectorAll("button, a[href^='/api'], a[href*='maps']")].filter((el) => el.offsetParent !== null).length : -1;
        });
        const kinds = await nPage.evaluate(() => new Set([...document.querySelectorAll('#calendar [role="img"][aria-label]')].map((el) => el.getAttribute("aria-label"))).size);
        check(kinds >= 3, `${label} ${width}px: cards use a different badge per game type (${kinds} kinds)`);
        check(cardButtons > 0 && cardButtons <= 4, `${label} ${width}px: a card shows Save, one main action and More (${cardButtons} buttons)`);
        await openMore(nPage);
        const clipped = await nPage.evaluate(() =>
          [...document.querySelectorAll('#calendar button, #calendar a, #calendar h2, #calendar h3, nav[aria-label="Calendar sections"] button, nav[aria-label="Calendar menu"] button')]
            .filter((el) => el.offsetParent !== null && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
            .filter((el) => !el.closest(".leaflet-container") && getComputedStyle(el).overflowX !== "auto")
            .map((el) => (el.textContent ?? "").trim().slice(0, 30)),
        );
        check(clipped.length === 0, `${label} ${width}px: no clipped button or heading text${clipped.length ? ` (${clipped.slice(0, 3).join(" | ")})` : ""}`);
        const weekWraps = await nPage.evaluate(() => {
          const h = [...document.querySelectorAll("h2")].find((e) => /^[A-Z]{3} \d+ [-–] /i.test(e.textContent ?? ""));
          return h ? Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)) : 0;
        });
        check(weekWraps <= 1, `${label} ${width}px: week heading fits on one line (${weekWraps} lines)`);
        await nCtx.close();
      }
    }

    // Anonymous "planning to go" counts (the API is answered here; it needs Redis).
    const goCtx = await browser.newContext({ ...vp });
    const goPage = await goCtx.newPage();
    watchErrors(goPage, `${label} going`);
    let deviceInUrl = false;
    let posted = null;
    await goPage.route("**/api/calendar-going*", async (route) => {
      const req = route.request();
      if (/[0-9a-f]{32}/.test(req.url())) deviceInUrl = true;
      if (req.method() === "POST") {
        posted = req.postDataJSON();
        return route.fulfill({ json: { count: 3, going: true } });
      }
      const keys = (new URL(req.url()).searchParams.get("k") ?? "").split(",").filter(Boolean);
      return route.fulfill({ json: { counts: Object.fromEntries(keys.map((k) => [k, 2])), mine: [] } });
    });
    await goPage.goto(CALENDAR, { waitUntil: "networkidle" });
    const goingButtons = goPage.getByRole("button", { name: /^i'm going/i });
    await goingButtons.first().waitFor({ timeout: 8000 }).catch(() => {});
    if ((await goingButtons.count()) > 0) {
      check(/\(2\)/.test((await goingButtons.first().textContent()) ?? ""), `${label}: cards show how many plan to go`);
      await goingButtons.first().click();
      const mine = goPage.getByRole("button", { name: /^you're going \(3\)/i });
      await mine.first().waitFor({ timeout: 5000 }).catch(() => {});
      check((await mine.count()) > 0, `${label}: I'm going counts the tap`);
      check(Boolean(posted && /^[0-9a-f]{32}$/.test(posted.device) && /^\d{4}-\d{2}-\d{2}$/.test(posted.date)), `${label}: the tap sends only a random phone id and the night`);
      const hostNote = goPage.getByRole("status").filter({ hasText: /check with the host/i });
      check(await hostNote.first().waitFor({ timeout: 2000 }).then(() => true, () => false), `${label}: going note says to check with the host`);
      check(!deviceInUrl, `${label}: phone id never goes in a URL`);
    } else {
      check(false, `${label}: I'm going buttons show`);
    }
    await goCtx.close();

    // Counts down (no Redis here): no button, no errors.
    const downCtx = await browser.newContext({ ...vp });
    const downPage = await downCtx.newPage();
    watchErrors(downPage, `${label} going down`);
    await downPage.goto(CALENDAR, { waitUntil: "networkidle" });
    await downPage.waitForTimeout(500);
    check((await downPage.getByRole("button", { name: /^i'm going/i }).count()) === 0, `${label}: no going button while counts are down`);
    await downCtx.close();

    // Last checked dates and the fix-or-claim form (never submitted here).
    const ck = await browser.newContext({ ...vp });
    const cp = await ck.newPage();
    watchErrors(cp, `${label} claim`);
    await cp.goto(CALENDAR, { waitUntil: "networkidle" });
    const claimHeading = cp.getByRole("heading", { name: /fix or claim/i });
    if ((await claimHeading.count()) > 0) {
      check((await cp.getByText(/^checked [a-z]{3} \d{4}$|live from their calendar/i).count()) > 0, `${label}: listings say when they were last checked`);
      const options = await cp.locator("#claim-listing-names option").count();
      check(options > 50, `${label}: fix-or-claim form lists the listings (${options})`);
      // Add an event opens its form over the calendar, and an #add-listing link does too.
      await openPanel(cp, "Add an event");
      check((await cp.getByRole("dialog").locator("form").count()) === 1, `${label}: Add an event opens the add form over the calendar`);
      await closePanel(cp);
      check((await cp.getByRole("dialog").count()) === 0, `${label}: Close puts the add form away`);
      const hashPage = await ck.newPage();
      await hashPage.goto(`${CALENDAR}#add-listing`, { waitUntil: "networkidle" });
      check((await hashPage.getByRole("dialog", { name: "Add an event" }).count()) === 1, `${label}: an #add-listing link opens the add form`);
      await hashPage.close();
      await claimHeading.click();
      const photo = cp.locator('input[name="Photo link"]');
      if ((await photo.count()) > 0) {
        check((await cp.locator('input[name="Photo permission"]').count()) === 0, `${label}: photo permission box waits for a photo link`);
        await photo.fill("https://example.com/our-space.jpg");
        check((await cp.locator('input[name="Photo permission"][required]').count()) === 1, `${label}: a photo link asks for permission`);
        await photo.fill("");
      } else {
        skip(`${label}: photo link (not on the form yet)`);
      }
      await claimHeading.scrollIntoViewIfNeeded();
      await cp.screenshot({ path: `${OUT}/${label}-claim.png` });
    } else {
      skip(`${label}: last checked and fix-or-claim (not on the page yet)`);
    }
    await ck.close();

    // City guide pages.
    const cg = await browser.newContext({ ...vp });
    const gp = await cg.newPage();
    watchErrors(gp, `${label} guide`);
    const guideRes = await gp.goto(`${BASE}/gaming-calendar/cincinnati`, { waitUntil: "networkidle" });
    if (guideRes && guideRes.status() === 200) {
      check((await gp.getByRole("heading", { level: 1, name: /tabletop gaming in cincinnati/i }).count()) > 0, `${label}: Cincinnati guide has its heading`);
      check((await gp.locator("h3").count()) > 5, `${label}: Cincinnati guide lists game nights`);
      const guideOverflow = await gp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(guideOverflow <= 1, `${label}: city guide fits the screen (${guideOverflow}px)`);
      await gp.screenshot({ path: `${OUT}/${label}-city-guide.png` });
      // A separate page, so its expected 404 isn't counted as an error.
      const np = await cg.newPage();
      const missing = await np.goto(`${BASE}/gaming-calendar/not-a-city`, { waitUntil: "domcontentloaded" });
      check(missing?.status() === 404, `${label}: unknown city guide is a 404`);
    } else {
      skip(`${label}: city guides (not on the site yet)`);
    }
    await cg.close();

    // Map: opens over the calendar with pins, and a list that follows it.
    const mv = await browser.newContext({ ...vp });
    const mp = await mv.newPage();
    watchErrors(mp, `${label} map`);
    await mp.goto(CALENDAR, { waitUntil: "networkidle" });
    await openPanel(mp, "Map");
    const pins = mp.locator("#calendar-map .leaflet-container path.leaflet-interactive");
    await pins.first().waitFor({ timeout: 15000 }).catch(() => {});
    const count = await pins.count();
    check(count > 5, `${label}: map shows pins as soon as it opens (${count})`);
    const mapList = mp.getByRole("heading", { level: 2, name: /^on this map \(\d+\)$/i });
    check((await mapList.count()) > 0, `${label}: list under the map shows what's on it`);
    check((await mp.locator("#calendar-map li").count()) <= 5, `${label}: map list starts with 5 or fewer`);
    const mapOverflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(mapOverflow <= 1, `${label}: map fits the screen (${mapOverflow}px)`);
    await mp.screenshot({ path: `${OUT}/${label}-map.png` });
    await closePanel(mp);
    check((await mp.locator("#calendar-map").count()) === 0, `${label}: Close puts the map away and the calendar is still there`);
    // Month: a grid where tapping a day opens that day over the month.
    await openPanel(mp, "Month");
    const day = mp.getByRole("dialog").locator("button[aria-label$='games']:not([disabled])").first();
    check((await day.count()) > 0, `${label}: Month shows a grid of days with games`);
    if (await day.count()) {
      await day.click();
      await mp.waitForTimeout(400);
      const dialogs = mp.getByRole("dialog");
      check((await dialogs.count()) === 2 && (await dialogs.last().locator("h3").count()) > 0, `${label}: tapping a day opens that day's games`);
      await mp.screenshot({ path: `${OUT}/${label}-month-day.png` });
      await closePanel(mp);
      check((await mp.getByRole("dialog").count()) === 1, `${label}: closing a day goes back to the month`);
    }
    await mp.keyboard.press("Escape");
    await mp.waitForTimeout(300);
    check((await mp.getByRole("dialog").count()) === 0, `${label}: Escape closes the month`);
    await mv.close();

    // Tonight and New players welcome.
    const tn = await browser.newContext({ ...vp });
    const tp = await tn.newPage();
    watchErrors(tp, `${label} tonight`);
    await tp.goto(CALENDAR, { waitUntil: "networkidle" });
    // Phones: Today is a bottom tab and the chips fold away with the filters.
    const sections = tp.getByRole("navigation", { name: "Calendar sections" });
    await tp.goto(`${CALENDAR}?today=1`, { waitUntil: "networkidle" });
    check((await tp.getByRole("heading", { level: 2, name: /^today$/i }).count()) > 0, `${label}: a ?today=1 link opens Today`);
    check(!/[?&]today=1/.test(tp.url()), `${label}: the address bar drops today=1 after opening`);
    await tp.goto(CALENDAR, { waitUntil: "networkidle" });
    check((await tp.getByRole("heading", { level: 2, name: /^today$/i }).count()) === 0, `${label}: the page opens on the whole week, not Today`);
    // The week opens with a big Today heading, cards lead with the time,
    // conventions are one swipe row with CONington's own first, and the
    // card buttons are full 48px tap targets.
    check((await tp.getByRole("heading", { level: 3, name: /^today$/i }).count()) > 0, `${label}: the week marks today with a Today heading`);
    const saveHeight = await tp.locator("#calendar-results").getByRole("button", { name: /^save$/i }).first().evaluate((el) => el.getBoundingClientRect().height).catch(() => 0);
    check(saveHeight >= 47, `${label}: card buttons are 48px tap targets (${Math.round(saveHeight)}px)`);
    const tonightBtn = vp.isMobile
      ? sections.getByRole("button", { name: "Show today" })
      : tp.getByRole("button", { name: "Today", exact: true });
    const openFilters = async () => {
      await tp.getByRole("button", { name: /^filters/i }).first().click();
    };
    if ((await tonightBtn.count()) > 0) {
      await tonightBtn.click();
      check((await tp.getByRole("heading", { level: 2, name: /^today$/i }).count()) > 0, `${label}: Today shows what's on today`);
      check(!/[?&](today|tonight)=1/.test(tp.url()), `${label}: Today isn't kept in the link, so a reload opens the week`);
      await tp.screenshot({ path: `${OUT}/${label}-tonight.png` });
      if (vp.isMobile) await sections.getByRole("button", { name: "Show week" }).click();
      else await tp.getByRole("button", { name: "Week", exact: true }).click();
      const newBtn = tp.getByRole("button", { name: /new players welcome/i });
      await openFilters();
      await newBtn.click();
      check(/[?&]new=1/.test(tp.url()), `${label}: New players welcome is in the link`);
      check((await newBtn.getAttribute("aria-pressed")) === "true", `${label}: New players welcome filter turns on`);
      await tp.reload({ waitUntil: "networkidle" });
      await openFilters();
      check((await newBtn.getAttribute("aria-pressed")) === "true", `${label}: New players welcome survives a reload`);
      await tp.screenshot({ path: `${OUT}/${label}-new-players.png` });
    } else {
      skip(`${label}: Tonight and New players welcome (not on the page yet)`);
    }
    await tn.close();

    // The opening dragon screen: once per visit, says the calendar's name, then gets out of the way.
    const fresh = await freshContext({ ...vp });
    const fr = await fresh.newPage();
    watchErrors(fr, `${label} splash`);
    await fr.goto(CALENDAR, { waitUntil: "domcontentloaded" });
    const splash = fr.locator("#calendar-splash");
    check(await splash.isVisible(), `${label}: a new visit opens on the dragon screen`);
    check(/CONington/.test((await splash.textContent()) ?? "") && /gaming calendar/i.test((await splash.textContent()) ?? ""), `${label}: the dragon screen says CONington Gaming Calendar`);
    await fr.waitForTimeout(2600);
    check(!(await splash.isVisible()), `${label}: the dragon screen fades to the calendar`);
    // First visit: "Find me a game" opens once, three taps set the filters.
    const quiz = fr.getByRole("dialog", { name: "Find me a game" });
    check(await quiz.isVisible(), `${label}: a first visit opens Find me a game`);
    await quiz.getByRole("button", { name: /^Board games/ }).click();
    await quiz.getByRole("button", { name: /^Today/ }).click();
    await quiz.getByRole("button", { name: /^I'm new to it/ }).click();
    await fr.waitForTimeout(400);
    check(!(await quiz.isVisible()), `${label}: Find me a game closes after three taps`);
    await fr.waitForTimeout(1200);
    const resultsTop = await fr.evaluate(() => document.getElementById("calendar-results")?.getBoundingClientRect().top ?? 9999);
    check(resultsTop < (vp.viewport?.height ?? 800) * 0.6, `${label}: Find me a game scrolls to the picks (${Math.round(resultsTop)}px)`);
    check(/[?&]game=board/.test(fr.url()) && /[?&]new=1/.test(fr.url()), `${label}: Find me a game sets the game type and new players filters`);
    check((await fr.getByRole("heading", { level: 2, name: /^today$/i }).count()) > 0, `${label}: Find me a game shows today's games`);
    await fr.screenshot({ path: `${OUT}/${label}-quiz-results.png` });
    await fr.reload({ waitUntil: "domcontentloaded" });
    check(!(await splash.isVisible()), `${label}: the dragon screen shows only once per visit`);
    await fr.goto(CALENDAR, { waitUntil: "networkidle" });
    check((await fr.getByRole("dialog", { name: "Find me a game" }).count()) === 0, `${label}: Find me a game opens on its own only once`);
    // Back to the calendar through a site link: still not again.
    await fr.goto(`${BASE}/code-of-conduct`, { waitUntil: "networkidle" });
    await fr.evaluate(() => document.querySelector('a[href="/gaming-calendar"]')?.click());
    await fr.waitForURL(/\/gaming-calendar$/);
    await fr.waitForTimeout(300);
    check(!(await fr.locator("#calendar-splash").isVisible()), `${label}: coming back through a site link skips the dragon screen`);
    await fresh.close();

    // "Find me a game" from the dragon menu: Back steps back, kids sets the kids filter.
    const qc = await browser.newContext({ ...vp });
    const qp = await qc.newPage();
    watchErrors(qp, `${label} quiz`);
    await qp.goto(CALENDAR, { waitUntil: "networkidle" });
    check((await qp.getByRole("dialog", { name: "Find me a game" }).count()) === 0, `${label}: Find me a game stays shut once done on this device`);
    await openPanel(qp, "Find me a game");
    const qd = qp.getByRole("dialog", { name: "Find me a game" });
    await qd.getByRole("button", { name: /^Anything/ }).click();
    await qd.getByRole("button", { name: "Back", exact: true }).click();
    check((await qd.getByRole("button", { name: /^Board games/ }).count()) === 1, `${label}: Find me a game Back returns to the first question`);
    await qd.getByRole("button", { name: /^Anything/ }).click();
    await qd.getByRole("button", { name: /^This week/ }).click();
    await qp.screenshot({ path: `${OUT}/${label}-quiz.png` });
    await qd.getByRole("button", { name: /^Bringing kids/ }).click();
    await qp.waitForTimeout(400);
    check(/[?&]kids=1/.test(qp.url()) && !/[?&]game=/.test(qp.url()), `${label}: Find me a game with kids sets only the kids filter`);
    await qc.close();

    // Offline, once the app manifest and service worker are in.
    const off = await browser.newContext({ ...vp });
    const o = await off.newPage();
    await o.goto(CALENDAR, { waitUntil: "networkidle" });
    const hasManifest = (await o.locator('link[rel="manifest"]').count()) > 0;
    if (hasManifest) {
      const manifestUrl = await o.locator('link[rel="manifest"]').getAttribute("href");
      const manifest = await (await o.request.get(new URL(manifestUrl, BASE).toString())).json();
      check(Boolean(manifest.name && manifest.icons?.length >= 2), `${label}: app manifest has a name and icons`);
      await o.evaluate(() => navigator.serviceWorker.ready);
      await o.waitForFunction(
        async () => {
          const keys = await caches.keys();
          for (const k of keys) if (await (await caches.open(k)).match("/gaming-calendar")) return true;
          return false;
        },
        null,
        { timeout: 15000 },
      );
      await off.setOffline(true);
      const o2 = await off.newPage();
      watchErrors(o2, `${label} offline`, { offline: true });
      await o2.goto(CALENDAR, { waitUntil: "load" });
      await o2.waitForTimeout(1500);
      check((await o2.locator("h3").count()) >= 5, `${label}: offline shows the saved calendar`);
      check((await o2.getByText(/you.re offline/i).count()) > 0, `${label}: offline notice shows`);
      await o2.screenshot({ path: `${OUT}/${label}-offline.png` });
    } else {
      skip(`${label}: offline (no app manifest on the page yet)`);
    }
    await off.close();
  }

  // The rest of the site still loads. Only script crashes count here:
  // these pages embed third-party content that can fail on its own.
  const ctx = await browser.newContext();
  for (const path of ["/", "/code-of-conduct", "/community-events"]) {
    const page = await ctx.newPage();
    page.on("pageerror", (err) => failures.push(`${path}: page error: ${err.message}`));
    const res = await page.goto(`${BASE}${path}`, { waitUntil: "load" });
    check(res?.status() === 200, `${path} returns 200`);
    await page.close();
  }
  await ctx.close();

  // Android "Today near you" widget feed: today's nights for one town, with links back to the calendar.
  const widget = await fetch(`${BASE}/api/calendar-today?town=lexington`);
  if (widget.status !== 404) {
    const data = await widget.json();
    check(
      widget.status === 200 &&
        data.town === "lexington" &&
        Array.isArray(data.items) &&
        data.items.length <= 6 &&
        data.items.every((i) => i.name && i.time && i.url.startsWith("https://conington.org/gaming-calendar?listing=")),
      `widget feed lists today near Lexington (${data.items?.length ?? 0})`,
    );
    const fallback = await (await fetch(`${BASE}/api/calendar-today?town=nowhere`)).json();
    check(fallback.town === "covington", "widget feed falls back to Covington for an unknown town");
  }

  // Weekly email: the preview renders, and the send job stays off by default.
  const preview = await fetch(`${BASE}/api/weekly-digest/preview?town=cincinnati`);
  if (preview.status !== 404) {
    const html = await preview.text();
    check(preview.status === 200 && /this week near cincinnati/i.test(html), "weekly email preview renders");
    const run = await fetch(`${BASE}/api/weekly-digest/run`);
    check(run.status === 503 || run.status === 401, `weekly email job is off (${run.status})`);
  } else {
    skip("weekly email preview (not on the site yet)");
  }

  // Share cards: a listing link previews as its card, and both sizes draw.
  // Dice on Draft is a weekly night, so it is always on the calendar.
  const cardProbe = await fetch(`${BASE}/api/calendar-card?listing=dice-on-draft`);
  if (cardProbe.status === 200) {
    for (const [size, w, h] of [["og", 1200, 630], ["story", 1080, 1350]]) {
      const res = await fetch(`${BASE}/api/calendar-card?listing=dice-on-draft&size=${size}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const isPng = buf.subarray(1, 4).toString() === "PNG";
      const dims = isPng ? [buf.readUInt32BE(16), buf.readUInt32BE(20)] : [];
      check(res.status === 200 && isPng && dims[0] === w && dims[1] === h, `share card ${size} draws at ${w}x${h}`);
    }
    check((await fetch(`${BASE}/api/calendar-card?listing=no-such-night`)).status === 404, "share card for a missing listing is 404");
    const html = await (await fetch(`${BASE}/gaming-calendar?listing=dice-on-draft`)).text();
    check(/<meta property="og:image" content="[^"]*\/api\/calendar-card\?listing=dice-on-draft"/.test(html), "shared listing link previews as its card");
    check(/<meta property="og:title" content="Dice on Draft \| CONington Gaming Calendar"/.test(html), "shared listing link has the listing's title");
  } else {
    skip("share cards (not on the site yet)");
  }
} finally {
  await browser.close();
}

console.log(notes.join("\n"));
if (failures.length) {
  console.error(`\n${failures.length} UI check(s) failed:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nAll UI checks passed. Screenshots in ${OUT}/`);
