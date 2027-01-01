# Keg Lords

A 480x320 GBA-style pixel pirate adventure PWA: sail a painted open sea of 106 live charts, step into scenic island dioramas, dig up treasure, play short minigames, build a crew hoard, and chase pirate ranks, guild milestones, and the Mister McFly XXVI story arc. Zero build step; vanilla HTML/CSS/JS.

## Run locally

```bash
npm start                     # python3 -m http.server 3000
# open http://127.0.0.1:3000/
```

Or serve the repo root with any static server. Install dev dependencies with `npm ci` for the audit and headless gate.

## Verify

```bash
npm run audit    # syntax check all JS/MJS, island audit, zero legacy foot-mode refs
npm run gate     # headless Chromium flow at 390x844 and 844x390
npm test         # audit + gate
```

`npm run gate` drives Title → New Voyage → Captain → Cast-off → Sail → Diorama/sheet/book → Mobile dialogue → Minigame → Explore/Trail, saves fresh captures under `verify_shots/`, and writes `verify_shots/gate-report.json`. CI runs `npm run audit` and the Chromium gate on push/PR via `.github/workflows/gate.yml`; the gate report and captures are uploaded as artifacts. If Chromium cannot launch, the gate writes a fatal report and exits non-zero rather than inventing results.

For the gate locally, install Chromium with `npx playwright install --with-deps chromium` (or set `KL_CHROME`, with optional `KL_LIB_PATH` for custom builds). `node tools/audit-islands.js` is also runnable directly for the full island calibration report. Latest audit facts: `node --check` passes for all 85 JS/MJS files, raster coverage 106/106 (100%), moorings aligned 106/106, 108 map folders / 784 pins (106 live charts), zero procedural fallbacks, zero floating pins.

## Controls

- **Touch:** on-screen d-pad + A/B; tap chart pins and dialogue panels; pinch/drag on island dioramas.
- **Keyboard:** arrows/WASD to steer or navigate, Z/Space = A, X/Shift = B, M = map, Esc = back.
- **Opening:** pick a captain, tap the bottle, tap Larinna, buy the starter sloop, then sail to K-11; cast-off can be skipped with the top-right SKIP plate (or A/B).

## Cloud and saves

Local play works offline in `localStorage`. `js/supabase-config.js` ships a configured Supabase project URL and public anon key for optional accounts, shared crew worlds, and cloud saves (RLS-protected; never put a `service_role` key there). The cloud payload now includes the timestamped `kl_arc_v1` story-milestone snapshot at `wallet.arc`, merged by true-flag union so one-time story progress does not reset across devices. Apply `supabase/schema.sql` (then `supabase/restore_spend.sql` for K-11 restoration prices `supabase/ship_crew.sql` for joining a crewmate's ship `supabase/ship_fights.sql` for fights aboard it and `supabase/ship_helm.sql` for the shared helm and course lock) in the Supabase SQL editor, and configure Auth redirect URLs for your deployed origin.

## Friends beta: trust model and Supabase settings

Share `PLAYTEST_GUIDE.md` with testers. This beta is for trusted friends only:

- The economy RPCs trust the client. Amounts such as `kl_hoard_add` are what the phone reports.
- Offline crew state lives on the device. Clearing site data erases an unbound save.
- `kl_reset_world` is founder only (`FOUNDER_ONLY`) and wipes the shared world.
- Row level security limits each crew's rows to its members.

In the Supabase dashboard (the project is shared with other apps, so add to these settings rather than replacing them):

- **Authentication, URL Configuration, Redirect URLs:** add `https://keg-lords.vercel.app/**`. Confirmation and reset links use the page address without `?invite=`; the app stores the invite code on first load, in that browser only.
- **Authentication, e-mail:** the built-in mailer delivers only to your Supabase team's addresses. Friends need either custom SMTP or **Confirm email** turned off.
- Run order for a fresh database: `supabase/schema.sql`. For an older one: `supabase/migrate_p0_pass1.sql`, then `supabase/restore_spend.sql`.

## Project map

- `index.html`, `sw.js` — app shell and offline cache (`keg-lords-v218`)
- `js/` — game runtime (sailing, charts/dioramas, minigames, progression, story, cloud sync)
- `maps/`, `worldMap.json` — painted charts and calibrated hotspot/secret data
- `tools/audit.mjs`, `tools/gate.mjs`, `tools/audit-islands.js` — repeatable gates
- `verify_shots/` — saved verification captures and the latest `gate-report.json` written by the gate
- `HANDOFF.md` — current systems, cloud/Supabase status, and known limits
