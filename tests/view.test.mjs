import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { offset } from '../src/motion.js';
import { groups } from '../src/catalog.js';

const raw = readFileSync(new URL('../assets/wheel7.glb', import.meta.url));
const length = raw.readUInt32LE(12);
const data = JSON.parse(raw.subarray(20, 20 + length).toString());
const parts = id => data.nodes.filter(n => n.extras.partId === id);

test('The MIT grant travels with the model and the standalone page', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const license = read('../LICENSE');
  assert.equal(data.asset.extras.license, 'MIT');
  assert.equal(data.asset.extras.licenseText, license);
  assert.ok(license.includes(data.asset.copyright));
  assert.ok(read('../index.html').includes(license));
  assert.equal(JSON.parse(read('../package.json')).license, 'MIT');
});

function vertices(node) {
  const primitive = data.meshes[node.mesh].primitives[0];
  const acc = data.accessors[primitive.attributes.POSITION];
  const view = data.bufferViews[acc.bufferView];
  assert.equal(acc.type, 'VEC3');
  assert.equal(acc.componentType, 5126);
  const start = raw.byteOffset + 28 + length + view.byteOffset;
  return new Float32Array(raw.buffer, start, acc.count * 3);
}

test('The file is self-contained and the component catalogue is complete', () => {
  assert.equal(data.nodes.length, 161);
  assert.equal(new Set(data.nodes.map(n => n.name)).size, 161);
  assert.equal(data.scenes[0].extras, undefined);
  assert.equal(data.buffers.length, 1);
  assert.equal(data.buffers[0].uri, undefined);
  assert.equal(data.images, undefined);
  const ids = groups.flatMap(g => g.ids);
  assert.equal(ids.length, 12);
  assert.equal(new Set(ids).size, 12);
  for (const node of data.nodes) {
    assert.ok(ids.includes(node.extras.partId));
    assert.ok(Object.keys(node.extras).every(k => ['partId','side','station','angle'].includes(k)));
    assert.ok(offset(node.extras, 0).every(v => v === 0));
  }
});

test('Three.js loads the materials and station metadata used by the viewer', async () => {
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(raw).buffer, '');
  const meshes = [];
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    meshes.push(mesh);
    assert.ok(mesh.material.emissive?.isColor, mesh.name);
    assert.ok(groups.some(group => group.ids.includes(mesh.userData.partId)), mesh.name);
    mesh.geometry.computeBoundingBox();
    assert.ok(!mesh.geometry.boundingBox.isEmpty(), mesh.name);
    for (const k of [0, .76, 1]) {
      assert.ok(offset(mesh.userData, k).every(Number.isFinite), mesh.name);
    }
  });
  assert.equal(meshes.length, data.nodes.length);
  for (let i = 1; i <= 36; i++) {
    const station = meshes.filter(mesh => mesh.userData.station === i);
    assert.equal(station.length, i <= 27 ? 4 : 1, 'station ' + i);
  }
});

test('Station numbering, packing and angular span', () => {
  assert.equal(parts('E18').length, 36);
  for (let i = 1; i <= 36; i++) {
    const matches = data.nodes.filter(n => n.extras.station === i);
    assert.deepEqual(matches.map(n => n.extras.partId), i <= 27
      ? ['E18', 'E19', 'E20', 'E21'] : ['E18']);
    assert.ok(matches.every(n => n.extras.angle === 220 - (i - 1) * 10));
  }
  assert.equal(parts('E18')[0].extras.angle - parts('E18')[26].extras.angle, 260);
});

test('Marks stay attached at every slider step', () => {
  const bodies = parts('E19'), marks = parts('E20'), strips = parts('E21');
  for (let i = 0; i < 27; i++) {
    for (let j = 0; j <= 100; j++) {
      const body = offset(bodies[i].extras, j / 100);
      assert.deepEqual(offset(marks[i].extras, j / 100), body);
      assert.deepEqual(offset(strips[i].extras, j / 100), body);
    }
  }
});

test('Schematic hub, disc and bolt-head interfaces at rest', () => {
  const radii = node => {
    const v = vertices(node), radii = [];
    for (let i=0; i<v.length; i+=3) radii.push(Math.hypot(v[i], v[i+1]));
    return radii;
  };
  const depths = node => vertices(node).filter((_,i) => i%3 === 2).map(Math.abs);
  const hub = Math.max(...radii(parts('E16')[0]));
  assert.equal(parts('E17').length, 2);
  for (const plate of parts('E17')) {
    const heads = parts('E22').filter(n => n.extras.side === plate.extras.side);
    assert.equal(heads.length, 18);
    assert.ok(Math.abs(Math.min(...radii(plate)) - hub) < 1e-7);
    for (const head of heads) {
      assert.ok(Math.abs(Math.min(...depths(head))-Math.max(...depths(plate))) < 1e-7);
      assert.ok(Math.abs(offset(head.extras,1)[2]) > Math.abs(offset(plate.extras,1)[2]));
    }
  }
});

// Each E18 pocket consists of four rectangular prisms. Each E19 packet is
// one prism. All cross z=0. Project the actual exported corners onto the
// in-plane normals of both rectangles. Touching faces count as separated.
function rectangles(node, k) {
  const [dx, dy, dz] = offset(node.extras, k);
  assert.equal(dz, 0);
  const a = node.extras.angle * Math.PI / 180;
  const u = [Math.cos(a), Math.sin(a)];
  const v = [-u[1], u[0]];
  const xyz = vertices(node);
  const boxes = [];
  for (let i = 0; i < xyz.length; i += 36 * 3) {
    const corners = [];
    const z = [];
    for (let j = i; j < i + 36 * 3; j += 3) {
      corners.push([xyz[j] + dx, xyz[j+1] + dy]);
      z.push(xyz[j+2]);
    }
    assert.ok(Math.min(...z) < 0 && Math.max(...z) > 0);
    boxes.push({axes: [u,v], corners});
  }
  return boxes;
}
function separated(a,b) {
  for (const [x,y] of [...a.axes,...b.axes]) {
    let loA=Infinity, hiA=-Infinity, loB=Infinity, hiB=-Infinity;
    for (const point of a.corners) {
      const q=point[0]*x+point[1]*y;
      loA=Math.min(loA,q);
      hiA=Math.max(hiA,q);
    }
    for (const point of b.corners) {
      const q=point[0]*x+point[1]*y;
      loB=Math.min(loB,q);
      hiB=Math.max(hiB,q);
    }
    if (Math.min(hiA,hiB)-Math.max(loA,loB) <= 1e-7) return true;
  }
  return false;
}

test('Adjacent pockets have separate footprints at rest', () => {
  const ring = parts('E18').map(n => rectangles(n, 0));
  for (let i = 0; i < 36; i++) {
    assert.equal(ring[i].length, 4);
    for (const a of ring[i]) for (const b of ring[(i+1)%36]) {
      assert.ok(separated(a,b), 'adjacent pockets at ' + (i+1));
    }
  }
});

test('All packets clear all pocket walls at 101 slider samples in the z=0 plane', () => {
  for (let j=0; j<=100; j++) {
    const pockets = parts('E18').flatMap(n => rectangles(n, j/100));
    for (const packet of parts('E19')) {
      const boxes = rectangles(packet, j/100);
      assert.equal(boxes.length, 1);
      for (const wall of pockets) {
        assert.ok(separated(boxes[0], wall), packet.name + ' at ' + j + '%');
      }
    }
  }
});
