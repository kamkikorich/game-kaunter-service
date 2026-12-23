# Rendering performance

Measured 23 December 2026 on local production preview. **PHYSICAL_DEVICE_VALIDATION_PENDING** for OPPO Reno 11 5G.

## Test conditions

Headless Chromium used the host AMD Ryzen 7 7800X3D integrated GPU via ANGLE and WebGL 2. Touch emulation used a 390 × 844 CSS viewport at DPR 2. A fresh browser context opened the app on loopback, tapped the Shift button, waited for camera control and settled for 1.2 seconds. The game then sampled 12 seconds of live play with its existing benchmark. This represents opening traffic. Peak crowds, long sessions, thermal throttling and mobile battery life need separate measurements.

The baseline at `51fe031` used bundle `index-DEluM0wV.js`. Automatic quality selected Medium. The renderer capped the drawing buffer at 390 × 844.

| Metric | Baseline |
| --- | ---: |
| Time to game ready (ms) | 1,173.8 |
| Resource transfers through ready (bytes) | 15,573,534 |
| Frames | 720 |
| Average FPS | 60.00 |
| 1% low FPS | 59.52 |
| p95 frame interval (ms) | 16.7 |
| Final draw calls | 541 |
| Final triangles | 754,581 |
| Renderer textures / geometries | 323 / 283 |
| JS heap start → end (bytes) | 40,387,196 → 44,927,796 |
| Uncaught page errors | 0 |

Draw calls and triangles are a single sample after the benchmark's synchronous probes. Shadow updates alternate on Medium, so the last frame can carry a different cost. JS heap samples use Chromium's Performance domain without forced garbage collection. The scene estimated 229,854,836 bytes of decoded texture surfaces and 12,868,326 bytes of geometry at baseline. These estimates omit driver allocations and render targets. A short heap sample cannot establish whether memory leaks over time.

## Changes

- Active mobile play targets 60 FPS. Low quality and paused mobile menus target 30 FPS. Desktop stays unrestricted. Display timing uses fractional deadlines to avoid accumulated drift and discards missed frames after long interruptions.
- The adaptive controller allows for the intended frame interval. At a stable 30 FPS it previously would have treated 33.3 ms per frame as a reason to keep reducing resolution. Healthy capped play can now restore resolution after a transient slowdown.
- Low on mobile evaluates character poses each rendered frame to retain 30 Hz animation. The existing fixed-step simulation still advances from elapsed time.
- The focused device and pacing suite passed 12 tests, including synthetic 60, 90, 120 and 144 Hz display callbacks. TypeScript completed with no errors. Synthetic tests verify the scheduling logic only.

## Reproduction

From `app/`, build and start a production preview with `npm run build` and `npm run preview`. With other graphics-intensive tests stopped, run each command in a separate session against that preview. Set `CHROME_PATH` if necessary.

```sh
node scripts/perf_community.mjs
BENCH_QUALITY=low node scripts/perf_community.mjs
```

The harness writes JSON and a screenshot under ignored `renders/qa/perf_community_*`. The original baseline used the same start, timing and measurement sequence before this helper was checked in. A successful capture indicates the game ran, advanced and stayed within its frame cap. It does not certify a particular phone or guarantee a minimum frame rate.
