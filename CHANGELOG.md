# Changelog

## 1.0.0

First public release.

- Room card with temperature, humidity badge, heating setpoint badge and a 24 h history line.
- Temperature color thresholds (`color_thresholds`) applied to the icon, its halo and the line.
- Radiator states: colored band at the bottom while heating; same static icon halo at rest and while heating; no halo when off.
- Humidity alert badge (`humidity_alert`), setpoint badge in red while heating.
- One-row layout by default (`compact: true`), with or without the graph; `compact: false` gives the large layout.
- Responsive sizes for narrow cards (down to about 150 px).
- Visual editor for the main options.
- No dependencies (no Mushroom, mini-graph-card or card_mod).
