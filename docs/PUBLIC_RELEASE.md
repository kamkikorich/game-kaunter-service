# Public release checklist — fictional browser game

**Release status: NO-GO for unrestricted publication until the gates below are signed off.** This is a fictional game, not an official PERKESO service, legal advice, training certification or real performance assessment.

## 1. Quality and distribution

- [ ] Run `npm ci`, `npm test`, `npm run build` and `npm run validate` in `app/`. Automated CI covers the lockfile installation, unit tests, typecheck/build, bundled runtime notices and the lightweight campaign browser check. CI does **not** deploy the game or publish a distribution artifact.
- [ ] Run the browser checks specified in `AGENTS.md` and any new feature checks against the built app. Verify a complete win and loss, replay, reset, tutorial, mute, Pause/Resume and local-storage errors. Confirm zero critical console errors, missing fonts or GLBs.
- [ ] From a clean device with hardware acceleration, record load time, renderer, frame rate, frame-time percentiles and draw calls under a busy shift. The existing SwiftShader results are not hardware evidence. The initial GLB payload is about 59 MB; verify on slower mobile connections, not only cached desktop runs.
- [ ] Provisional usability targets (not yet achieved or certified): MSI GF62 8RC / GTX 1050 at 1280×720 Lite — sustained ≥30 fps; RTX 4080 at 1440×900 High — sustained ≥60 fps; a representative midrange Android device at native portrait Lite — sustained ≥30 fps with no input stalls. The lightweight 2D mode is the preferred no-WebGL alternative and has already passed a headless browser gameplay check, not a physical-phone benchmark. Reassess these targets with owner sign-off if measured hardware cannot sustain them.
- [ ] Play a full shift on the MSI and physical Android device: rotate, prioritize, scroll the panel, pause, change views and share. Check portrait/landscape, 390×844 layout, text zoom, keyboard/focus states, reduced motion, contrast, tap target sizes, and WebGL failure or context loss recovery.
- [ ] Conduct a small consent-based qualitative playtest (first-time and returning players): can players start unaided, understand the cost of a missed service, explain the fairness and staff-rest trade-off, and voluntarily choose another scenario? Collect only anonymous feedback; do not treat time spent or compulsive play as success.

## 2. Privacy and ethical replayability

- [ ] Keep all staff, visitors, cases, tickets, layouts and invented rules synthetic, per `AGENTS.md`. Do not import records, identifiers, photos, or production data. Do not connect to ASSIST, official identity/claim systems, analytics, advertising or a leaderboard.
- [ ] Local progress is private to the browser profile, not proof of achievement or a verified score. Provide clear explanations of local storage and browser-data removal; confirm private mode and disabled local storage do not crash gameplay.
- [ ] Share only a player-initiated, optional score summary and a normal public HTTPS game link with allowlisted challenge/mode parameters. Do not include personal information, detailed per-visitor records, debug state, cookies, tokens, storage dumps, or internal paths. Test the recipient's link in a clean browser; it should start an independent game, not import another player's records.
- [ ] No streak-loss punishments, purchase pressure, loot boxes, forced social competition or manipulation of children. Short standalone sessions and clear stop/replay choices are the desired replay loop.
- [ ] Retain the fictional/non-official notice on welcome, gameplay and sharing text. Never use this game to decide statutory eligibility, benefit, contribution or enforcement outcomes.

## 3. Identity, rights and legal review

- [ ] Obtain documented permission for public use of the PERKESO name, location identity, signage or any other real marks. Otherwise prepare a distinctly fictional, unbranded public edition and review visuals as well as copy; changing only the page title is not enough.
- [ ] Decide and document the project's own distribution terms. No project licence or public redistribution rights are assumed by the inclusion of third-party notices.
- [ ] Review asset provenance, texture/signage source rights, fonts and software dependencies against `docs/ASSET_LICENSES.md` and `THIRD_PARTY_NOTICES.md`. The build includes complete runtime three.js MIT and Manrope OFL licence texts in `dist/licenses/`; this is necessary but not a substitute for a full rights review.
- [ ] Obtain owner sign-off that scripts, story dialogue and visuals do not misrepresent office procedure or imply an endorsement.

## 4. Controlled sharing, after approval

- [ ] Deploy only the verified `app/dist/` static output to the approved HTTPS test host; do not upload source Blender files, local references, logs, credentials or other personal material. Keep `licenses/` intact.
- [ ] Check the root and intended deployment subpath, reload, fonts/assets, deep links, new visitors, share destination and the absence of outbound account/production requests using the browser network inspector.
- [ ] Record version/commit, build date, host, rights approval, device evidence, outstanding limitations and rollback plan in `PROGRESS.md`.
- [ ] Obtain explicit approval before enabling a public Pages/hosting deployment or asking players outside the test group to share the URL.
