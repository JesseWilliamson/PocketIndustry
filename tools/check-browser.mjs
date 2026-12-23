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

const { stock, orbit, home, unpackTrain } = await import('../Web/orbit.js');
const railway = gunzipSync(bytes('train.bin'));
const parts = unpackTrain(railway.buffer.slice(railway.byteOffset, railway.byteOffset + railway.byteLength));
assert.equal(parts.length, 10);
for (const part of parts) {
  assert.ok(part.v.length && part.f.length);
  assert.equal(part.f.length % 3, 0);
  assert.ok(part.f.every(index => index < part.v.length / 7));
}
const train = stock(parts, data.uniforms);
for (let i = 0; i < poses; i++) {
  const { uniforms, visible } = orbit(data, train, 390, 844, i / 30, home());
  const models = visible.filter(draw => draw[2] >= 2);
  assert.equal(models.length, 32);
  assert.equal(models.at(-1)[3], train.draw.Tail[2]);
  assert.ok(uniforms[930] > 0 && uniforms[931] > 0);
  assert.ok(uniforms.every(Number.isFinite));
  for (const side of ['GearR', 'GearL']) {
    const group = models.find(draw => draw[3] === train.draw[side][2]);
    const k = 4 * (164 + group[2] * 2);
    const pistonHeight = uniforms[k + 1] + 2.18 * uniforms[k + 6];
    assert.ok(Math.abs(.884 - pistonHeight) < 1e-6);
  }
}
console.log('Verified the running gear, vehicle transforms and headlamp data in every pose.');
