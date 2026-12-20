// Optimize the shipping GLB set with the programmatic gltf-transform SDK: meshopt compression,
// WebP textures, quantization, welding, conservative simplification, animation resampling and pruning.
//
// Usage:
//   node scripts/optimize_gltf_assets.mjs
//   node scripts/optimize_gltf_assets.mjs --force --character-ratio 0.5 --character-error 0.002
//   node scripts/optimize_gltf_assets.mjs --src /tmp/original-gltf --out /tmp/optimized-gltf --report /tmp/report.json
//
// The command is intentionally idempotent: files that already use EXT_meshopt_compression are
// skipped unless --force is passed. This prevents repeated lossy texture recompression.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import validator from 'gltf-validator';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup,
  flatten,
  instance as instanceTransform,
  join as joinTransform,
  meshopt,
  palette,
  prune,
  resample,
  simplify,
  sparse,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { ready as resampleReady, resample as resampleWASM } from 'keyframe-resample';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');

function parseArgs(argv) {
  const out = { force: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--force') out.force = true;
    else if (a.startsWith('--')) {
      const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      out[key] = argv[i + 1];
      i += 1;
    }
  }
  return out;
}

const opt = parseArgs(process.argv.slice(2));
const srcRoot = resolve(process.cwd(), opt.src ?? join(repoRoot, 'assets/gltf'));
const outRoot = resolve(process.cwd(), opt.out ?? join(repoRoot, 'assets/gltf'));
const reportPath = resolve(process.cwd(), opt.report ?? join(repoRoot, 'docs/data/optimized_asset_stats.json'));
const textureSize = String(opt.textureSize ?? '1024');
const characterRatio = String(opt.characterRatio ?? '0.5');
const characterError = String(opt.characterError ?? '0.002');
const environmentRatio = String(opt.environmentRatio ?? '0.5');
const environmentError = String(opt.environmentError ?? '0.002');

function glbJson(path) {
  const buf = readFileSync(path);
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw new Error(`${path} is not a GLB`);
  const jsonLength = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + jsonLength).toString('utf8'));
}

function inspect(path) {
  const g = glbJson(path);
  const accessors = g.accessors ?? [];
  let triangles = 0;
  let primitives = 0;
  for (const mesh of g.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      primitives += 1;
      if (primitive.indices !== undefined) triangles += Math.floor((accessors[primitive.indices]?.count ?? 0) / 3);
      else if (primitive.attributes?.POSITION !== undefined) triangles += Math.floor((accessors[primitive.attributes.POSITION]?.count ?? 0) / 3);
    }
  }
  return {
    bytes: statSync(path).size,
    nodes: (g.nodes ?? []).length,
    nodeNames: (g.nodes ?? []).map((n) => n.name ?? ''),
    meshes: (g.meshes ?? []).length,
    primitives,
    materials: (g.materials ?? []).length,
    images: (g.images ?? []).length,
    triangles,
    animations: (g.animations ?? []).map((a) => a.name ?? ''),
    animationChannels: (g.animations ?? []).reduce((n, a) => n + (a.channels ?? []).length, 0),
    extensions: g.extensionsUsed ?? [],
  };
}

function targetFiles() {
  const files = [{ kind: 'environment', src: join(srcRoot, 'environment/perkeso_keningau_office.glb'), out: join(outRoot, 'environment/perkeso_keningau_office.glb') }];
  const charDir = join(srcRoot, 'characters');
  for (const file of readdirSync(charDir).filter((f) => f.endsWith('.glb')).sort()) {
    files.push({ kind: 'character', src: join(charDir, file), out: join(outRoot, 'characters', file) });
  }
  return files;
}

function assertCompatible(kind, before, after, file) {
  const problems = [];
  if (after.nodes !== before.nodes) problems.push(`node count ${before.nodes} -> ${after.nodes}`);
  if (before.nodeNames.join('|') !== after.nodeNames.join('|')) problems.push('node names/order changed');
  if (kind === 'character') {
    if (before.animations.join('|') !== after.animations.join('|')) problems.push(`clips changed: ${after.animations.join(',')}`);
    if (after.animationChannels !== before.animationChannels) problems.push(`animation channels ${before.animationChannels} -> ${after.animationChannels}`);
  }
  if (after.triangles > before.triangles) problems.push(`triangle count increased ${before.triangles} -> ${after.triangles}`);
  if (after.bytes >= before.bytes) problems.push(`file size did not shrink ${before.bytes} -> ${after.bytes}`);
  if (problems.length) throw new Error(`${file}: invariant failure: ${problems.join('; ')}`);
}

