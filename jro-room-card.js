/*!
 * jro-room-card — carte pièce (température, humidité, consigne, courbe)
 * Version 1.1.0
 * Autonome : aucune dépendance (ni Mushroom, ni mini-graph-card, ni card_mod).
 */

const JRO_VERSION = "1.1.0";

// Seuils par défaut = ceux de la carte Cuisine d'origine.
// Règle : la couleur appliquée est celle du dernier seuil dont `value` <= température.
const JRO_DEFAULT_THRESHOLDS = [
  { value: -100, color: "#008cff" }, // < 17  bleu
  { value: 17, color: "#ffd228" }, //   17-18 jaune
  { value: 18, color: "#ff9628" }, //   18-20 orange
  { value: 20, color: "#ff7314" }, //   20-22 orange foncé
  { value: 22, color: "#ff2828" }, //   >= 22 rouge
];

const JRO_LABELS = {
  name: "Nom de la pièce",
  icon: "Icône",
  temperature: "Capteur de température",
  humidity: "Capteur d'humidité (optionnel)",
  climate: "Thermostat / radiateur (optionnel)",
  show_graph: "Afficher la courbe",
  compact: "Mode compact (une ligne)",
  graph_hours: "Courbe : heures affichées",
  halo: "Halo autour de l'icône",
  pulse: "Pulsation pendant la chauffe",
  humidity_alert: "Alerte humidité à partir de (%)",
};

