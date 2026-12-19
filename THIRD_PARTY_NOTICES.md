# Third-Party Notices

This project uses the following third-party software, fonts and asset foundations. This notice is a summary; refer to each package's licence file for governing terms.

## Runtime

### three.js 0.187.0 — MIT
Copyright © 2010-2026 three.js authors. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

### Manrope (via @fontsource-variable/manrope 5.3.2, package MIT) — SIL Open Font License 1.1
Manrope font by Mikhail Sharanda and contributors. The OFL permits bundling/embedding and requires the copyright notice and licence to accompany redistribution of the font software. See `app/node_modules/@fontsource-variable/manrope/LICENSE` for the full text. The font package itself is distributed under the OFL-1.1 metadata in its package.json.

## Build, test and validation tooling (not part of the runtime app unless noted)

- **Vite 8.4.4** — MIT.
- **TypeScript 5.9.3** — Apache License 2.0.
- **Vitest 5.1.2** — MIT.
- **Playwright-core 1.66.1** — Apache License 2.0.
- **gltf-validator 2.0.0-dev.3.10** — Apache License 2.0 (Khronos glTF Validator).
- **@types/three 0.187.0**, **@types/node 26.6.12** — MIT (type definitions only).
- Transitive dependencies are listed in `app/package-lock.json`; audit them before redistribution.

## Asset foundations

- **MPFB 2.0.18** (MakeHuman Community / Joel Palmius) — GNU General Public License v3.0 or later. Used as a local Blender build tool; not redistributed in this repository's app. Source: <https://extensions.blender.org/add-ons/mpfb/>.
- **MakeHuman system assets** — CC0 per the asset pack listing at <https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html>. Some newer MakeHuman community packs include CC-BY material; check any future downloads individually.
- **Blender 5.3.1** (GPL-2.0-or-later) — used as a build/render tool; not redistributed.
- **DejaVu fonts** — permissive licence (Bitstream Vera derivatives); used only to rasterize text into baked textures. See the DejaVu licence for details.
- **Noto Sans fonts** — SIL Open Font License 1.1; used only to rasterize labels in evidence composites.
- **Quaternius modular character packs** — CC0; evaluated as an alternative, not included.

## Data and fictional content

All office dimensions, plans, signs, badges, names, roles, ticket categories, queue policies, timings and scenarios are synthetic Phase 0 design placeholders. No real personal data, official PERKESO emblem/logo, production schema or verified operating procedure is redistributed here. The name "PERKESO Keningau" is used only in a fictional prototype context; obtain permission for any real-world deployment.

## Development tools (not distributed)

Blender, Node.js, npm, Python, Pillow, numpy, ffmpeg, ImageMagick, Chromium/Chrome, and Linux system packages are used to build and verify the project. Their licences apply to those tools, not to this repository's original outputs.
