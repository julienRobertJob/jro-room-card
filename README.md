# JRO Room Card

[![GitHub release](https://img.shields.io/github/v/release/julienRobertJob/jro-room-card?style=for-the-badge)](https://github.com/julienRobertJob/jro-room-card/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg?style=for-the-badge)](LICENSE)
[![Validate](https://img.shields.io/github/actions/workflow/status/julienRobertJob/jro-room-card/validate.yml?style=for-the-badge&label=checks)](https://github.com/julienRobertJob/jro-room-card/actions/workflows/validate.yml)

A compact Lovelace card for Home Assistant that shows one room on a single row: temperature, humidity, heating setpoint and a 24-hour history line. The icon and the line change color with the temperature, and a colored line along the bottom of the card shows when the radiator is heating.

No dependencies: it does not need Mushroom, mini-graph-card or card_mod.

[Français](README.fr.md)

[![Open your Home Assistant instance and open this repository in the Home Assistant Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=julienRobertJob&repository=jro-room-card&category=plugin)

![Four rooms, one row each, dark theme](docs/images/compact-graph-dark-desktop.png)

## Features

- **One row per room**, 56 px high, made for sections views and phones.
- **Temperature** with a color scale you define (`color_thresholds`), applied to the icon and the history line.
- **Humidity badge** that turns red above a threshold you choose.
- **Setpoint badge** read from a `climate` entity.
- **Radiator state at a glance**: a colored line along the bottom of the card while the radiator is heating. The line and the halo pulse gently (`pulse: false` to stop it).
- **Halo** around the icon, which you can turn off (`halo: false`).
- **History line** over the last 1 to 168 hours, drawn from the Home Assistant recorder, colored by your thresholds.
- **Responsive**: adapts to narrow columns, down to about 150 px wide.
- **Visual editor** for the main options.
- Follows your theme and respects `prefers-reduced-motion`.

It works in dark and light themes, with the same colors in both. The icon turns dark or white depending on its color, so it stays readable.

## Layouts

The default layout is one row with the history line. Two options give four layouts: `compact` (one row or a larger card) and `show_graph`.

| Layout | Options | Look |
|---|---|---|
| Compact with graph (default) | – | one row, with the graph |
| Compact without graph | `show_graph: false` | one row, no graph |
| Large with graph | `compact: false` | taller card, bigger icon and text |
| Large without graph | `compact: false` and `show_graph: false` | taller card, no graph |

![One row, no graph](docs/images/compact-nograph-dark-desktop.png)

![Large layout](docs/images/large-graph-dark-desktop.png)

### Light theme

![Compact layout, light theme](docs/images/compact-graph-light-desktop.png)

### On a phone

The card measures its own width and shrinks the icon, text and badges on narrow columns, such as a half-width card on a phone. Below about 215 px, the graph shrinks to the space left between the text and the badges.

![Default layout on a phone](docs/images/compact-graph-dark-phone.png)

## Installation

### Home Assistant Marketplace or HACS (recommended)

Use the button at the top of this page, or add the repository by hand:

1. Open **Settings → Marketplace** (or **HACS**) → menu **⋮** → **Custom repositories**.
2. Paste `https://github.com/julienRobertJob/jro-room-card`, choose the type **Dashboard** (called *Plugin* in older versions), then **Add**.
3. Download **JRO Room Card**.
4. Reload your browser (Ctrl+F5). The dashboard resource is added for you.

If you manage dashboard resources in YAML, add this one yourself:

```yaml
lovelace:
  resources:
    - url: /local/community/jro-room-card/jro-room-card.js
      type: module
```

### Manual

1. Download `jro-room-card.js` from the [latest release](https://github.com/julienRobertJob/jro-room-card/releases/latest) and copy it to `/config/www/`.
2. Open **Settings → Dashboards → ⋮ → Resources** (turn on *Advanced mode* in your profile if you don't see it).
3. Add the URL `/local/jro-room-card.js` with the type **JavaScript module**.
4. Reload your browser.

## Usage

Add a card from the picker (search for *JRO Room Card*) or paste YAML:

```yaml
type: custom:jro-room-card
name: Kitchen
icon: mdi:stove
temperature: sensor.kitchen_temperature
humidity: sensor.kitchen_humidity
climate: climate.kitchen_radiator
```

Only `temperature` is required. More examples are in [`examples/`](examples).

## Options

| Option | Type | Default | Description |
|---|---|---|---|
| `temperature` | entity | **required** | Temperature sensor. |
| `name` | string | – | Name shown above the temperature. |
| `icon` | icon | `mdi:thermometer` | Any `mdi:` or other Home Assistant icon. |
| `humidity` | entity | – | Humidity sensor. Shows the humidity badge. |
| `climate` | entity | – | Radiator or thermostat. Shows the setpoint badge and the heating line. |
| `pulse` | boolean | `true` | Gentle pulse of the heating line and of the halo while the radiator is heating. Off when your device asks for reduced motion. |
| `halo` | boolean | `true` | Halo around the icon, except when the radiator is off. Set to `false` to remove it. |
| `show_graph` | boolean | `true` | Show the history line. |
| `graph_hours` | number | `24` | Hours of history in the line (1 to 168). |
| `compact` | boolean | `true` | One-row layout. Set to `false` for the large layout. |
| `humidity_alert` | number | `65` | Humidity (%) from which the badge turns red. |
| `color_thresholds` | list | see below | Temperature color scale. |

The visual editor covers every option except `color_thresholds`, which you edit in YAML.

### Color thresholds

Each entry is `{ value, color }`. The card uses the color of the last threshold whose `value` is lower than or equal to the temperature. Colors accept hex values, CSS names and `var(--...)`.

Default scale:

```yaml
color_thresholds:
  - { value: -100, color: "#008cff" }   # below 17
  - { value: 17,   color: "#ffd228" }   # 17 to 18
  - { value: 18,   color: "#ff9628" }   # 18 to 20
  - { value: 20,   color: "#ff7314" }   # 20 to 22
  - { value: 22,   color: "#ff2828" }   # 22 and above
```

Start the list with a very low value (such as `-100`) so every temperature has a color.

## Behavior

- **Radiator states** come from the `climate` entity: `hvac_action: heating` is *heating* (colored line at the bottom, setpoint badge in red), state `off` is *off* (no halo), anything else is *idle*. Without a `climate` entity the card stays in *idle*. The card does not compare the temperature with the setpoint: it trusts what the radiator reports.
- **Setpoint badge** appears when the `climate` entity has a `temperature` attribute.
- **Graph** needs the temperature sensor to be recorded by the [recorder](https://www.home-assistant.io/integrations/recorder/). It refreshes every five minutes. When no badge is shown, the line extends to the right edge.
- **Unavailable sensor**: the card shows `—` and a neutral color.
- **Tap** opens the more-info dialog of the `climate` entity, or of the temperature sensor if there is none.
- **Height**: in a sections view, the default layout takes one row and the large one takes two. If you set `grid_options` yourself, remove `rows: auto` to keep the card on one row.

## Theming

The card reads these Home Assistant theme variables, so it follows your theme:

`--primary-text-color`, `--secondary-text-color`, `--disabled-text-color`, `--card-background-color`, `--ha-card-border-radius`, `--primary-color`, `--blue-color`, `--red-color`.

## Troubleshooting

**Custom element doesn't exist: jro-room-card**
The resource is not loaded. Check **Settings → Dashboards → Resources**, then reload the browser without cache (Ctrl+F5). On the mobile app, clear the frontend cache in the app settings.

**The graph is empty**
Make sure the sensor is recorded (it is not excluded in your `recorder` configuration) and has some history. A sensor that just appeared needs a few readings.

**The visual editor shows empty fields**
The editor needs a recent Home Assistant. Use YAML on older versions.

**The humidity badge is missing**
It only appears when `humidity` is set and the sensor has a numeric state.

## Development

The card is a single plain JavaScript file with no build step. Check it with `node --check jro-room-card.js`.

The README images are generated from a real Home Assistant by a script, see [`tools/screenshots`](tools/screenshots/README.md). The release steps are in [`RELEASING.md`](RELEASING.md).

## Contributing

Issues and pull requests are welcome. For a bug, please include your card YAML, your Home Assistant version and a screenshot.

## License

[MIT](LICENSE)
