// Opens the built site in real browsers and fails if something a visitor depends on is broken.
//
//   pnpm build && pnpm preview
//   PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs pnpm verify:browser [url] [screenshot directory]
//
// BROWSERS=chromium,firefox,webkit picks the engines (default: chromium).
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const playwright = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => {
  throw new Error("Playwright not found: point PLAYWRIGHT_MODULE at its index.mjs");
});
const baseUrl = process.argv[2] ?? "http://127.0.0.1:4100/";
const screenshots = process.argv[3] && resolve(process.argv[3]);
const engines = (process.env.BROWSERS ?? "chromium").split(",");
if (screenshots) await mkdir(screenshots, { recursive: true });

const phone = { hasTouch: true, touch: true };
const profiles = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "zoom-200", width: 720, height: 500 },
  { name: "tablet", width: 820, height: 1180, ...phone },
  { name: "phone", width: 390, height: 844, ...phone },
  { name: "phone-320", width: 320, height: 800, ...phone },
  { name: "phone-landscape", width: 844, height: 390, ...phone },
  { name: "no-webgl", width: 1440, height: 1000, webgl: false },
  { name: "assets-fail", width: 1440, height: 1000, block: /smile-lite\.bin|baltz-portrait\.webp/ },
  { name: "script-fails", width: 1440, height: 1000, block: /\/assets\/.*\.js/, plain: true, settle: 8600 },
  { name: "no-script", width: 1440, height: 1000, javaScriptEnabled: false, plain: true },
];
const SECTIONS = ["hero", "work", "writing", "caipora", "clouds", "elsewhere"];

