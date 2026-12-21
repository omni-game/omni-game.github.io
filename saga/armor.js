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
  function mats(paint) {
    const P = panelMaps();
    return {
      paint: new T.MeshStandardMaterial({ color: paint.paint, metalness: 0.78, roughness: 0.3, map: P.map, bumpMap: P.bump, bumpScale: 0.0025, envMapIntensity: 1.2 }),
      trim: new T.MeshStandardMaterial({ color: paint.trim, metalness: 0.9, roughness: 0.22, map: P.map, bumpMap: P.bump, bumpScale: 0.0015 }),
      dark: new T.MeshStandardMaterial({ color: 0x15171c, metalness: 0.6, roughness: 0.5 }),
      glow: glowMat(paint.glow, 2.6),
      flame: new T.MeshBasicMaterial({ color: new T.Color(paint.glow).lerp(new T.Color(0xffffff), 0.5).multiplyScalar(2), transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }),
    };
  }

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
    return new T.LatheGeometry(pts, seg || 18);
  }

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
    const lu = -J.loc.el[1], lf = -J.loc.fist[1], lt = -J.loc.kn[1], ls = Math.max(0.32, J.kn(1)[1] - J.ank(1)[1]);

    // ---- helmet (closes last)
    const H = model.head;
    add(H, new T.SphereGeometry(0.2, 32, 24), M.paint, 0, 0.035, -0.02, { scale: [0.96, 1.08, 1.1] });
    // faceplate: a forward-facing shell section with a brow ridge and an angular jaw; it drops in last
    const fp = add(H, new T.SphereGeometry(0.212, 32, 20, Math.PI / 2 - 0.95, 1.9, 0.62, 1.42), M.trim, 0, 0.02, 0.006, { scale: [0.97, 1.06, 1.1], from: [0, 0.55, 0.25], delay: 0.85 });
    void fp;
    add(H, new T.BoxGeometry(0.2, 0.026, 0.05), M.paint, 0, 0.06, 0.2, { rot: [0.25, 0, 0], from: [0, 0.5, 0.3], delay: 0.85 });
    add(H, new T.CylinderGeometry(0.075, 0.045, 0.1, 4, 1), M.trim, 0, -0.115, 0.11, { rot: [0.35, Math.PI / 4, 0], scale: [1.3, 1, 0.8], from: [0, -0.5, 0.4], delay: 0.8 });
    for (const s2 of [-1, 1]) add(H, new T.CylinderGeometry(0.05, 0.055, 0.03, 20), M.trim, s2 * 0.19, 0.0, -0.01, { rot: [0, 0, Math.PI / 2] });
    model.visor = [];
    for (const s of [-1, 1]) {
      const v = add(H, new T.BoxGeometry(0.07, 0.014, 0.01), M.glow, s * 0.064, 0.02, 0.232, { rot: [0, s * 0.3, s * 0.1], from: [0, 0, 0], delay: 1.05 });
      model.visor.push(v);
    }
    const crest = def.armor && def.armor.crest;
    if (crest === 'fin') add(H, new T.BoxGeometry(0.025, 0.07, 0.26), M.trim, 0, 0.22, -0.02, { rot: [0.25, 0, 0] });
    if (crest === 'horns') for (const s of [-1, 1]) add(H, new T.ConeGeometry(0.03, 0.2, 10), M.trim, s * 0.13, 0.2, -0.04, { rot: [-0.5, 0, -s * 0.7] });
    if (crest === 'visor') add(H, new T.BoxGeometry(0.2, 0.03, 0.02), M.glow, 0, 0.02, 0.228, { delay: 1.05, from: [0, 0, 0] });
    add(model.chest, new T.CylinderGeometry(0.08, 0.1, 0.16, 16), M.dark, 0, J.head[1] - J.tilt[1] - 0.2, 0);

    // ---- torso: chest shell, reactor core, abs, back pack with thrusters
    const C = model.chest;
    add(C, new T.SphereGeometry(1, 32, 22), M.paint, 0, 0.47, 0.01, { scale: [0.27 * W, 0.24, 0.16] });
    for (const s of [-1, 1]) add(C, new T.BoxGeometry(0.17 * W, 0.12, 0.05), M.paint, s * 0.1 * W, 0.53, 0.13, { rot: [0.2, s * 0.35, s * 0.1] });
    add(C, new T.TorusGeometry(0.052, 0.013, 12, 32), M.trim, 0, 0.47, 0.178, { delay: 0.6 });
    model.core = add(C, new T.CircleGeometry(0.045, 32), M.glow, 0, 0.47, 0.183, { delay: 0.7, from: [0, 0, 0.6] });
    for (let i = 0; i < 3; i++) add(C, new T.BoxGeometry(0.19 * W, 0.055, 0.14), i % 2 ? M.dark : M.trim, 0, 0.29 - i * 0.075, 0.03, { scale: [1 - i * 0.05, 1, 1] });
    add(C, new T.BoxGeometry(0.32 * W, 0.1, 0.22), M.dark, 0, 0.02, 0);
    for (const s of [-1, 1]) add(C, new T.BoxGeometry(0.12 * W, 0.16, 0.2), M.paint, s * 0.15 * W, -0.06, 0.01, { rot: [0, 0, -s * 0.15] });
    const pack = add(C, new T.BoxGeometry(0.3 * W, 0.32, 0.12), M.trim, 0, 0.44, -0.17, { from: [0, 0.2, -1.6] });
    for (const s of [-1, 1]) {
      add(C, new T.CylinderGeometry(0.035, 0.05, 0.1, 14), M.dark, s * 0.08 * W, 0.26, -0.21);
      add(C, new T.CircleGeometry(0.03, 16), M.glow, s * 0.08 * W, 0.21, -0.21, { rot: [Math.PI / 2, 0, 0], delay: 1.1, from: [0, 0, 0] });
      flame(C, s * 0.08 * W, 0.21, -0.21, 0.5, 0.045);
    }
    if (crest === 'wings') {
      // swept wing blades folded behind the back
      const sh = new T.Shape();
      sh.moveTo(0, 0.06);
      sh.lineTo(0.5, 0.2);
      sh.lineTo(0.56, 0.14);
      sh.lineTo(0.12, -0.12);
      sh.lineTo(0, -0.08);
      const wg = new T.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 1 });
      for (const s of [-1, 1]) add(C, wg, M.paint, s * 0.09, 0.5, -0.24, { scale: [s, 1, 1], rot: [0, -s * 0.35, s * 0.25] });
    }
    if (crest === 'cannons') for (const s of [-1, 1]) add(C, new T.CylinderGeometry(0.035, 0.04, 0.42, 14), M.trim, s * 0.2 * W, 0.72, -0.08, { rot: [Math.PI / 2, 0, 0] });
    void pack;

    // ---- arms
    for (const a of model.arms) {
      const s = a.s;
      // pauldron: a domed shoulder shell with a trim rim
      add(a.sh, new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), M.paint, s * 0.015, -0.01, 0, { scale: [0.135 * W, 0.12, 0.14], rot: [0, 0, -s * 0.25] });
      add(a.sh, new T.TorusGeometry(1, 0.07, 8, 28), M.trim, s * 0.02, -0.005, 0, { scale: [0.128 * W, 0.135, 0.12], rot: [Math.PI / 2, s * 0.25, 0] });
      add(a.sh, shell(0.068 * W, 0.058 * W, lu * 0.82), M.paint, 0, -0.06, 0);
      add(a.el, new T.SphereGeometry(0.05 * W, 16, 12), M.dark, 0, 0, 0);
      add(a.el, shell(0.064 * W, 0.054 * W, lf * 0.72), M.paint, 0, -0.04, 0.005);
      add(a.el, new T.TorusGeometry(0.056 * W, 0.012, 8, 24), M.trim, 0, -lf * 0.74, 0.005, { rot: [Math.PI / 2, 0, 0] });
      add(a.fist, new T.SphereGeometry(1, 18, 12), M.trim, 0, 0.0, 0.005, { scale: [0.04 * W, 0.058, 0.052] });
      const palm = add(a.fist, new T.CircleGeometry(0.026, 20), M.glow, -s * 0.037 * W, 0, 0.01, { rot: [0, -s * Math.PI / 2, 0], delay: 1.1, from: [0, 0, 0] });
      a.palm = palm;
    }
    // ---- legs
    for (const l of model.legs) {
      add(l.hip, shell(0.1 * W, 0.072 * W, lt * 0.8), M.paint, 0, -0.06, 0.005);
      add(l.kn, new T.SphereGeometry(1, 16, 12), M.trim, 0, 0, 0.045, { scale: [0.06, 0.07, 0.05] });
      add(l.kn, shell(0.068 * W, 0.058 * W, ls * 0.68), M.paint, 0, -0.06, 0.005);
      add(l.kn, new T.BoxGeometry(0.11 * W, 0.13, 0.24), M.trim, 0, -ls + 0.04, 0.04);
      add(l.kn, new T.CircleGeometry(0.035, 16), M.glow, 0, -ls - 0.03, 0.03, { rot: [Math.PI / 2, 0, 0], delay: 1.1, from: [0, 0, 0] });
      flame(l.kn, 0, -ls - 0.03, 0.03, 0.55, 0.05);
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
  ZB.armor = { build, update, suitUp };
})();
