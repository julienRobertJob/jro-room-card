// Takes the screenshots used in the README, from a real Home Assistant.
//
// Naming: <layout>-<theme>-<device>.png, for example compact-graph-dark-phone.png
//   layout  compact-graph | compact-nograph | large-graph | large-nograph
//           (compact / large = option `compact`, graph / nograph = option `show_graph`;
//            compact-graph is the default configuration of the card)
//   theme   dark | light
//   device  desktop | phone
// The layout is also the path of the view in the test dashboard.
//
//   npm run shots                         the images the README uses
//   npm run shots -- --all                every combination (4 layouts x dark/light x desktop/phone = 16)
//   npm run shots -- --views large-graph  restrict to some layouts
//   npm run shots -- --devices phone      restrict to desktop or phone
//   npm run shots -- --themes light       restrict to dark or light
//   npm run shots -- --real               keep the real values of your home (default: fixed demo values)
//   npm run shots -- --no-copy            do not copy the README images into ../../docs/images
//   npm run shots -- --clean              delete the files of docs/images that no README uses
//   npm run shots -- --no-version-check   do not compare the card loaded by Home Assistant with ../../jro-room-card.js
//
// Configuration (URL, token, dashboard) is read from .env, see .env.example.

import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/* ---------- configuration ---------- */

