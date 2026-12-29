// Verify that the four graphics presets are functional renderer states, not cosmetic labels.
// Usage: node scripts/quality_check.mjs [out.json]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const out = process.argv[2] || '../renders/bench/quality_presets.json';
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({ headless: true, executablePath, args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
await page.goto(base + '?scenario=busy&autoplay=0&labels=0&quality=low', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__OFFICE__?.ready === true || window.__OFFICE__?.error, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach(e => e.remove()));

const expected = {
  low: { shadowMapSize: 0, rectLightsActive: 0, animationStride: 2, minPixelRatio: 0.65, maxPixelRatio: 0.9 },
  medium: { shadowMapSize: 512, rectLightsActive: 3, animationStride: 1, minPixelRatio: 1, maxPixelRatio: 1.35 },
  high: { shadowMapSize: 1024, rectLightsActive: 6, animationStride: 1, minPixelRatio: 1, maxPixelRatio: 1.5 },
  ultra: { shadowMapSize: 2048, rectLightsActive: 10, animationStride: 1, minPixelRatio: 1, maxPixelRatio: 2.0 },
};
const rows = [];
const failures = [];
for (const q of Object.keys(expected)) {
  const stats = await page.evaluate(async (quality) => {
    const api = window.__OFFICE__;
    api.setQuality(quality);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const materials = new Map();
    api.scene.environmentRoot.traverse((object) => {
      if (!object.isMesh) return;
      for (const material of [object.material].flat()) materials.set(material.name, material);
    });
    const tile = materials.get('env_floor_public');
    const oak = materials.get('env_wood_oak');
    const walnut = materials.get('env_wood_walnut');
    return {
      ...api.getStats().scene,
      floorContact: Boolean(tile?.aoMap),
      surfaceRoughness: Boolean(tile?.roughnessMap && oak?.roughnessMap && walnut?.roughnessMap === oak.roughnessMap),
      surfaceNormals: Boolean(tile?.normalMap && oak?.normalMap && walnut?.normalMap === oak.normalMap),
    };
  }, q);
  const exp = expected[q];
  const row = { quality: q, ...stats };
  rows.push(row);
  for (const key of ['shadowMapSize', 'rectLightsActive', 'animationStride']) {
    if (stats[key] !== exp[key]) failures.push(`${q}.${key}: expected ${exp[key]}, got ${stats[key]}`);
  }
  if (stats.quality !== q) failures.push(`${q}.quality: expected ${q}, got ${stats.quality}`);
  if (stats.pixelRatio < exp.minPixelRatio - 0.001) failures.push(`${q}.pixelRatio below floor: ${stats.pixelRatio} < ${exp.minPixelRatio}`);
  if (!(stats.pixelRatio <= exp.maxPixelRatio + 0.001)) failures.push(`${q}.pixelRatio above cap: ${stats.pixelRatio} > ${exp.maxPixelRatio}`);
  if (!stats.floorContact) failures.push(`${q}: floor contact texture missing`);
  if (stats.surfaceRoughness !== (q !== 'low')) failures.push(`${q}: unexpected surface roughness map state`);
  if (stats.surfaceNormals !== (q === 'high' || q === 'ultra')) failures.push(`${q}: unexpected surface normal map state`);
}

const aliases = await page.evaluate(() => {
  window.__OFFICE__.setQuality('lite');
  const lite = window.__OFFICE__.getStats().scene.quality;
  window.__OFFICE__.setQuality('balanced');
  const balanced = window.__OFFICE__.getStats().scene.quality;
  window.__OFFICE__.setQuality('high');
  return { lite, balanced };
});
if (aliases.lite !== 'low') failures.push(`alias lite mapped to ${aliases.lite}`);
if (aliases.balanced !== 'medium') failures.push(`alias balanced mapped to ${aliases.balanced}`);

const sharing = rows[0] ?? {};
if (!(sharing.characterTexturesAfterSharing > 0 && sharing.characterTexturesAfterSharing < sharing.characterTexturesBeforeSharing)) {
  failures.push(`character textures are not runtime-shared: ${sharing.characterTexturesBeforeSharing} -> ${sharing.characterTexturesAfterSharing}`);
}
if (!(sharing.characterMaterialsAfterSharing > 0 && sharing.characterMaterialsAfterSharing < sharing.characterMaterialsBeforeSharing)) {
  failures.push(`character materials are not runtime-shared: ${sharing.characterMaterialsBeforeSharing} -> ${sharing.characterMaterialsAfterSharing}`);
}

const options = await page.evaluate(() => [...document.querySelectorAll('#quality-select option')].map((o) => o.value));
for (const q of ['low', 'medium', 'high', 'ultra']) {
  if (!options.includes(q)) failures.push(`quality select missing ${q}`);
}

const payload = { ok: failures.length === 0 && errors.length === 0, generatedAt: new Date().toISOString(), rows, aliases, options, failures, errors };
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ out, ok: payload.ok, rows: rows.map((r) => ({ q: r.quality, shadow: r.shadowMapSize, rect: r.rectLightsActive, stride: r.animationStride, pr: r.pixelRatio, texShare: `${r.characterTexturesBeforeSharing}→${r.characterTexturesAfterSharing}`, matShare: `${r.characterMaterialsBeforeSharing}→${r.characterMaterialsAfterSharing}` })), failures, errors: errors.length }));
await browser.close();
process.exit(payload.ok ? 0 : 1);
