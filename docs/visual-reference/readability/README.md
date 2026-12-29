# Shift readability

The first decision in a fresh shift at 390×844 exposed white answer text on a pale blue button. The left screenshot shows the previous release. The right screenshot shows the same decision after the colour change.

![Comparison of the customer complaint](comparison.webp)

Chromium computed a 1.01:1 contrast ratio for the old answer text against the button. The new answer text measures 12.95:1 at rest and 12.74:1 on hover. The option tags measure at least 6.21:1, the instruction banner 10.5:1 and the tutorial body 8.58:1. The check samples rendered CSS colours on solid surfaces and fails below 4.5:1.

The first pass left the final response partially below the fold on a 320×568 screen. Short portrait layouts now use more of the available height and smaller gaps. The timer stays under the clock. The instruction banner no longer competes with a decision or speech bubble.

- [Desktop menu](1366-intro.webp) and [phone instructions](390-play.webp)
- [Small portrait](320-choices.webp) and [landscape](844-choices.webp)
- [Entrance High](entrance-high.webp), [counters High](counters-high.webp), [top High](top-high.webp) and [entrance Low](entrance-low.webp)

Run against a local preview from the app directory. Set CHROME_PATH for a different Chromium installation.

```sh
APP_URL=http://127.0.0.1:4199/ USE_GPU=1 node scripts/readability_check.mjs
```
