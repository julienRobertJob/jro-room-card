// Takes the screenshots used in the README, from a real Home Assistant.
//
//   npm run shots                         everything (3 views x desktop/phone x dark/light)
//   npm run shots -- --views default      only some views
//   npm run shots -- --devices phone      only the phone
//   npm run shots -- --themes dark        only the dark theme
//   npm run shots -- --real               keep the real values of your home (default: fixed demo values)
//   npm run shots -- --no-copy            do not copy the README images into ../../docs/images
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

const VIEWS = list(opt("views", "default,compact,compact-graph"));
const DEVICES = list(opt("devices", "desktop,phone"));
const THEMES = list(opt("themes", "dark,light"));
const FAKE = !flag("real");
const COPY = !flag("no-copy");

const SECTION_WIDTH = 668; // two cards of about 330 px on desktop
const outDir = path.join(here, "out");
const docsDir = path.resolve(here, "../../docs/images");
fs.mkdirSync(outDir, { recursive: true });

// out/ file -> docs/images/ file (the images the README uses)
const README_IMAGES = {
  "default-dark-desktop.png": "default.png",
  "default-light-desktop.png": "default-light.png",
  "compact-dark-desktop.png": "compact.png",
  "compact-graph-dark-desktop.png": "compact-graph.png",
  "default-dark-phone.png": "phone-default.png",
  "compact-graph-dark-phone.png": "phone-compact-graph.png",
};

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

const origin = new URL(HA_URL).origin;
const taken = [];

try {
  for (const device of DEVICES) {
    for (const scheme of THEMES) {
      const base =
        device === "phone"
          ? devices["Pixel 7"]
          : { viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 };
      const context = await browser.newContext({
        ...base,
        colorScheme: scheme,
        reducedMotion: "reduce", // freezes the heating band at full opacity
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

      for (const view of VIEWS) {
        const url = `${HA_URL}/${DASHBOARD}/${view}`;
        process.stdout.write(`${device} / ${scheme} / ${view} ... `);
        await page.goto(url, { waitUntil: "domcontentloaded" });
        await waitForCards(page);

        const section = page.locator("hui-grid-section").first();
        if (device === "desktop") {
          await section.evaluate((el, w) => {
            el.style.width = `${w}px`;
          }, SECTION_WIDTH);
        }
        if (FAKE) await applyDemoData(page);
        await page.waitForTimeout(500);

        const file = `${view}-${scheme}-${device}.png`;
        await section.screenshot({ path: path.join(outDir, file) });
        taken.push(file);
        console.log(file);
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}

if (COPY) {
  fs.mkdirSync(docsDir, { recursive: true });
  for (const [from, to] of Object.entries(README_IMAGES)) {
    if (taken.includes(from)) {
      fs.copyFileSync(path.join(outDir, from), path.join(docsDir, to));
      console.log(`copied ${from} -> docs/images/${to}`);
    }
  }
}
console.log(`\nDone. ${taken.length} screenshots in ${outDir}`);
