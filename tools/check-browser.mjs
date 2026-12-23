// Run with Node 24 or newer. The site's runtime has no Node dependencies.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { frame, unpack, lengthSeconds, flakeCount } from '../Web/track.js';
import { frost } from '../Web/frost.js';

const root = new URL('../Web/', import.meta.url);
const bytes = name => readFileSync(new URL(name, root));
const manifest = JSON.parse(bytes('pass.json'));
const data = unpack(manifest, gunzipSync(bytes('pass.bin')));
assert.equal(data.vertex.length, 8 * manifest.n);
assert.equal(data.index.length, manifest.m);
assert.equal(data.snow.length, 4 * flakeCount);
assert.equal(data.mesh.length, 42);

let cursor = 0;
for (const [i, [start, count]] of data.mesh.entries()) {
  assert.equal(start, cursor);
  assert.equal(count % 3, 0);
  const low = manifest.starts[i], high = manifest.starts[i + 1];
  assert.ok(high > low);
  for (let j = start; j < start + count; j++) {
    const v = data.index[j];
    if (v < low || v >= high) throw Error(`Mesh ${i}, index ${j} points outside its vertex range`);
  }
  cursor += count;
}
assert.equal(cursor, manifest.m);

const poses = Math.round(lengthSeconds * 30);
for (const [w, h] of [[1170, 2532], [512, 910], [2532, 1170]]) {
  for (let i = 0; i < poses; i++) {
    for (const [yaw, pitch] of [[0, 0], [-92, -14], [92, 16]]) {
      const { uniforms, visible } = frame(data, w, h, i / 30, yaw, pitch);
      assert.ok(uniforms.every(Number.isFinite));
      assert.ok(visible.length > 0);
    }
  }
}

const grain = frost();
assert.equal(grain.length, 1024 * 1024 * 4);
assert.ok(grain.some(v => v < 70));
assert.ok(grain.every((v, i) => i % 4 !== 3 || v === 255));
const total = readdirSync(root).reduce((sum, name) => sum + statSync(new URL(name, root)).size, 0);
console.log(`Verified ${manifest.m / 3} triangles, ${poses} camera samples in three viewports and the frost texture.`);
console.log(`All static files including audio and compatibility renderers total ${total} bytes.`);
