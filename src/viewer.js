import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import bytes from '../assets/wheel7.glb';
import { groups, stationInfo } from './catalog.js';
import { offset } from './motion.js';

const $ = id => document.getElementById(id);
const pressed = (node, on) => node.setAttribute('aria-pressed', String(on));
const pad = n => String(n).padStart(2, '0');

async function init() {
  const canvas = $('model');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .86;
  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  const studio = new RoomEnvironment();
  scene.environment = pmrem.fromScene(studio, .04).texture;
  studio.dispose();
  pmrem.dispose();
  scene.add(new T.HemisphereLight(0xdcedff, 0x786b61, .68));
  function light(color, power, x, y, z) {
    const key = new T.DirectionalLight(color, power);
    key.position.set(x, y, z);
    scene.add(key);
  }
  light(0xfff4dc, 2.05, 3, 5, 4);
  light(0xd5eaff, 2.6, -3, 2, -4);
  light(0xbacfff, 1.5, -3, -1, 3);

  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .05, 30);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enablePan = false;
  orbit.minZoom = .55;
  orbit.maxZoom = 6;
  orbit.zoomSpeed = .85;
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer, '');
  scene.add(gltf.scene);
  const meshes = [];
  const guideMat = new T.LineDashedMaterial({
    color: 0xf3e2bd, dashSize: .024, gapSize: .014, transparent: true, opacity: .55,
  });
  const axis = new T.Line(new T.BufferGeometry().setFromPoints([
    new T.Vector3(0, 0, -1.13), new T.Vector3(0, 0, .91),
  ]), guideMat);
  axis.computeLineDistances();
  scene.add(axis);

  const contour = new T.LineBasicMaterial({color: 0x09212a, transparent: true, opacity: .58});
  gltf.scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    const id = mesh.userData.partId;
    const category = groups.find(g => g.ids.includes(id));
    if (!category) throw new Error('Unknown part ' + id);
    mesh.material = mesh.material.clone();
    if (id === 'E16') mesh.material.color.multiplyScalar(.58);
    if (id === 'E17') mesh.material.color.multiplyScalar(.78);
    if (id === 'E18') mesh.material.metalness = .58;
    if (id === 'E27') mesh.material.color.multiplyScalar(.72);
    if (['E16', 'E17', 'E18', 'E19', 'E27'].includes(id)) {
      mesh.material.polygonOffset = true;
      mesh.material.polygonOffsetFactor = 1;
      mesh.material.polygonOffsetUnits = 1;
      mesh.add(new T.LineSegments(new T.EdgesGeometry(mesh.geometry, 32), contour));
    }
    mesh.geometry.computeBoundingBox();
    meshes.push({ mesh, category, base: mesh.material.emissive.clone() });
  });

  let selection = null, isolated = false, labels = true, view = 'angle';
  let k = .76, animation = 0, width, height, frame = 0;
  let radius = 0;
  const center = new T.Vector3();
  const directions = {
    angle: new T.Vector3(1.32, .69, 1).normalize(),
    front: new T.Vector3(0, 0, 1),
    side: new T.Vector3(1, 0, 0),
  };
  const visibleBounds = new T.Box3();
  const box = new T.Box3();

  function matches(item) {
    return typeof selection === 'number'
      ? item.mesh.userData.station === selection
      : item.category === selection;
  }

  // Label anchors follow points in the moving component's local coordinates.
  function callout(id, name, point, side, y) {
    const item = meshes.find(m => m.mesh.userData.partId === id &&
      (id !== 'E18' || m.mesh.userData.station === 18));
    const node = document.createElement('button');
    node.className = 'callout';
    node.innerHTML = '<em>' + id + '</em>' + name;
    node.onclick = () => choose(item.category);
    $('leaders').append(node);
    const svg = tag => {
      const shape = document.createElementNS('http://www.w3.org/2000/svg', tag);
      $('lines').append(shape);
      return shape;
    };
    return { node, item, point, side, y, path: svg('path'), dot: svg('circle') };
  }
  const leaders = [
    callout('E24', '电热管', [-.35, .278, .116], -1, .30),
    callout('E17', '轮架', [-.165, -.221, .084], -1, .72),
    callout('E18', '模盒', [.277, .355, .039], 1, .28),
    callout('E25', '烙铁', [.405, -.18, -.076], 1, .70),
  ];
  function drawLeaders() {
    const show = labels && selection === null && camera.zoom < 1.35 && view === 'angle';
    pressed($('labels'), show);
    $('labels').title = show ? '隐藏标注' : '回到带标注的斜视总览';
    $('leaders').hidden = !show;
    if (!show) return;
    const margin = width <= 540 ? 8 : 25;
    for (const { item, point, node, side, y, path, dot } of leaders) {
      const p = new T.Vector3(...point).add(item.mesh.position).project(camera);
      const x0 = (1 + p.x) * width / 2, y0 = (1 - p.y) * height / 2;
      const left = side < 0;
      const x1 = left ? margin + node.offsetWidth : width - margin - node.offsetWidth;
      const y1 = y * height;
      node.style[left ? 'left' : 'right'] = margin + 'px';
      node.style.top = y1 + 'px';
      const mid = x1 + (x0 - x1) * .38;
      path.setAttribute('d', 'M' + x0 + ' ' + y0 + ' L' + mid + ' ' + y1 + ' H' + x1);
      dot.setAttribute('cx', x0);
      dot.setAttribute('cy', y0);
      dot.setAttribute('r', 4);
    }
  }
  function render() {
    frame = 0;
    renderer.render(scene, camera);
    drawLeaders();
  }
  function invalidate() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  orbit.addEventListener('change', invalidate);
  orbit.addEventListener('start', () => {
    const start = camera.position.clone();
    function end() {
      if (start.distanceTo(camera.position) > .0001) {
        view = 'free';
        viewButtons();
        invalidate();
      }
      orbit.removeEventListener('end', end);
    }
    orbit.addEventListener('end', end);
  });
  function frameCamera() {
    const aspect = width / height;
    const vertical = isolated ? Math.max(.07, radius * 2.35)
      : view === 'front' ? 1.69 : 1.93;
    const horizontal = isolated ? vertical : view === 'front' ? 1.52 : 2.22;
    const half = Math.max(vertical, horizontal / aspect) / 2;
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    invalidate();
  }
  function target() {
    const dir = camera.position.clone().sub(orbit.target).normalize();
    if (isolated) {
      visibleBounds.makeEmpty();
      for (const {mesh} of meshes) {
        if (mesh.visible) visibleBounds.union(box.copy(mesh.geometry.boundingBox).translate(mesh.position));
      }
      visibleBounds.getCenter(center);
      radius = visibleBounds.getBoundingSphere(new T.Sphere()).radius;
    } else {
      center.set(0, .107, -.09);
    }
    orbit.target.copy(center);
    camera.position.copy(center).addScaledVector(dir, 6);
    orbit.update();
    frameCamera();
  }
  function viewButtons() {
    document.querySelectorAll('[data-view]').forEach(b => pressed(b, b.dataset.view === view));
  }
  function setView(name) {
    view = name;
    camera.zoom = 1;
    camera.position.copy(orbit.target).addScaledVector(directions[view], 6);
    orbit.update();
    frameCamera();
    viewButtons();
  }
  function resize() {
    width = $('stage').clientWidth;
    height = $('stage').clientHeight;
    if (!height || !width) return;
    renderer.setSize(width, height, false);
    frameCamera();
  }

  function updateOffset(value) {
    k = value;
    for (const { mesh } of meshes) mesh.position.fromArray(offset(mesh.userData, k));
    axis.visible = selection === null && k > .08;
    const percent = Math.round(k * 100);
    $('gap').value = String(percent);
    $('gap').style.setProperty('--fill', percent + '%');
    $('value').textContent = percent + '%';
    if (isolated) target();
    invalidate();
  }
  function animateTo(end) {
    cancelAnimationFrame(animation);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return updateOffset(end);
    const start = k, time = performance.now();
    function step(now) {
      const t = Math.min(1, Math.max(0, (now - time) / 750));
      updateOffset(start + (end - start) * t * t * (3 - 2 * t));
      if (t < 1) animation = requestAnimationFrame(step);
    }
    animation = requestAnimationFrame(step);
  }

  const list = groups.map(group => {
    const item = document.createElement('button');
    item.className = 'item';
    item.style.setProperty('--swatch', group.color);
    item.innerHTML = '<i></i><span class="number">' + group.ids[0] + '</span>' +
      group.label + '<span class="qty">' + group.count + '</span>';
    item.onclick = () => choose(group === selection ? null : group);
    $('catalog').append(item);
    return item;
  });
  const grid = Array.from({length: 36}, (_, i) => {
    const n = i + 1;
    const btn = document.createElement('button');
    btn.textContent = pad(n);
    btn.setAttribute('aria-label', stationInfo(n).label);
    if (n === 1 || n === 27) btn.className = 'port';
    if (n > 27) btn.className = 'empty';
    btn.onclick = () => choose(n);
    $('grid').append(btn);
    return btn;
  });
  let lastStation = 1;
  function choose(next, only = isolated && next !== null) {
    selection = next;
    isolated = only;
    const station = typeof next === 'number';
    if (station) lastStation = next;
    pressed($('stations'), station);
    pressed($('groups'), !station);
    $('positions').hidden = !station;
    $('catalog').hidden = station;
    list.forEach((b, i) => pressed(b, next === groups[i]));
    grid.forEach((b, i) => pressed(b, next === i + 1));
    $('actions').hidden = !next;
    $('isolate').textContent = isolated ? '显示周边' : '单独查看';
    pressed($('isolate'), isolated);
    const info = station ? stationInfo(next) : next;
    $('code').textContent = station ? 'S' + pad(next) + ' / 36' :
      info ? info.ids.join(' · ') : '36 STATIONS  /  10°';
    $('heading').textContent = info?.label ?? '转塔总览';
    $('detail').textContent = info?.note ??
      '沿轴向观察两侧烙铁与轮架，沿径向观察模盒与包体。切换到工位索引，可从第 1 工位逐格查看到第 36 工位。';
    for (const item of meshes) {
      const {mesh, base} = item;
      const active = matches(item);
      const dim = !!next && !active;
      mesh.visible = !only || active;
      for (const outline of mesh.children) outline.visible = !dim;
      const mat = mesh.material;
      mat.transparent = dim;
      mat.opacity = dim ? .095 : 1;
      mat.depthWrite = !dim;
      mat.emissive.copy(base);
      if (next && active && !isolated) mat.emissive.add(new T.Color(0x734414));
      mat.needsUpdate = true;
    }
    axis.visible = !next && k > .08;
    camera.zoom = 1;
    target();
    $('stage').dataset.visible = String(meshes.filter(m => m.mesh.visible).length);
    $('stage').dataset.selection = station ? 'S' + pad(next) : info?.ids[0] ?? 'all';
  }

  const ray = new T.Raycaster();
  let down;
  canvas.addEventListener('pointerdown', e => {
    down = e.isPrimary && e.button === 0 ? {x: e.clientX, y: e.clientY} : null;
  });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    down = null;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)*2/width-1, 1-(e.clientY-rect.top)*2/height), camera);
    const objects = meshes.filter(m => m.mesh.visible).map(m => m.mesh);
    const hits = ray.intersectObjects(objects, false);
    const hit = hits.find(h => !h.object.material.transparent) ?? hits[0];
    if (!hit) return choose(null);
    const chosen = meshes.find(m => m.mesh === hit.object);
    choose(chosen.mesh.userData.station ?? chosen.category);
  });
  $('gap').oninput = e => {
    cancelAnimationFrame(animation);
    updateOffset(Number(e.target.value) / 100);
  };
  $('open').onclick = () => animateTo(1);
  $('close').onclick = () => animateTo(0);
  $('groups').onclick = $('clear').onclick = () => choose(null);
  $('stations').onclick = () => choose(lastStation, false);
  $('isolate').onclick = () => choose(selection, !isolated);
  $('labels').onclick = () => {
    labels = $('leaders').hidden;
    if (labels) { choose(null); setView('angle'); }
    invalidate();
  };
  function zoom(scale) {
    camera.zoom = T.MathUtils.clamp(camera.zoom * scale, orbit.minZoom, orbit.maxZoom);
    camera.updateProjectionMatrix();
    invalidate();
  }
  $('plus').onclick = () => zoom(1.25);
  $('minus').onclick = () => zoom(.8);
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
  window.addEventListener('keydown', e => { if (e.key === 'Escape') choose(null); });
  function reset() {
    cancelAnimationFrame(animation);
    labels = true;
    lastStation = 1;
    pressed($('labels'), true);
    choose(null);
    setView('angle');
    updateOffset(.76);
  }
  $('reset').onclick = reset;
  resize();
  new ResizeObserver(resize).observe($('stage'));
  reset();
  $('message').hidden = true;
  $('stage').dataset.ready = 'true';
}

init().catch(error => {
  console.error(error);
  $('message').textContent = '模型未能显示。请使用支持 WebGL 的浏览器，确认图形加速已开启。';
});
