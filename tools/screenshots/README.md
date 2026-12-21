# README screenshots

Takes the screenshots of the README from a real Home Assistant.

## Naming

Every image is named `<layout>-<theme>-<device>.png`, for example `compact-graph-dark-phone.png`.

| Part | Values |
|---|---|
| layout | `compact-graph` (the default), `compact-nograph`, `large-graph`, `large-nograph` |
| theme | `dark`, `light` |
| device | `desktop`, `phone` |

The layout is built from two options of the card: `compact` (`compact` or `large`) and `show_graph`
(`graph` or `nograph`). It is also the path of the matching view in the test dashboard.

## The images

By default the script takes exactly the five images the README uses: four in the dark theme and one in the light theme.
They are written to `out/` and copied, with the same name, to `docs/images/`.

| File | Content |
|---|---|
| `compact-graph-dark-desktop.png` | the default layout, on desktop |
| `compact-graph-dark-phone.png` | the default layout, on a phone |
| `compact-graph-light-desktop.png` | the default layout, light theme |
| `compact-nograph-dark-desktop.png` | one row without graph |
| `large-graph-dark-desktop.png` | the large layout |

With `--all` it takes the complete set: 4 layouts x desktop and phone x dark and light, that is
16 images. They stay in `out/`, to check every case (the light theme for example), and are not copied.

The cards show fixed demo values (names, temperatures, a heating radiator, a humidity alert, a fake
history), so the images are always the same and show nothing about your home. The look itself
(theme, fonts, icons, layout) is the real one of your Home Assistant.

Before every screenshot the script checks that the cards really have the expected layout.
Without it, a missing view in the test dashboard would silently give a copy of the first view,
because Home Assistant shows the first view when a path doesn't exist.

At the end it compares the images the READMEs use with the files of `docs/images/`, and lists what
is missing or unused.

## One-time setup

1. **Test dashboard.** In Home Assistant, create a dashboard with the URL `jro-dev`, open its raw
   configuration editor and replace everything with the content of `jro-dev-dashboard.yaml`.
   It has four views, named like the layouts (`compact-graph`, `compact-nograph`, `large-graph`,
   `large-nograph`), each holding four `jro-room-card` named `Kitchen`, `Office`, `Bedroom` and
   `Landing`. The demo values are matched on those names.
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
| `--all` | the complete set (16 images), for checking |
| `--views large-graph` | only some layouts |
| `--devices phone` | only `desktop` or `phone` |
| `--themes light` | only `dark` or `light` |
| `--real` | keep the real values of your home |
| `--no-copy` | do not copy the README images into `docs/images/` |
| `--clean` | delete the files of `docs/images/` that no README uses |
| `--no-version-check` | do not compare the card loaded by Home Assistant with the local `jro-room-card.js` |

The `out/` folder is emptied at the start of each run. For example `npm run shots -- --all --themes light`
takes the light theme only, for checking.

## Troubleshooting

- **Home Assistant asks for a login**: check `HA_URL` (same address as in your browser) and `HA_TOKEN`.
- **Custom element doesn't exist: jro-room-card**: the card is not loaded as a dashboard resource
  on this Home Assistant.
- **Home Assistant loads the card ... but your local jro-room-card.js is ...**: the images show the card
  installed in Home Assistant, not the local file. Copy the local file to Home Assistant (for example
  over `/config/www/community/jro-room-card/jro-room-card.js`) and run the script again.
- **No jro-room-card found**: `HA_DASHBOARD` must match the URL of the test dashboard.
- **The view ... does not show the expected layout**: the dashboard is not up to date. Paste the
  latest `jro-dev-dashboard.yaml`, with its four view paths.
