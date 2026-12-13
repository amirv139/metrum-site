import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ---------- gear geometry ---------- */
function toothProfile(z, pitchR) {
  const m = (pitchR * 2) / z, ra = pitchR + m, rr = pitchR - 1.25 * m;
  const pitch = (Math.PI * 2) / z, pts = [];
  const halfRoot = pitch * 0.30, halfTip = pitch * 0.15, N = 6;
  for (let i = 0; i < z; i++) {
    const c = i * pitch;
    // root land (from previous tooth)
    pts.push([c - pitch / 2, rr]);
    // rising flank
    for (let k = 0; k <= N; k++) {
      const t = k / N, r = rr + (ra - rr) * t;
      const hw = halfRoot + (halfTip - halfRoot) * Math.pow(t, 0.75);
      pts.push([c - hw, r]);
    }
    // tip (slightly rounded)
    for (let k = 1; k < 4; k++) pts.push([c - halfTip + (2 * halfTip * k) / 4, ra + 0.004 * Math.sin((Math.PI * k) / 4)]);
    // falling flank
    for (let k = N; k >= 0; k--) {
      const t = k / N, r = rr + (ra - rr) * t;
      const hw = halfRoot + (halfTip - halfRoot) * Math.pow(t, 0.75);
      pts.push([c + hw, r]);
    }
  }
  const s = new THREE.Shape();
  pts.forEach(([a, r], i) => (i ? s.lineTo : s.moveTo).call(s, Math.cos(a) * r, Math.sin(a) * r));
  s.closePath();
  return { shape: s, rr, ra, m };
}
function circlePath(r, x = 0, y = 0, cw = true) {
  const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, cw); return p;
}
function ring(rOut, rIn) {
  const s = new THREE.Shape(); s.absarc(0, 0, rOut, 0, Math.PI * 2, false); s.holes.push(circlePath(rIn)); return s;
}
function extrude(shape, depth, bevel, z0) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 64, bevelEnabled: true,
    bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3
  });
  g.translate(0, 0, z0 - depth / 2);
  return g;
}
function makeGear(z, pitchR, opt) {
  const { shape, rr } = toothProfile(z, pitchR);
  const rimIn = rr - pitchR * 0.12;
  shape.holes.push(circlePath(rimIn));
  const parts = [extrude(shape, opt.thick, 0.006, 0)];

  // web with lightening holes
  const hubR = pitchR * opt.hub, boreR = pitchR * opt.bore;
  const web = new THREE.Shape(); web.absarc(0, 0, rimIn + 0.002, 0, Math.PI * 2, false);
  web.holes.push(circlePath(hubR));
  if (opt.holes) {
    const hr = (rimIn - hubR) * 0.34, hc = (rimIn + hubR) / 2;
    for (let i = 0; i < opt.holes; i++) {
      const a = (i / opt.holes) * Math.PI * 2 + Math.PI / opt.holes;
      web.holes.push(circlePath(hr, Math.cos(a) * hc, Math.sin(a) * hc));
    }
  }
  parts.push(extrude(web, opt.thick * 0.42, 0.004, 0));

  // hub with bore + keyway
  const hub = new THREE.Shape(); hub.absarc(0, 0, hubR + 0.001, 0, Math.PI * 2, false);
  const bore = new THREE.Path(); const kw = boreR * 0.32, kd = boreR * 1.28, a0 = Math.asin(kw / boreR);
  bore.moveTo(Math.cos(a0) * boreR, kw);
  bore.absarc(0, 0, boreR, a0, Math.PI * 2 - a0, false);
  bore.lineTo(kd, -kw); bore.lineTo(kd, kw); bore.closePath();
  hub.holes.push(bore);
  parts.push(extrude(hub, opt.thick * 1.25, 0.006, 0));
  // chamfer ring on hub face
  parts.push(extrude(ring(hubR * 0.86, hubR * 0.80), opt.thick * 1.27, 0.002, 0));

  const g = mergeGeometries(parts.map(p => p.toNonIndexed()));
  g.computeVertexNormals();
  return g;
}

/* ---------- brushed-metal roughness texture ---------- */
function brushedTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, 512, 512);
  const cx = 256, cy = 256;
  for (let i = 0; i < 2600; i++) {
    const r = Math.random() * 360, a = Math.random() * Math.PI * 2, l = Math.random() * 0.5 + 0.1, v = 90 + Math.random() * 90;
    x.strokeStyle = `rgba(${v},${v},${v},${Math.random() * 0.35})`; x.lineWidth = Math.random() * 1.4 + 0.3;
    x.beginPath(); x.arc(cx, cy, r, a, a + l); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}

