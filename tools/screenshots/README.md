# README screenshots

Takes the screenshots of the README from a real Home Assistant: 3 views (default, compact,
compact with graph) on desktop and phone, in the dark and the light theme.

By default the cards show fixed demo values (names, temperatures, a heating radiator, an humidity
alert, a fake history), so the images are always the same and show nothing about your home.
The look itself (theme, fonts, icons, layout) is the real one.

## One-time setup

1. **Test dashboard.** In Home Assistant, create a dashboard with the URL `jro-dev`, open its raw
   configuration editor and paste the three views (`default`, `compact`, `compact-graph`) of your
   test dashboard. Each view holds four `jro-room-card` named `Kitchen`, `Office`, `Bedroom`
   and `Landing`: the demo values are matched on those names.
2. **Token.** In your Home Assistant profile (Security tab), create a *long-lived access token*.
3. **Install.** In this folder:

   ```
   npm install
   npx playwright install chromium
   ```

   If Chrome is already installed, you can skip the second command and set `BROWSER_CHANNEL=chrome`
   in `.env`.
4. **Configure.** Copy `.env.example` to `.env` and fill in `HA_URL` and `HA_TOKEN`.
   `.env` is ignored by Git. The token gives full access to your Home Assistant: never commit it
   or share it, and delete it from your profile if you stop using the script.

## Run

```
npm run shots
```

| Option | Effect |
|---|---|
| `--views default,compact` | only some views |
| `--devices phone` | only `desktop` or `phone` |
| `--themes dark` | only `dark` or `light` |
| `--real` | keep the real values of your home |
| `--no-copy` | do not copy the README images into `docs/images/` |

All images go to `out/`. The ones the README uses are also copied into `../../docs/images/`:

| `out/` | `docs/images/` |
|---|---|
| `default-dark-desktop.png` | `default.png` |
| `default-light-desktop.png` | `default-light.png` |
| `compact-dark-desktop.png` | `compact.png` |
| `compact-graph-dark-desktop.png` | `compact-graph.png` |
| `default-dark-phone.png` | `phone-default.png` |
| `compact-graph-dark-phone.png` | `phone-compact-graph.png` |

## Troubleshooting

- **Home Assistant asks for a login**: check `HA_URL` (same address as in your browser) and `HA_TOKEN`.
- **Custom element doesn't exist: jro-room-card**: the card is not loaded as a dashboard resource
  on this Home Assistant.
- **No jro-room-card found**: `HA_DASHBOARD` must match the URL of the test dashboard, and the
  view paths must be `default`, `compact` and `compact-graph`.