const JRO_STYLE = `
  :host { display: block; height: 100%; }
  ha-card {
    --c: var(--primary-color);
    position: relative;
    overflow: hidden;
    height: 100%;
    min-height: 84px;
    box-sizing: border-box;
    cursor: pointer;
  }
  .graph {
    position: absolute;
    left: 76px;
    right: var(--graph-right, 10px);
    bottom: 8px;
    height: 40px;
    opacity: 0.9;
    pointer-events: none;
    -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 22%, #000 80%, transparent 100%);
    mask-image: linear-gradient(90deg, transparent 0, #000 22%, #000 80%, transparent 100%);
  }
  .graph svg { width: 100%; height: 100%; display: block; }
  .main {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px;
  }
  .shape {
    position: relative;
    flex: none;
    width: 45px;
    height: 45px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: var(--shape-icon, #fff);
    background: var(--c);
    --mdc-icon-size: 26px;
  }
  /* Halo optionnel (halo: true), sauf quand le radiateur est éteint */
  ha-card.halo:not(.off) .shape { box-shadow: 0 0 8px 3px color-mix(in srgb, var(--c) 60%, transparent); }
  .info { min-width: 0; }
  .temp {
    font-size: 1.3rem;
    font-weight: 500;
    line-height: 1.3;
    color: var(--primary-text-color);
    white-space: nowrap;
  }
  .name {
    font-size: 0.8rem;
    color: var(--secondary-text-color);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .badge {
    position: absolute;
    right: 10px;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 62px;
    gap: 3px;
    padding: 2px 7px;
    border-radius: 7px;
    font-size: 10px;
    font-weight: 600;
    color: var(--primary-text-color);
    background: color-mix(in srgb, var(--primary-text-color) 10%, transparent);
    --mdc-icon-size: 12px;
  }
  .badge ha-icon { display: flex; }
  .badge.hum { top: 10px; }
  .badge.hum ha-icon { color: var(--blue-color, #3b82f6); }
  .badge.hum.alert, .badge.hum.alert ha-icon { color: var(--red-color, #ef4444); }
  .badge.target { bottom: 10px; }
  .badge.target.heating, .badge.target.heating ha-icon { color: var(--red-color, #ef4444); }
  ha-card.has-badges { --graph-right: 72px; }
  .badges { display: contents; }
  .hidden { display: none !important; }

  /* Mode compact : une seule ligne (icône | nom + température | badges empilés) */
  ha-card.compact {
    display: flex;
    align-items: center;
    min-height: 0;
    padding-right: 8px;
  }
  .compact .main { flex: 0 1 auto; min-width: 0; padding: 10px 6px 10px 12px; gap: 12px; }
  .compact .graph {
    position: static;
    order: 1;
    flex: 1 1 0;
    min-width: 40px;
    height: 28px;
    margin: 0 8px;
  }
  .compact .shape { width: 36px; height: 36px; --mdc-icon-size: 22px; }
  .compact .info { display: flex; flex-direction: column-reverse; overflow: hidden; }
  .compact .temp { font-size: 1.05rem; line-height: 1.2; }
  .compact .name { font-size: 0.75rem; line-height: 1.2; }
  .compact .badges { display: flex; flex-direction: column; align-items: stretch; flex: none; gap: 4px; order: 2; margin-left: auto; position: relative; z-index: 2; }
  .compact .badge { position: static; min-width: 54px; padding: 1px 6px; }

  /* Filet de chauffe en bas de la carte */
  .heat {
    display: none;
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
    pointer-events: none;
    background: var(--c);
  }
  .heating .heat { display: block; }

  /* Légère pulsation pendant la chauffe (pulse: false pour la couper) */
  @keyframes jro-pulse-halo {
    0%, 100% { box-shadow: 0 0 7px 2px color-mix(in srgb, var(--c) 50%, transparent); }
    50% { box-shadow: 0 0 11px 4px color-mix(in srgb, var(--c) 72%, transparent); }
  }
  @keyframes jro-pulse-line { 0%, 100% { opacity: 0.65; } 50% { opacity: 1; } }
  ha-card.pulse.heating.halo .shape { animation: jro-pulse-halo 2.6s ease-in-out infinite; }
  ha-card.pulse.heating .heat { animation: jro-pulse-line 2.6s ease-in-out infinite; }

  /* ---- Cartes étroites (téléphone, colonnes serrées) ---- */
  ha-card[data-size="narrow"].has-badges { --graph-right: 58px; }
  ha-card[data-size="tiny"].has-badges { --graph-right: 50px; }
  [data-size="narrow"] .graph { left: 64px; }
  [data-size="tiny"] .graph { left: 54px; }
  [data-size="narrow"] .main { padding: 12px; gap: 10px; }
  [data-size="narrow"] .shape { width: 38px; height: 38px; --mdc-icon-size: 23px; }
  [data-size="narrow"] .temp { font-size: 1.15rem; }
  [data-size="narrow"] .badge,
  [data-size="tiny"] .badge { min-width: 0; font-size: 9px; padding: 1px 5px; --mdc-icon-size: 11px; }
  [data-size="narrow"] .badge { right: 8px; }
  [data-size="narrow"] .badge.hum { top: 8px; }
  [data-size="narrow"] .badge.target { bottom: 8px; }

  [data-size="tiny"] .main { padding: 10px; gap: 8px; }
  [data-size="tiny"] .shape { width: 32px; height: 32px; --mdc-icon-size: 20px; }
  [data-size="tiny"] .temp { font-size: 1rem; }
  [data-size="tiny"] .name { font-size: 0.72rem; }
  [data-size="tiny"] .badge { right: 6px; gap: 2px; padding: 1px 4px; --mdc-icon-size: 10px; }
  [data-size="tiny"] .badge.hum { top: 6px; }
  [data-size="tiny"] .badge.target { bottom: 6px; }

  ha-card.compact[data-size="narrow"] { padding-right: 6px; }
  ha-card.compact[data-size="narrow"] .main { padding: 8px 6px 8px 10px; gap: 8px; }
  ha-card.compact[data-size="narrow"] .shape { width: 32px; height: 32px; --mdc-icon-size: 20px; }
  ha-card.compact[data-size="narrow"] .temp { font-size: 1rem; }
  ha-card.compact[data-size="narrow"] .name { font-size: 0.7rem; }
  ha-card.compact[data-size="narrow"] .badges { gap: 3px; }

  ha-card.compact[data-size="tiny"] { padding-right: 6px; }
  ha-card.compact[data-size="tiny"] .main { padding: 6px 4px 6px 8px; gap: 6px; }
  ha-card.compact[data-size="tiny"] .shape { width: 28px; height: 28px; --mdc-icon-size: 18px; }
  ha-card.compact[data-size="tiny"] .temp { font-size: 0.9rem; }
  ha-card.compact[data-size="tiny"] .name { font-size: 0.65rem; }
  ha-card.compact[data-size="tiny"] .badges { gap: 3px; }
  ha-card.compact[data-size="tiny"] .graph {
    min-width: 0;
    margin: 0 4px;
    height: 24px;
  }

  @media (prefers-reduced-motion: reduce) {
    ha-card .shape, ha-card .heat { animation: none !important; }
  }

`;