function loadEnv() {
  const file = path.join(here, ".env");
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (line.trim().startsWith("#")) continue;
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = { ...loadEnv(), ...process.env };
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

const HA_URL = (env.HA_URL || "").replace(/\/+$/, "");
const HA_TOKEN = env.HA_TOKEN || "";
const DASHBOARD = (env.HA_DASHBOARD || "jro-dev").replace(/^\/+|\/+$/g, "");
if (!HA_URL || !HA_TOKEN) {
  console.error("Missing HA_URL or HA_TOKEN. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

const ALL = flag("all");
const FAKE = !flag("real");
const COPY = !flag("no-copy");
const CLEAN = flag("clean");

const SECTION_WIDTH = 668; // two cards of about 330 px on desktop
const outDir = path.join(here, "out");
const docsDir = path.resolve(here, "../../docs/images");
fs.mkdirSync(outDir, { recursive: true });

// What each layout must look like, checked on the page before every screenshot.
const LAYOUTS = {
  "compact-graph": { compact: true, graph: true },
  "compact-nograph": { compact: true, graph: false },
  "large-graph": { compact: false, graph: true },
  "large-nograph": { compact: false, graph: false },
};

// The only images the README uses (same file name in out/ and in docs/images/).
const README_SHOTS = [
  "compact-graph-dark-desktop.png",
  "compact-graph-dark-phone.png",
  "compact-graph-light-desktop.png",
  "compact-nograph-dark-desktop.png",
  "large-graph-dark-desktop.png",
];

// What to shoot: the README images, or every combination with --all.
// --views / --devices / --themes narrow the selection in both cases.
function buildJobs() {
  let jobs;
  if (ALL) {
    jobs = [];
    for (const device of ["desktop", "phone"])
      for (const scheme of ["dark", "light"])
        for (const view of Object.keys(LAYOUTS)) jobs.push({ device, scheme, view });
  } else {
    jobs = README_SHOTS.map((file) => {
      const m = file.match(/^(.*)-(dark|light)-(desktop|phone)\.png$/);
      return { view: m[1], scheme: m[2], device: m[3] };
    });
  }
  const only = (key, name) => {
    const i = args.indexOf(`--${name}`);
    if (i < 0 || !args[i + 1]) return;
    const wanted = list(args[i + 1]);
    if (key === "view") {
      for (const w of wanted) if (!LAYOUTS[w]) throw new Error(`Unknown layout "${w}". Use: ${Object.keys(LAYOUTS).join(", ")}`);
    }
    jobs = jobs.filter((j) => wanted.includes(j[key]));
  };
  only("view", "views");
  only("device", "devices");
  only("scheme", "themes");
  return jobs;
}

// Demo values, matched on the `name:` of each card of the test dashboard.
const SCENARIOS = {
  Kitchen: { temp: 18.9, hum: 57, setpoint: 19, heating: true, series: [18.8, 0.9, 0] },
  Office: { temp: 20.8, hum: 68, setpoint: 20.5, heating: false, series: [20.6, 0.55, 1.4] },
  Bedroom: { temp: 16.4, hum: 61, off: true, series: [16.8, 0.5, 2.2] },
  Landing: { temp: 19.6, series: [19.4, 0.5, 3.1] },
};

/* ---------- helpers ---------- */

async function waitForCards(page) {
  try {
    await page.waitForSelector("jro-room-card", { state: "attached", timeout: 45000 });
  } catch {
    if (page.url().includes("/auth/")) {
      throw new Error("Home Assistant asks for a login: check HA_URL and HA_TOKEN.");
    }
    if ((await page.locator("hui-error-card").count()) > 0) {
      throw new Error("Custom element doesn't exist: jro-room-card. Is the card loaded as a dashboard resource?");
    }
    throw new Error(`No jro-room-card found at ${page.url()}. Check HA_DASHBOARD and the view paths.`);
  }
  // wait until every card has received its data
  await page.locator("jro-room-card").evaluateAll(
    (cards) =>
      new Promise((resolve) => {
        const t0 = Date.now();
        const ok = () => cards.every((c) => c._hass && c.shadowRoot?.querySelector(".temp")?.textContent);
        const tick = () => (ok() || Date.now() - t0 > 20000 ? resolve() : setTimeout(tick, 200));
        tick();
      })
  );
}

// The screenshots show the card that Home Assistant loads, not the local file. If Home Assistant
// still has an older jro-room-card.js, the images would silently show the old look.
const LOCAL_VERSION = (() => {
  try {
    const js = fs.readFileSync(path.resolve(here, "../../jro-room-card.js"), "utf8");
    return js.match(/JRO_VERSION = "([^"]+)"/)?.[1] ?? null;
  } catch {
    return null;
  }
})();
let versionReported = false;

async function checkVersion(page) {
  const loaded = await page.evaluate(() => customElements.get("jro-room-card")?.version ?? null);
  if (!versionReported) {
    console.log(
      `\nCard loaded by Home Assistant: ${loaded ?? "unknown (older build)"} | local jro-room-card.js: ${LOCAL_VERSION ?? "not found"}`
    );
    versionReported = true;
  }
  if (!flag("no-version-check") && LOCAL_VERSION && loaded !== LOCAL_VERSION) {
    throw new Error(
      `Home Assistant loads the card ${loaded ?? "in an older build"}, but your local jro-room-card.js is ${LOCAL_VERSION}: ` +
        `the screenshots would show the old look.\n` +
        `Copy the local file to Home Assistant (for example over /config/www/community/jro-room-card/jro-room-card.js), ` +
        `then run the script again. Use --no-version-check to ignore this.`
    );
  }
}

// Checks that the cards really have the layout we asked for. Two things can go wrong, and both
// would silently give wrong screenshots:
//  - the card loaded by Home Assistant is an older jro-room-card.js (other defaults),
//  - a view path is missing in the test dashboard (Home Assistant then shows the first view).
async function checkLayout(page, view, shotName) {
  const want = LAYOUTS[view];
  const found = await page.locator("jro-room-card").evaluateAll((cards) => ({
    version: customElements.get("jro-room-card")?.version ?? null,
    cards: cards.map((c) => {
      const root = c.shadowRoot;
      return {
        compact: !!root?.querySelector("ha-card")?.classList.contains("compact"),
        graph: !root?.querySelector(".graph")?.classList.contains("hidden"),
      };
    }),
  }));
  const bad = found.cards.filter((c) => c.compact !== want.compact || c.graph !== want.graph);
  if (!bad.length) return;

  await page.screenshot({ path: path.join(outDir, `DEBUG-${shotName}`) }).catch(() => {});
  const fmt = (c) => `compact=${c.compact} graph=${c.graph}`;
  throw new Error(
    `View "${view}" of the dashboard "${DASHBOARD}": expected ${fmt(want)}, ` +
      `found ${fmt(bad[0])} on ${bad.length} of ${found.cards.length} card(s).\n` +
      `Card version loaded by Home Assistant: ${found.version ?? "unknown (an older build without version info)"}.\n` +
      `Likely causes:\n` +
      `  1. Home Assistant loads an older jro-room-card.js. Copy the latest file to Home Assistant, ` +
      `raise the ?v= of the dashboard resource, then reload the page without cache.\n` +
      `  2. The test dashboard is not the latest jro-dev-dashboard.yaml: when a view path is missing, ` +
      `Home Assistant shows the first view instead.\n` +
      `A screenshot of the page was saved as out/DEBUG-${shotName}.`
  );
}

// Replaces the data of each card with fixed demo values and a fake history, and ignores
// the updates Home Assistant keeps pushing, so the screenshots are always identical.
async function applyDemoData(page) {
  await page.locator("jro-room-card").evaluateAll((cards, scenarios) => {
    const Card = customElements.get("jro-room-card");
    const setHass = Object.getOwnPropertyDescriptor(Card.prototype, "hass").set;
    const series = (base, amp, ph) => {
      const a = [];
      for (let i = 0; i < 96; i++) {
        const t = i / 95;
        a.push(base + amp * Math.sin(t * 5.2 + ph) + 0.25 * t + 0.12 * Math.sin(t * 23 + ph));
      }
      return a;
    };
    for (const el of cards) {
      const cfg = el._config;
      const sc = scenarios[cfg?.name];
      const real = el._hass;
      if (!sc || !real) continue;
      const states = { ...real.states };
      const put = (id, state, attributes) => {
        states[id] = { ...(states[id] || {}), entity_id: id, state: String(state), attributes };
      };
      put(cfg.temperature, sc.temp, { unit_of_measurement: "°C", device_class: "temperature" });
      if (cfg.humidity && sc.hum != null) {
        put(cfg.humidity, sc.hum, { unit_of_measurement: "%", device_class: "humidity" });
      }
      if (cfg.climate) {
        put(
          cfg.climate,
          sc.off ? "off" : "heat",
          sc.off ? {} : { hvac_action: sc.heating ? "heating" : "idle", temperature: sc.setpoint }
        );
      }
      const values = series(...sc.series);
      const fake = {
        ...real,
        states,
        locale: { ...(real.locale || {}), language: "en" },
        callWS: async (msg) => {
          const id = msg.entity_ids?.[0];
          const now = Date.now() / 1000;
          return { [id]: values.map((v, i) => ({ s: v.toFixed(2), lu: now - 86400 + i * (86400 / values.length) })) };
        },
      };
      setHass.call(el, fake);
      Object.defineProperty(el, "hass", { configurable: true, get: () => fake, set: () => {} });
      el._loadGraph();
    }
  }, SCENARIOS);
  await page.waitForTimeout(900);
}

/* ---------- main ---------- */

const browser = await chromium.launch({
  channel: env.BROWSER_CHANNEL || undefined,
  executablePath: env.CHROMIUM_PATH || undefined,
});

for (const f of fs.readdirSync(outDir)) if (f.endsWith(".png")) fs.unlinkSync(path.join(outDir, f));

const origin = new URL(HA_URL).origin;
const jobs = buildJobs();
const taken = [];

try {
  // one browser context per (device, theme), reused for its views
  const groups = new Map();
  for (const j of jobs) {
    const key = `${j.device}/${j.scheme}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(j.view);
  }

  for (const [key, views] of groups) {
    const [device, scheme] = key.split("/");
    const base =
      device === "phone"
        ? devices["Pixel 7"]
        : { viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 };
    const context = await browser.newContext({
      ...base,
      colorScheme: scheme,
      reducedMotion: "reduce", // freezes the heating pulse, so images are always identical
      locale: "en-US",
    });
    // Log in with the long-lived token before Home Assistant starts
    await context.addInitScript(
      ({ origin, token }) => {
        localStorage.setItem(
          "hassTokens",
          JSON.stringify({
            access_token: token,
            token_type: "Bearer",
            expires_in: 1800,
            hassUrl: origin,
            clientId: origin + "/",
            expires: 9999999999999,
            refresh_token: "",
          })
        );
      },
      { origin, token: HA_TOKEN }
    );
    const page = await context.newPage();

    for (const view of views) {
      const url = `${HA_URL}/${DASHBOARD}/${view}`;
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await waitForCards(page);
      await checkVersion(page);
      process.stdout.write(`${device} / ${scheme} / ${view} ... `);
      const file = `${view}-${scheme}-${device}.png`;
      await checkLayout(page, view, file);

      const section = page.locator("hui-grid-section").first();
      if (device === "desktop") {
        await section.evaluate((el, w) => {
          el.style.width = `${w}px`;
        }, SECTION_WIDTH);
      }
      if (FAKE) await applyDemoData(page);
      await page.waitForTimeout(500);

      await section.screenshot({ path: path.join(outDir, file) });
      taken.push(file);
      console.log(file);
    }
    await context.close();
  }
} finally {
  await browser.close();
}

if (COPY) {
  fs.mkdirSync(docsDir, { recursive: true });
  for (const file of README_SHOTS) {
    if (taken.includes(file)) {
      fs.copyFileSync(path.join(outDir, file), path.join(docsDir, file));
      console.log(`copied ${file} -> docs/images/`);
    }
  }
}

// Checks that the README images and docs/images match
function audit() {
  const used = new Set();
  for (const readme of ["README.md", "README.fr.md"]) {
    const file = path.resolve(here, "../..", readme);
    if (!fs.existsSync(file)) continue;
    for (const m of fs.readFileSync(file, "utf8").matchAll(/docs\/images\/([A-Za-z0-9_.-]+)/g)) used.add(m[1]);
  }
  const generated = new Set(README_SHOTS);
  const present = new Set(fs.existsSync(docsDir) ? fs.readdirSync(docsDir) : []);
  const warn = (msg) => console.log(`  ! ${msg}`);
  let clean = true;
  for (const f of used) if (!generated.has(f)) { warn(`the README uses ${f}, but this script does not generate it`); clean = false; }
  for (const f of generated) if (!used.has(f)) { warn(`${f} is generated but no README uses it`); clean = false; }
  for (const f of used) if (!present.has(f)) { warn(`${f} is used by a README but is missing from docs/images (run the script)`); clean = false; }
  for (const f of present) {
    if (used.has(f)) continue;
    clean = false;
    if (CLEAN) {
      fs.unlinkSync(path.join(docsDir, f));
      console.log(`  deleted docs/images/${f} (not used by any README)`);
    } else {
      warn(`docs/images/${f} is not used by any README (delete it, or run with --clean)`);
    }
  }
  if (clean) console.log("  README images and docs/images are consistent.");
}

console.log(`\nDone. ${taken.length} screenshot(s) in ${outDir}`);
console.log("Image check:");
audit();