async function validateGlb(path) {
  const report = await validator.validateBytes(new Uint8Array(readFileSync(path)), { uri: basename(path), maxIssues: 200 });
  return {
    errors: report.issues.numErrors,
    warnings: report.issues.numWarnings,
    infos: report.issues.numInfos,
    messages: report.issues.messages.filter((m) => m.severity <= 1).slice(0, 8),
  };
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready, resampleReady]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

const started = new Date().toISOString();
const results = [];
let failures = 0;
for (const item of targetFiles()) {
  if (!existsSync(item.src)) {
    console.error('missing input', item.src);
    failures += 1;
    continue;
  }
  mkdirSync(dirname(item.out), { recursive: true });
  const before = inspect(item.src);
  const alreadyOptimized = before.extensions.includes('EXT_meshopt_compression');
  if (alreadyOptimized && !opt.force) {
    const validation = await validateGlb(item.src);
    results.push({ file: relative(repoRoot, item.out), kind: item.kind, skipped: 'already meshopt-compressed', before, after: before, validation });
    console.log('SKIP', relative(repoRoot, item.src), 'already optimized');
    continue;
  }

  const tmp = `${item.out}.tmp.glb`;
  const ratio = Number(item.kind === 'environment' ? environmentRatio : characterRatio);
  const error = Number(item.kind === 'environment' ? environmentError : characterError);
  const textureSizePx = Number(textureSize);
  try {
    // Match the CLI `optimize` pipeline used for the first remaster pass, including its
    // defaults: instance/palette/flatten/join/weld/resample/prune/sparse, textures before
    // mesh compression, and high-quality meshopt compression last. The only deliberate
    // deviation is keepNamed=true, corresponding to the audited `--join-named false` call,
    // so OFC_* nodes and character node names remain stable for runtime/gameplay logic.
    const document = await io.read(item.src);
    await document.transform(
      dedup(),
      instanceTransform({ min: 5 }),
      palette({ min: 5 }),
      flatten(),
      joinTransform({ keepNamed: true, keepMeshes: false }),
      weld(),
      simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: false }),
      resample({ ready: resampleReady, resample: resampleWASM }),
      prune({ keepAttributes: false, keepIndices: false, keepLeaves: false, keepSolidTextures: false }),
      sparse(),
      textureCompress({ encoder: sharp, resize: [textureSizePx, textureSizePx], targetFormat: 'webp' }),
      meshopt({ encoder: MeshoptEncoder, level: 'high' }),
    );
    await io.write(tmp, document);
    const after = inspect(tmp);
    assertCompatible(item.kind, before, after, item.src);
    const validation = await validateGlb(tmp);
    if (validation.errors > 0) throw new Error(`validator errors: ${JSON.stringify(validation.messages)}`);
    renameSync(tmp, item.out);
    results.push({
      file: relative(repoRoot, item.out), kind: item.kind, ratio, simplifyError: error, before, after, validation,
      reduction: {
        // Rounded: full-precision floats are noise here, and long digit strings
        // false-positive personal-data scanners (e.g. phone-number patterns).
        bytesPct: Math.round(10000 * (1 - after.bytes / before.bytes)) / 100,
        trianglesPct: Math.round(10000 * (1 - after.triangles / before.triangles)) / 100,
        primitivesPct: Math.round(10000 * (1 - after.primitives / before.primitives)) / 100,
      },
    });
    console.log('OK', relative(repoRoot, item.out), `${(before.bytes / 1048576).toFixed(2)}→${(after.bytes / 1048576).toFixed(2)} MB`, `${before.triangles}→${after.triangles} tris`, `${before.primitives}→${after.primitives} prims`);
  } catch (err) {
    failures += 1;
    console.error('FAIL', item.src, err instanceof Error ? err.message : String(err));
    try { if (existsSync(tmp)) renameSync(tmp, `${item.out}.failed.glb`); } catch { /* keep going */ }
  }
}

mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, JSON.stringify({
  generatedAt: started,
  tool: '@gltf-transform programmatic optimize-equivalent',
  settings: { textureSize, characterRatio, characterError, environmentRatio, environmentError, textureCompression: 'webp', geometryCompression: 'meshopt' },
  totals: {
    files: results.length,
    failures,
    inputBytes: results.reduce((n, r) => n + r.before.bytes, 0),
    outputBytes: results.reduce((n, r) => n + r.after.bytes, 0),
    inputTriangles: results.reduce((n, r) => n + r.before.triangles, 0),
    outputTriangles: results.reduce((n, r) => n + r.after.triangles, 0),
    validatorErrors: results.reduce((n, r) => n + (r.validation?.errors ?? 0), 0),
    validatorWarnings: results.reduce((n, r) => n + (r.validation?.warnings ?? 0), 0),
  },
  results,
}, null, 2));
console.log('REPORT', reportPath, 'failures', failures);
process.exit(failures ? 1 : 0);