class JroRoomCard extends HTMLElement {
  static get version() {
    return JRO_VERSION;
  }

  /* ---------- API Lovelace ---------- */

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {});
    const temp = ids.find((e) => e.startsWith("sensor.") && e.includes("temperature"));
    return { name: "Pièce", icon: "mdi:thermometer", temperature: temp || "sensor.temperature" };
  }

  // Éditeur visuel (HA récent). Les seuils se règlent en YAML.
  static getConfigForm() {
    return {
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "icon", selector: { icon: {} } },
        {
          name: "temperature",
          required: true,
          selector: { entity: { domain: "sensor", device_class: "temperature" } },
        },
        { name: "humidity", selector: { entity: { domain: "sensor", device_class: "humidity" } } },
        { name: "climate", selector: { entity: { domain: "climate" } } },
        {
          type: "grid",
          name: "",
          schema: [
            { name: "show_graph", default: true, selector: { boolean: {} } },
            { name: "compact", default: true, selector: { boolean: {} } },
            { name: "halo", default: true, selector: { boolean: {} } },
            { name: "pulse", default: true, selector: { boolean: {} } },
            { name: "graph_hours", default: 24, selector: { number: { min: 1, max: 168, mode: "box" } } },
            { name: "humidity_alert", default: 65, selector: { number: { min: 0, max: 100, mode: "box" } } },
          ],
        },
      ],
      computeLabel: (schema) => JRO_LABELS[schema.name] ?? schema.name,
    };
  }

  setConfig(config) {
    if (!config || !config.temperature) {
      throw new Error("`temperature` (entité du capteur) est obligatoire");
    }
    this._config = {
      icon: "mdi:thermometer",
      show_graph: true,
      graph_hours: 24,
      humidity_alert: 65,
      halo: true,
      pulse: true,
      ...config,
    };
    // compact = une seule ligne (par défaut) ; compact: false donne la grande carte
    this._compact = config.compact ?? true;
    this._thresholds = [...(config.color_thresholds || JRO_DEFAULT_THRESHOLDS)].sort(
      (a, b) => a.value - b.value
    );
    this._built = false;
    this._sig = null;
    if (this._hass) {
      this._build();
      this._update();
      this._loadGraph();
    }
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 6, min_columns: 3, rows: this._compact ? 1 : 2 };
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (!this._built) this._build();
    this._update();
    if (first) this._loadGraph();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._loadGraph(), 5 * 60 * 1000);
    if (this._hass && this._built) {
      this._sig = null; // recalcule les couleurs maintenant que la carte est attachée
      this._update();
      this._loadGraph();
      this._watchSize();
    }
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._ro?.disconnect();
  }

  // Classe de taille selon la largeur réelle de la carte : normal / narrow (<= 270 px) / tiny (<= 215 px)
  _watchSize() {
    this._ro?.disconnect();
    this._ro = new ResizeObserver(() => this._applySize());
    this._ro.observe(this);
    this._applySize();
  }

  _applySize() {
    if (!this._el) return;
    const w = this.getBoundingClientRect().width;
    if (!w) return;
    const size = w <= 215 ? "tiny" : w <= 270 ? "narrow" : "normal";
    if (this._el.card.dataset.size !== size) this._el.card.dataset.size = size;
  }

  /* ---------- Construction du DOM (une seule fois) ---------- */

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>${JRO_STYLE}</style>
      <ha-card class="idle">
        <span class="probe" style="display:none"></span>
        <div class="heat"></div>
        <div class="graph"><svg viewBox="0 0 250 40" preserveAspectRatio="none"></svg></div>
        <div class="main">
          <div class="shape"><ha-icon></ha-icon></div>
          <div class="info"><div class="temp"></div><div class="name"></div></div>
        </div>
        <div class="badges">
          <div class="badge hum hidden"><ha-icon icon="mdi:water"></ha-icon><span></span></div>
          <div class="badge target hidden"><ha-icon icon="mdi:thermometer"></ha-icon><span></span></div>
        </div>
      </ha-card>`;
    this._el = {
      card: root.querySelector("ha-card"),
      probe: root.querySelector(".probe"),
      graph: root.querySelector(".graph"),
      svg: root.querySelector(".graph svg"),
      hum: root.querySelector(".badge.hum"),
      humText: root.querySelector(".badge.hum span"),
      target: root.querySelector(".badge.target"),
      targetText: root.querySelector(".badge.target span"),
      icon: root.querySelector(".shape ha-icon"),
      temp: root.querySelector(".temp"),
      name: root.querySelector(".name"),
    };
    this._el.icon.setAttribute("icon", this._config.icon);
    this._el.name.textContent = this._config.name || "";
    this._el.graph.classList.toggle("hidden", !this._config.show_graph);
    this._el.card.classList.toggle("compact", this._compact);
    this._el.card.classList.toggle("halo", !!this._config.halo);
    this._el.card.classList.toggle("pulse", !!this._config.pulse);
    root.querySelector("ha-card").addEventListener("click", () => {
      const entityId = this._config.climate || this._config.temperature;
      this.dispatchEvent(
        new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true })
      );
    });
    this._built = true;
    this._watchSize();
  }

  /* ---------- Mise à jour des valeurs ---------- */

  _colorFor(value) {
    let color = this._thresholds[0].color;
    for (const t of this._thresholds) if (value >= t.value) color = t.color;
    return color;
  }

  // RGB d'une couleur : hex et rgb() sans passer par le DOM (la carte n'est pas encore attachée
  // quand HA lui donne ses premières données), autres formats (noms, var(--...)) via une sonde.
  _rgbOf(color) {
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
    if (hex) {
      let h = hex[1];
      if (h.length === 3) h = [...h].map((c) => c + c).join("");
      return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    }
    const rgb = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(color.trim());
    if (rgb) return rgb.slice(1, 4).map(Number);
    if (!this.isConnected) return null;
    const probe = this._el.probe;
    probe.style.color = "";
    probe.style.color = color;
    const m = getComputedStyle(probe).color.match(/[\d.]+/g);
    return m ? m.slice(0, 3).map(Number) : null;
  }

  // Icône sombre sur un disque clair (jaune, orange), blanche sur un disque foncé
  _iconColorFor(color) {
    const rgb = this._rgbOf(color);
    if (!rgb) return this._lastIconColor ?? "#fff";
    const [r, g, b] = rgb;
    this._lastIconColor = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? "#1b1b1b" : "#fff";
    return this._lastIconColor;
  }

  _update() {
    const { states } = this._hass;
    const c = this._config;
    const t = states[c.temperature];
    const h = c.humidity ? states[c.humidity] : null;
    const cl = c.climate ? states[c.climate] : null;
    const sig = [t, h, cl];
    if (this._sig && sig.every((s, i) => s === this._sig[i])) return;
    this._sig = sig;

    const el = this._el;

    // Température + couleur
    const val = t ? parseFloat(t.state) : NaN;
    if (Number.isFinite(val)) {
      const unit = t.attributes.unit_of_measurement || "°C";
      el.temp.textContent = `${val.toLocaleString(this._hass.locale?.language, {
        maximumFractionDigits: 1,
      })} ${unit}`;
      const color = this._colorFor(val);
      el.card.style.setProperty("--c", color);
      el.card.style.setProperty("--shape-icon", this._iconColorFor(color));
    } else {
      el.temp.textContent = "—";
      el.card.style.setProperty("--c", "var(--disabled-text-color)");
      el.card.style.setProperty("--shape-icon", this._iconColorFor("var(--disabled-text-color)"));
    }

    // État du radiateur
    const heating = cl?.attributes?.hvac_action === "heating";
    const off = cl?.state === "off";
    el.card.classList.remove("heating", "off", "idle");
    el.card.classList.add(heating ? "heating" : off ? "off" : "idle");

    // Badge consigne
    const setpoint = cl?.attributes?.temperature;
    el.target.classList.toggle("hidden", setpoint == null);
    el.target.classList.toggle("heating", heating);
    if (setpoint != null) el.targetText.textContent = `${setpoint}°C`;

    // La courbe s'arrête avant les badges (ou va au bord s'il n'y en a pas)
    el.card.classList.toggle(
      "has-badges",
      setpoint != null || (h && Number.isFinite(parseFloat(h.state)))
    );

    // Badge humidité
    const hum = h ? parseFloat(h.state) : NaN;
    el.hum.classList.toggle("hidden", !Number.isFinite(hum));
    if (Number.isFinite(hum)) {
      el.humText.textContent = `${Math.round(hum)}%`;
      el.hum.classList.toggle("alert", hum >= c.humidity_alert);
    }
  }

  /* ---------- Courbe (historique HA) ---------- */

  async _loadGraph() {
    const c = this._config;
    if (!c?.show_graph || !this._hass || !this._built) return;
    const end = Date.now();
    const start = end - c.graph_hours * 3600 * 1000;
    try {
      const res = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(start).toISOString(),
        end_time: new Date(end).toISOString(),
        entity_ids: [c.temperature],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      const pts = (res[c.temperature] || [])
        .map((i) => ({
          t: (i.lu ?? Date.parse(i.last_updated ?? i.last_changed) / 1000) * 1000,
          v: parseFloat(i.s ?? i.state),
        }))
        .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v));
      this._drawGraph(pts, start, end);
    } catch (e) {
      // Historique indisponible : on laisse la courbe vide.
    }
  }

  _drawGraph(pts, t0, t1) {
    const svg = this._el.svg;
    if (pts.length < 2) {
      svg.innerHTML = "";
      return;
    }
    const N = 96, W = 250, H = 40, PAD = 6;

    // Rééchantillonnage en N points (dernière valeur connue)
    const vals = [];
    let j = 0;
    let last = pts[0].v;
    for (let i = 0; i < N; i++) {
      const tb = t0 + ((t1 - t0) * (i + 1)) / N;
      while (j < pts.length && pts[j].t <= tb) last = pts[j++].v;
      vals.push(last);
    }

    // Lissage : moyenne glissante sur 7 points
    const sm = vals.map((_, i) => {
      const a = Math.max(0, i - 3), b = Math.min(N - 1, i + 3);
      let sum = 0;
      for (let k = a; k <= b; k++) sum += vals[k];
      return sum / (b - a + 1);
    });
    vals.length = 0;
    vals.push(...sm);

    let min = Math.min(...vals);
    let max = Math.max(...vals);
    if (max - min < 1) {
      const m = (max + min) / 2;
      min = m - 0.5;
      max = m + 0.5;
    }
    const y = (v) => H - PAD - ((v - min) / (max - min)) * (H - 2 * PAD);
    const X = vals.map((_, i) => (i / (N - 1)) * W);
    const Y = vals.map((v) => y(v));
    let d = `M${X[0].toFixed(1)},${Y[0].toFixed(1)}`;
    for (let i = 1; i < N - 1; i++) {
      const xc = (X[i] + X[i + 1]) / 2;
      const yc = (Y[i] + Y[i + 1]) / 2;
      d += ` Q${X[i].toFixed(1)},${Y[i].toFixed(1)} ${xc.toFixed(1)},${yc.toFixed(1)}`;
    }
    d += ` L${X[N - 1].toFixed(1)},${Y[N - 1].toFixed(1)}`;

    // Dégradé vertical : la couleur de la courbe suit les seuils
    const th = this._thresholds;
    const off = (v) => Math.min(1, Math.max(0, (v - min) / (max - min)));
    const stops = [[0, this._colorFor(min)]];
    th.forEach((s, i) => {
      if (i > 0) stops.push([off(s.value), th[i - 1].color]);
      stops.push([off(s.value), s.color]);
    });
    stops.push([1, this._colorFor(max)]);

    svg.innerHTML = `
      <defs>
        <linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${H - PAD}" x2="0" y2="${PAD}">
          ${stops.map(([o, col]) => `<stop offset="${o}" style="stop-color:${col}"/>`).join("")}
        </linearGradient>
      </defs>
      <path d="${d}" fill="none" stroke="url(#g)" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  }
}

if (!customElements.get("jro-room-card")) {
  customElements.define("jro-room-card", JroRoomCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "jro-room-card",
  name: "JRO Room Card",
  description: "Température, humidité, consigne et courbe d'une pièce — seuils de couleur configurables.",
  preview: true,
});

console.info(
  `%c JRO-ROOM-CARD %c v${JRO_VERSION} `,
  "color:white;background:#ff7314;font-weight:700;",
  "color:#ff7314;background:transparent;"
);