/* ---------- scene ---------- */
export function initGear(canvas, opts = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  // studio environment: dark room with softboxes, so the steel gets real contrast
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x050505);
  const box = (w, h, col, inten, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(inten), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  box(6, 3, 0xffffff, 5, [-5, 6, 4], [0, 0, 0]);      // big key softbox, top-left
  box(1.2, 8, 0xffffff, 3, [6, 1, 2], [0, 0, 0]);     // strip light, right
  box(10, 1.2, 0xff6b00, 6, [0, 3, -6], [0, 0, 0]);   // orange strip behind
  box(8, 2, 0xff7a1a, 2.5, [0, -6, 2], [0, 0, 0]);    // warm bounce from below
  box(3, 3, 0xbfd4ff, 1.2, [-6, -1, -3], [0, 0, 0]);  // cool fill
  box(16, 2.2, 0xffffff, 2.0, [0, 7, 1.2], [0, 0, 0]);  // overhead strip: lights the gear faces
  box(16, 1.0, 0xff6b00, 5, [0, 6.5, -2.2], [0, 0, 0]); // overhead orange strip
  box(16, 3, 0x2a2f36, 1, [0, 6, 4.5], [0, 0, 0]);      // dim ceiling panel
  scene.environment = pmrem.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 1.0;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const rough = brushedTexture();
  const steel = new THREE.MeshPhysicalMaterial({
    color: 0xb3b8be, metalness: 1, roughness: 0.2, roughnessMap: rough,
    clearcoat: 0.25, clearcoatRoughness: 0.4
  });
  const darkSteel = steel.clone(); darkSteel.color = new THREE.Color(0x8d9299); darkSteel.roughness = 0.26;

  const rig = new THREE.Group(); scene.add(rig);
  const big = new THREE.Mesh(makeGear(40, 1, { thick: 0.2, hub: 0.26, bore: 0.11, holes: 6 }), steel);
  const zs = 16, pr = 1 * zs / 40, cd = 1 + pr;
  const small = new THREE.Mesh(makeGear(zs, pr, { thick: 0.22, hub: 0.55, bore: 0.26, holes: 0 }), darkSteel);
  const ang = 0.62; // where the pinion sits around the big gear
  small.position.set(Math.cos(ang) * cd, Math.sin(ang) * cd, 0.02);
  rig.add(big, small);
  rig.rotation.set(-0.85, 0, 0.08);

  // lighting: cool white key from top-left (matches the beams), orange rims from behind
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-4, 5, 4); scene.add(key);
  const rimA = new THREE.DirectionalLight(0xff7a1a, 9); rimA.position.set(0, 4, -4); scene.add(rimA);
  const rimB = new THREE.PointLight(0xff6b00, 30, 12, 1.6); rimB.position.set(1.5, -1.5, 1.2); scene.add(rimB);
  const fill = new THREE.DirectionalLight(0xffd2a8, 0.6); fill.position.set(3, 1, 3); scene.add(fill);

  let w = 0, h = 0, scroll = 0, mx = 0, my = 0, smx = 0, smy = 0, running = true, last = performance.now(), spin = 0;
  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  function layout() {
    const narrow = w / h < 0.9;
    const dist = narrow ? 7.2 : 4.9;
    camera.position.set(0, 0, dist);
    // gear sits low; rises as you scroll
    const baseY = narrow ? -2.0 : -1.72;
    rig.position.set(0, baseY + scroll * 1.5, 0);
    camera.lookAt(0, 0, 0);
  }

  const phase = (Math.PI * 2 / zs) * 0.5;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (running) {
      spin += dt * (0.09 + scroll * 0.6);
      smx += (mx - smx) * 0.04; smy += (my - smy) * 0.04;
      big.rotation.z = spin;
      small.rotation.z = -spin * (40 / zs) + phase + ang * (1 + 40 / zs);
      rig.rotation.x = -0.85 + smy * 0.12 + scroll * 0.35;
      rig.rotation.y = smx * 0.22;
      layout();
      renderer.render(scene, camera);
    }
    if (!opts.still) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    setScroll(v) { scroll = v; },
    setRunning(v) { running = v; if (v) last = performance.now(); },
    renderOnce() { layout(); renderer.render(scene, camera); }
  };
}
window.MetrumGear = { initGear };
