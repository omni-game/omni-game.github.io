'use strict';
// Powered-armour plating for Aegis Protocol suits, built onto the game's rig (bones from fighter.js).
// Realistic PBR: painted metal with panel seams, rivets and scratches (procedural maps), brushed trim,
// glowing visor / chest core / palm repulsors / thrusters, thruster flames and a suit-up assembly animation.
(function () {
  const T = THREE;
  let panel = null;
  // Panel-line texture: used as colour multiplier, roughness and bump so the paint reads as machined plates.
  function panelMaps() {
    if (panel) return panel;
    const N = 512, c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(214,214,214)';
    g.fillRect(0, 0, N, N);
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // recursive panel subdivision
    const split = (x, y, w, h, d) => {
      if (d > 4 || (d > 1 && r() < 0.3)) {
        g.strokeStyle = 'rgb(70,70,70)';
        g.lineWidth = 2;
        g.strokeRect(x + 1, y + 1, w - 2, h - 2);
        g.fillStyle = `rgb(${200 + r() * 30 | 0},${200 + r() * 30 | 0},${200 + r() * 30 | 0})`;
        g.fillRect(x + 3, y + 3, w - 6, h - 6);
        if (r() < 0.5) for (const [px, py] of [[x + 7, y + 7], [x + w - 7, y + 7], [x + 7, y + h - 7], [x + w - 7, y + h - 7]]) {
          g.fillStyle = 'rgb(120,120,120)';
          g.beginPath();
          g.arc(px, py, 2, 0, Math.PI * 2);
          g.fill();
        }
        return;
      }
      if (w > h) {
        const k = w * (0.3 + r() * 0.4);
        split(x, y, k, h, d + 1);
        split(x + k, y, w - k, h, d + 1);
      } else {
        const k = h * (0.3 + r() * 0.4);
        split(x, y, w, k, d + 1);
        split(x, y + k, w, h - k, d + 1);
      }
    };
    split(0, 0, N, N, 0);
    // fine scratches
    for (let i = 0; i < 260; i++) {
      const x = r() * N, y = r() * N, a = r() * Math.PI, l = 4 + r() * 26;
      g.strokeStyle = `rgba(255,255,255,${0.15 + r() * 0.25})`;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    const map = new T.CanvasTexture(c);
    map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    const bump = new T.CanvasTexture(c);
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    return (panel = { map, bump });
  }

  const glowMat = (color, k) => {
    const m = new T.MeshBasicMaterial({ color, toneMapped: false });
    m.color.multiplyScalar(k || 2.4);
    return m;
  };
  // woven under-suit (visible at the joints): fine ballistic weave as bump + roughness
  let weave = null;
  function weaveMap() {
    if (weave) return weave;
    const N = 128, c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    g.fillStyle = '#777';
    g.fillRect(0, 0, N, N);
    for (let y = 0; y < N; y += 8) for (let x = 0; x < N; x += 8) {
      const h = ((x + y) / 8) % 2;
      const gr = g.createLinearGradient(x, y, h ? x + 8 : x, h ? y : y + 8);
      gr.addColorStop(0, '#444');
      gr.addColorStop(0.5, '#bbb');
      gr.addColorStop(1, '#444');
      g.fillStyle = gr;
      g.fillRect(x + 0.5, y + 0.5, 7, 7);
    }
    weave = new T.CanvasTexture(c);
    weave.wrapS = weave.wrapT = T.RepeatWrapping;
    weave.repeat.set(10, 10);
    return weave;
  }
  function underMat() {
    const w = weaveMap();
    return new T.MeshStandardMaterial({ color: 0x1a1c21, metalness: 0.25, roughness: 0.72, bumpMap: w, bumpScale: 0.004, roughnessMap: w });
  }
  function mats(paint) {
    const P = panelMaps();
    return {
      // automotive-style finish: metallic base coat under a glossy clear coat, with machined panel seams
      paint: new T.MeshPhysicalMaterial({ color: paint.paint, metalness: 0.6, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.09, map: P.map, bumpMap: P.bump, bumpScale: 0.0022, envMapIntensity: 1.35 }),
      trim: new T.MeshStandardMaterial({ color: paint.trim, metalness: 1, roughness: 0.24, map: P.map, bumpMap: P.bump, bumpScale: 0.0012, envMapIntensity: 1.3 }),
      dark: new T.MeshStandardMaterial({ color: 0x17191e, metalness: 0.85, roughness: 0.42 }),
      under: underMat(),
      glow: glowMat(paint.glow, 2.6),
      lens: new T.MeshPhysicalMaterial({ color: 0x050608, metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2 }),
      flame: new T.MeshBasicMaterial({ color: new T.Color(paint.glow).lerp(new T.Color(0xffffff), 0.5).multiplyScalar(2), transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }),
    };
  }

  // a sphere pushed into a sculpted plate shape: fn(v) edits the unit-sphere vertex in place (front = +z)
  function sculpted(sx, sy, sz, fn, opts) {
    const o = opts || {};
    const g = o.partial ? new T.SphereGeometry(1, o.w || 40, o.h || 28, ...o.partial) : new T.SphereGeometry(1, o.w || 40, o.h || 28);
    if (!o.partial) g.rotateY(-Math.PI / 2); // put the UV seam at the back
    const p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (fn) fn(v);
      p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    }
    g.computeVertexNormals();
    return g;
  }
  // open curved band (abdominal plates, belt, greaves): an arc of a cylinder facing +z
  const band = (r, h, arc, seg) => new T.CylinderGeometry(r, r, h, seg || 28, 1, true, -arc / 2, arc);

  // a rounded, tapered plate along a bone's -y axis
  function shell(r0, r1, len, seg) {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * Math.PI * 0.5;
      pts.push(new T.Vector2(Math.sin(a) * r1, -len - Math.cos(a) * r1 * 0.5));
    }
    for (let i = 1; i < 6; i++) {
      const t = 1 - i / 6;
      pts.push(new T.Vector2(r0 + (r1 - r0) * t + Math.sin(Math.PI * t) * 0.012, -len * t));
    }
    for (let i = 0; i <= 4; i++) {
      const a = Math.PI * 0.5 - (i / 4) * Math.PI * 0.5;
      pts.push(new T.Vector2(Math.max(0.0001, Math.sin(a) * r0), Math.cos(a) * r0 * 0.5));
    }
    return new T.LatheGeometry(pts, seg || 24);
  }

  // ---- shape functions (unit sphere, +z forward, +y up)
  const skull = (v) => {
    v.x *= 0.9;
    if (v.y < 0) {
      const t = -v.y;
      v.x *= 1 - 0.3 * t * t;
      if (v.z > 0) v.z += 0.08 * t;
    }
    if (v.z < 0) v.z *= 1.06;
    if (v.y > 0.55) v.y = 0.55 + (v.y - 0.55) * 0.8;
  };
  const face = (v) => {
    skull(v);
    // a centre ridge down the faceplate and flattened cheeks
    v.z += 0.05 * Math.max(0, 1 - Math.abs(v.x) * 5) * (v.y < 0.4 ? 1 : 0.4);
    if (Math.abs(v.x) > 0.45) v.z *= 0.96;
  };
  const torso = (v) => {
    if (v.z > 0) {
      v.z *= 0.88;
      // pectoral plates
      v.z += 0.16 * Math.exp(-((Math.abs(v.x) - 0.42) ** 2) / 0.07 - ((v.y - 0.22) ** 2) / 0.1);
      v.z -= 0.05 * Math.exp(-(v.x * v.x) / 0.01) * (v.y > -0.2 ? 1 : 0); // sternum groove
    } else v.z *= 0.8;
    if (v.y < 0) v.x *= 1 - 0.28 * -v.y;
    if (v.y > 0.25) v.x *= 1 + 0.12 * (v.y - 0.25);
  };
  const cop = (v) => {
    // knee / elbow cop: a pointed dome
    v.z = v.z > 0 ? v.z * (1 + 0.3 * (1 - Math.abs(v.y))) : v.z * 0.4;
  };
  const boot = (v) => {
    if (v.y < -0.35) v.y = -0.35 - (v.y + 0.35) * 0.15; // flat sole
    if (v.z > 0) v.y -= 0.25 * v.z; // toe slopes down
    if (v.z < -0.2) v.z *= 0.8;
  };

  function build(model, J, paint, def) {
    const M = (model.armorMats = mats(paint));
    const pieces = (model.armorPieces = []);
    const flames = (model.flames = []);
    const W = J.W || 1;
    const add = (parent, geo, mat, x, y, z, opts) => {
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (opts && opts.rot) m.rotation.set(...opts.rot);
      if (opts && opts.scale) m.scale.set(...opts.scale);
      m.castShadow = mat !== M.glow && mat !== M.flame;
      m.receiveShadow = true;
      parent.add(m);
      // suit-up: each plate flies in from its own direction; the faceplate drops into place last
      const dir = new T.Vector3(x || 0.001, (y || 0) + 0.3, (z || 0) + 0.2).normalize().multiplyScalar(1.6);
      pieces.push({ m, rest: m.position.clone(), from: opts && opts.from ? new T.Vector3(...opts.from) : dir, delay: opts && opts.delay != null ? opts.delay : Math.random() * 0.45 });
      return m;
    };
    const flame = (parent, x, y, z, len, r) => {
      const g = new T.ConeGeometry(r, len, 12, 1, true);
      g.translate(0, -len / 2, 0);
      const f = new T.Mesh(g, M.flame);
      f.position.set(x, y, z);
      f.renderOrder = 6;
      parent.add(f);
      flames.push(f);
      return f;
    };
    M.under.side = T.DoubleSide;
    const lu = -J.loc.el[1], lf = -J.loc.fist[1], lt = -J.loc.kn[1], ls = Math.max(0.32, J.kn(1)[1] - J.ank(1)[1]);
    const crest = def.armor && def.armor.crest;
    const late = { from: [0, 0, 0], delay: 1.1 };

    // ---- helmet: sculpted skull, faceplate with ridge (closes last), eye lenses, chin vents, ear pods
    // helmet pieces live in a slightly smaller group so the head stays in human proportion
    const H = new T.Group();
    H.scale.setScalar(0.92);
    H.position.set(0, -0.012, 0.004);
    model.head.add(H);
    add(H, sculpted(0.19, 0.215, 0.215, skull), M.paint, 0, 0.035, -0.02);
    add(H, sculpted(0.2, 0.222, 0.222, face, { partial: [Math.PI / 2 - 0.95, 1.9, 0.6, 1.5], w: 36, h: 24 }), M.trim, 0, 0.032, -0.012, { from: [0, 0.55, 0.25], delay: 0.85 });
    model.visor = [];
    for (const s of [-1, 1]) {
      // recessed dark lens with a glowing slit
      add(H, new T.BoxGeometry(0.078, 0.03, 0.012), M.lens, s * 0.06, 0.028, 0.214, { rot: [0, s * 0.32, s * 0.12], from: [0, 0.55, 0.25], delay: 0.85 });
      model.visor.push(add(H, new T.BoxGeometry(0.066, 0.011, 0.006), M.glow, s * 0.061, 0.027, 0.221, { rot: [0, s * 0.32, s * 0.12], ...late }));
    }
    for (let i = 0; i < 3; i++) add(H, new T.BoxGeometry(0.05 - i * 0.008, 0.005, 0.01), M.dark, 0, -0.07 - i * 0.016, 0.207 - i * 0.006, { from: [0, 0.55, 0.25], delay: 0.85 });
    for (const s of [-1, 1]) {
      add(H, new T.CylinderGeometry(0.045, 0.052, 0.025, 24), M.trim, s * 0.175, 0.01, -0.015, { rot: [0, 0, Math.PI / 2] });
      add(H, new T.CircleGeometry(0.018, 16), M.glow, s * 0.189, 0.01, -0.015, { rot: [0, s * Math.PI / 2, 0], ...late });
    }
    if (crest === 'fin') add(H, new T.BoxGeometry(0.022, 0.05, 0.25), M.trim, 0, 0.225, -0.03, { rot: [0.25, 0, 0] });
    if (crest === 'horns') for (const s of [-1, 1]) add(H, new T.ConeGeometry(0.026, 0.2, 12), M.trim, s * 0.12, 0.2, -0.05, { rot: [-0.55, 0, -s * 0.65] });
    if (crest === 'visor') add(H, new T.BoxGeometry(0.19, 0.022, 0.012), M.glow, 0, 0.028, 0.224, late);
    // gorget: stacked collar rings over the neck
    const ny = J.head[1] - J.tilt[1] - 0.2;
    for (let i = 0; i < 3; i++) add(model.chest, new T.CylinderGeometry(0.085 - i * 0.007, 0.1 - i * 0.007, 0.05, 28, 1, true), i % 2 ? M.dark : M.trim, 0, ny - 0.03 + i * 0.045, 0, { delay: 0.5 });
    add(model.chest, new T.CylinderGeometry(0.075, 0.08, 0.17, 20), M.under, 0, ny + 0.02, 0);

    // ---- torso: sculpted chest plate, collar, reactor, segmented abdomen, belt, back pack
    const C = model.chest;
    add(C, sculpted(0.28 * W, 0.25, 0.17, torso), M.paint, 0, 0.47, 0.0);
    add(C, new T.TorusGeometry(0.16 * W, 0.022, 10, 36, Math.PI), M.trim, 0, 0.62, 0.0, { rot: [-Math.PI / 2 + 0.25, 0, Math.PI], scale: [1, 0.75, 1] });
    add(C, new T.TorusGeometry(0.055, 0.016, 14, 36), M.trim, 0, 0.47, 0.172, { delay: 0.6 });
    add(C, new T.CylinderGeometry(0.048, 0.048, 0.02, 32), M.dark, 0, 0.47, 0.168, { rot: [Math.PI / 2, 0, 0], delay: 0.6 });
    model.core = add(C, new T.CircleGeometry(0.04, 32), M.glow, 0, 0.47, 0.18, { delay: 0.7, from: [0, 0, 0.6] });
    for (let i = 0; i < 4; i++) {
      const sc = 1 - i * 0.04;
      add(C, band(0.13, 0.05, 2.6), i % 2 ? M.trim : M.paint, 0, 0.31 - i * 0.058, -0.03, { scale: [1.18 * W * sc, 1, 1.05], rot: [0.08, 0, 0] });
    }
    add(C, new T.CylinderGeometry(0.135, 0.14, 0.06, 32, 1, true), M.trim, 0, 0.06, -0.01, { scale: [1.2 * W, 1, 1.05] });
    add(C, new T.BoxGeometry(0.05, 0.04, 0.02), M.glow, 0, 0.06, 0.135, late);
    for (const s of [-1, 1]) add(C, band(0.15, 0.17, 1.2, 16), M.paint, s * 0.06 * W, -0.05, -0.01, { rot: [0, s * 1.25, -s * 0.12], scale: [W, 1, 1] });
    // back pack: rounded housing with two vectoring nozzles
    add(C, sculpted(0.15 * W, 0.19, 0.075, (v) => { if (v.z > 0) v.z *= 0.3; }), M.trim, 0, 0.44, -0.15, { from: [0, 0.2, -1.6] });
    for (const s of [-1, 1]) {
      add(C, new T.CylinderGeometry(0.04, 0.055, 0.11, 18, 1, true), M.dark, s * 0.08 * W, 0.27, -0.2);
      add(C, new T.CircleGeometry(0.035, 18), M.glow, s * 0.08 * W, 0.215, -0.2, { rot: [Math.PI / 2, 0, 0], ...late });
      flame(C, s * 0.08 * W, 0.21, -0.2, 0.5, 0.045);
    }
    if (crest === 'wings') {
      const sh = new T.Shape();
      sh.moveTo(0, 0.06);
      sh.lineTo(0.5, 0.2);
      sh.lineTo(0.56, 0.14);
      sh.lineTo(0.12, -0.12);
      sh.lineTo(0, -0.08);
      const wg = new T.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 1 });
      for (const s of [-1, 1]) add(C, wg, M.paint, s * 0.09, 0.5, -0.24, { scale: [s, 1, 1], rot: [0, -s * 0.35, s * 0.25] });
    }
    if (crest === 'cannons') for (const s of [-1, 1]) {
      add(C, new T.CylinderGeometry(0.035, 0.042, 0.42, 16), M.trim, s * 0.2 * W, 0.72, -0.08, { rot: [Math.PI / 2, 0, 0] });
      add(C, new T.CylinderGeometry(0.05, 0.05, 0.12, 16), M.paint, s * 0.2 * W, 0.72, -0.2, { rot: [Math.PI / 2, 0, 0] });
    }

    // ---- arms
    for (const a of model.arms) {
      const s = a.s;
      add(a.sh, new T.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), M.paint, s * 0.015, -0.01, 0, { scale: [0.14 * W, 0.125, 0.145], rot: [0, 0, -s * 0.25] });
      add(a.sh, new T.SphereGeometry(1, 32, 8, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16), M.trim, s * 0.022, -0.035, 0, { scale: [0.125 * W, 0.12, 0.13], rot: [0, 0, -s * 0.25] });
      add(a.sh, shell(0.074 * W, 0.064 * W, lu * 0.8), M.paint, 0, -0.07, 0);
      add(a.el, new T.SphereGeometry(0.052 * W, 16, 12), M.under, 0, 0, 0);
      add(a.el, sculpted(0.05 * W, 0.06, 0.04, cop), M.trim, 0, 0.0, -0.035, { rot: [0, Math.PI, 0] });
      add(a.el, shell(0.07 * W, 0.06 * W, lf * 0.7), M.paint, 0, -0.045, 0.004);
      add(a.el, new T.CylinderGeometry(0.066 * W, 0.062 * W, 0.04, 28, 1, true), M.trim, 0, -lf * 0.76, 0.004);
      add(a.fist, sculpted(0.042 * W, 0.058, 0.052, null), M.under, 0, 0, 0.005);
      add(a.fist, new T.BoxGeometry(0.014, 0.07, 0.07), M.paint, s * 0.036 * W, 0.002, 0.005);
      a.palm = add(a.fist, new T.CircleGeometry(0.026, 20), M.glow, -s * 0.044 * W, 0, 0.01, { rot: [0, -s * Math.PI / 2, 0], ...late });
    }
    // ---- legs
    for (const l of model.legs) {
      add(l.hip, shell(0.104 * W, 0.074 * W, lt * 0.8), M.paint, 0, -0.06, 0.005);
      add(l.hip, band(0.1 * W, lt * 0.45, 1.6), M.trim, 0, -lt * 0.4, 0.01);
      add(l.kn, new T.SphereGeometry(0.058 * W, 16, 12), M.under, 0, 0, 0);
      add(l.kn, sculpted(0.06 * W, 0.07, 0.05, cop), M.trim, 0, 0.0, 0.04);
      add(l.kn, shell(0.074 * W, 0.062 * W, ls * 0.66), M.paint, 0, -0.06, 0.005);
      add(l.kn, band(0.076 * W, ls * 0.5, 1.4), M.trim, 0, -ls * 0.38, 0.008);
      add(l.kn, sculpted(0.064 * W, 0.085, 0.14, boot), M.paint, 0, -ls + 0.03, 0.045);
      add(l.kn, new T.BoxGeometry(0.1 * W, 0.015, 0.25), M.dark, 0, -ls - 0.004, 0.045);
      add(l.kn, new T.CircleGeometry(0.035, 16), M.glow, 0, -ls - 0.013, 0.03, { rot: [Math.PI / 2, 0, 0], ...late });
      flame(l.kn, 0, -ls - 0.013, 0.03, 0.55, 0.05);
    }
    model.suitT = 1;
  }

  const ease = (x) => 1 - Math.pow(1 - x, 3);
  // t: 0 = bare under-suit, 1 = fully armoured. thrust: 0..1 flame strength.
  function update(model, dt, thrust) {
    if (!model.armorPieces) return;
    if (model.suitT < 1) {
      model.suitT = Math.min(1, model.suitT + dt / 1.9);
      const t = model.suitT * 1.5;
      for (const p of model.armorPieces) {
        const k = ease(Math.max(0, Math.min(1, (t - p.delay) / 0.38)));
        p.m.position.copy(p.rest).addScaledVector(p.from, 1 - k);
        p.m.visible = k > 0.01;
        p.m.scale.multiplyScalar(1);
      }
      if (model.suitT >= 1) for (const p of model.armorPieces) p.m.position.copy(p.rest);
    }
    const on = model.suitT >= 1 ? 1 : 0;
    const f = Math.max(0, thrust) * on;
    for (const fl of model.flames) {
      fl.visible = f > 0.05;
      fl.scale.set(0.7 + f * 0.5, 0.3 + f * (1.1 + Math.random() * 0.35), 0.7 + f * 0.5);
    }
  }
  function suitUp(model) {
    if (!model.armorPieces) return;
    model.suitT = 0;
    for (const p of model.armorPieces) p.m.visible = false;
  }
  ZB.armor = { build, update, suitUp, underMat, panelMaps };
})();
