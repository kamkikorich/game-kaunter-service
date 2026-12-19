// Validate every exported GLB with the Khronos glTF Validator (gltf-validator npm package).
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import validator from 'gltf-validator';
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = resolve(here, '../../renders/bench/gltf_validation.json');
const files = [
  join(root, 'assets/gltf/environment/perkeso_keningau_office.glb'),
  ...readdirSync(join(root, 'assets/gltf/characters')).filter(f => f.endsWith('.glb')).sort().map(f => join(root, 'assets/gltf/characters', f)),
];
const results = [];
let errors = 0, warnings = 0;
for (const file of files) {
  const bytes = new Uint8Array(readFileSync(file));
  const report = await validator.validateBytes(bytes, { uri: file.split('/').pop(), maxIssues: 2000 });
  const i = report.issues;
  errors += i.numErrors; warnings += i.numWarnings;
  const detail = {
    file: file.replace(root + '/', ''),
    bytes: bytes.byteLength,
    validatorVersion: report.validatorVersion,
    issues: { errors: i.numErrors, warnings: i.numWarnings, infos: i.numInfos, hints: i.numHints },
    info: { version: report.info?.version, generator: report.info?.generator, animationCount: report.info?.animationCount, materialCount: report.info?.materialCount, drawCallCount: report.info?.drawCallCount, totalTriangleCount: report.info?.totalTriangleCount, totalVertexCount: report.info?.totalVertexCount, maxUVs: report.info?.maxUVs, maxInfluences: report.info?.maxInfluences, maxAttributes: report.info?.maxAttributes, hasSkins: report.info?.hasSkins, hasAnimations: report.info?.hasAnimations, hasMorphTargets: report.info?.hasMorphTargets },
    messages: i.messages.filter(m => m.severity <= 1).slice(0, 12),
  };
  results.push(detail);
  console.log(detail.file, JSON.stringify(detail.issues), 'tris', detail.info.totalTriangleCount, 'anims', detail.info.animationCount, 'warn/err', detail.messages.length);
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), validator: 'gltf-validator', totals: { files: files.length, errors, warnings }, results }, null, 2));
console.log('TOTAL', files.length, 'files', errors, 'errors', warnings, 'warnings');
process.exit(errors > 0 ? 1 : 0);