async function verify(browser, engine, profile) {
  const failures = [];
  const expect = (condition, message) => condition || failures.push(message);
  const context = await browser.newContext({
    viewport: { width: profile.width, height: profile.height },
    hasTouch: profile.hasTouch ?? false,
    javaScriptEnabled: profile.javaScriptEnabled ?? true,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => failures.push(`script error: ${error.message}`));
  await page.route(/spotify\.com/, (route) => route.fulfill({ contentType: "text/html", body: "<p>player</p>" }));
  if (profile.block) await page.route(profile.block, (route) => route.abort());
  if (profile.webgl === false) {
    await page.addInitScript(() => {
      for (const Canvas of [HTMLCanvasElement, window.OffscreenCanvas].filter(Boolean)) {
        const original = Canvas.prototype.getContext;
        Canvas.prototype.getContext = function getContext(kind, ...rest) {
          return kind.startsWith("webgl") ? null : original.call(this, kind, ...rest);
        };
      }
    });
  }
  const jump = async (top) => {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);
    await page.waitForTimeout(700);
  };
  const capture = async (moment) => {
    if (screenshots) await page.screenshot({ path: resolve(screenshots, `${engine}-${profile.name}-${moment}.png`) });
  };

  await page.goto(baseUrl, { waitUntil: "load" });
  await page.waitForTimeout(profile.settle ?? 2600);
  await capture("hero");

  const opening = await page.evaluate(() => {
    const inside = (selector) => {
      const box = document.querySelector(selector).getBoundingClientRect();
      return box.top >= -1 && box.bottom <= innerHeight + 1 && box.left >= -1 && box.right <= innerWidth + 1;
    };
    return {
      sections: [...document.querySelectorAll("main > section")].map((section) => section.id),
      name: document.querySelector("h1")?.textContent.trim(),
      role: document.querySelector(".role-title")?.textContent.replace(/\s+/g, " ").trim(),
      roleFits: inside(".role-title"),
      smileFits: inside(".hero [data-ball]"),
      flat: document.documentElement.classList.contains("flat"),
      running: document.documentElement.dataset.motion === "on",
      scripted: document.documentElement.classList.contains("js"),
      player: document.querySelector(".player iframe").getAttribute("src"),
      playerLink: Boolean(document.querySelector(".player-link")?.offsetHeight),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(opening.sections.join() === SECTIONS.join(), `sections are ${opening.sections}`);
  expect(opening.name === "baltz", `h1 is "${opening.name}"`);
  expect(opening.role === "AI Native Technology Leader", `role is "${opening.role}"`);
  expect(opening.roleFits, "role is not fully on the first screen");
  expect(opening.smileFits, "Smile is not fully on the first screen");
  expect(opening.overflow <= 0, `page is ${opening.overflow}px too wide`);

  if (profile.plain) {
    expect(!opening.scripted, "motion styles stay on although the script is not running");
    expect(opening.player || opening.playerLink, "no way to reach the music without the script");
    const hidden = await page.evaluate(() =>
      [...document.querySelectorAll("main h2, main a, main li, main p")]
        .filter((node) => {
          const style = getComputedStyle(node);
          return style.visibility === "hidden" || style.opacity === "0" || node.getBoundingClientRect().height === 0;
        })
        .map((node) => node.textContent.trim().slice(0, 30)),
    );
    expect(hidden.length === 0, `hidden without the script: ${hidden.join(", ")}`);
  } else {
    expect(opening.running, "motion did not start");
    expect(opening.flat === (profile.webgl === false || Boolean(profile.block)), `flat fallback is ${opening.flat}`);
    expect(!opening.player, "the Spotify player loads before it is near");

    for (const id of SECTIONS.slice(1)) {
      await jump(await page.evaluate((target) => document.getElementById(target).offsetTop, id));
      await page.waitForTimeout(600);
      await capture(id);
    }
    await jump(1e7);
    await capture("footer");
    const closing = await page.evaluate(() => ({
      player: document.querySelector(".player iframe").src,
      portrait: document.querySelector("[data-portrait]").classList.contains("live"),
      profiles: [...document.querySelectorAll(".links a")].map((link) => Number(getComputedStyle(link).opacity)),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(closing.player.startsWith("https://open.spotify.com/embed/"), "the Spotify player never loaded");
    expect(closing.portrait === !opening.flat || Boolean(profile.block), `portrait effect is ${closing.portrait}`);
    expect(closing.profiles.every((opacity) => opacity === 1), "profile links are not shown at the end");
    expect(closing.overflow <= 0, `page is ${closing.overflow}px too wide at the end`);

    if (!profile.touch && engine !== "webkit") {
      await jump(0);
      const links = await page.evaluate(() => document.querySelectorAll("a[href]").length);
      const lost = [];
      for (let index = 0; index < links + 1; index += 1) {
        await page.keyboard.press("Tab");
        await page.evaluate(async () => {
          // Focus scrolls smoothly, so look only once the page has come to rest.
          for (let still = 0, last = -1; still < 12; last = scrollY) {
            still = scrollY === last ? still + 1 : 0;
            await new Promise(requestAnimationFrame);
          }
        });
        await page.waitForTimeout(450);
        const problem = await page.evaluate(() => {
          const node = document.activeElement;
          if (!node.matches("a")) return null; // the player, or the browser's own controls
          const box = node.getBoundingClientRect();
          const style = getComputedStyle(node);
          const shown = box.bottom > 0 && box.top < innerHeight && style.opacity !== "0" && style.visibility !== "hidden";
          const ringed = style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) >= 2;
          return shown && ringed ? null : `${node.textContent.trim()}${shown ? "" : " (off screen)"}${ringed ? "" : " (no focus ring)"}`;
        });
        if (problem) lost.push(problem);
      }
      expect(lost.length === 0, `keyboard focus is lost on: ${lost.join(", ")}`);
    }
  }
  await context.close();
  return { engine, profile: profile.name, failures };
}

const results = [];
for (const engine of engines) {
  const args = engine === "chromium" ? ["--enable-unsafe-swiftshader"] : [];
  const browser = await playwright[engine].launch({ args });
  // Three at a time: enough to be quick, few enough that software rendering keeps up.
  const waiting = [...profiles];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (waiting.length) results.push(await verify(browser, engine, waiting.shift()));
    }),
  );
  await browser.close();
}

for (const { engine, profile, failures } of results) {
  console.log(`${failures.length ? "FAIL" : "ok  "} ${engine} ${profile}`);
  for (const failure of failures) console.log(`       ${failure}`);
}
if (results.some(({ failures }) => failures.length)) process.exitCode = 1;
