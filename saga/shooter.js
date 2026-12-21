'use strict';
// AEGIS PROTOCOL — flight-combat missions: third-person flight with mouse aim, palm repulsors, lock-on missiles,
// a charged core lance, shield, overdrive, enemy drones / interceptors / turrets / walkers and a boss gunship.
(function () {
  const T = THREE;
  const v3 = () => new T.Vector3();
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const t1 = v3(), t2 = v3(), t3 = v3(), t4 = v3(), t5 = v3(), t6 = v3();
  const UP = new T.Vector3(0, 1, 0);
  const ARENA = 220;
  // closest distance from point c to the segment a -> b (swept hit tests so fast shots can't tunnel)
  const segDist = (a, b, c) => {
    const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
    const l2 = abx * abx + aby * aby + abz * abz || 1e-9;
    const k = clamp(((c.x - a.x) * abx + (c.y - a.y) * aby + (c.z - a.z) * abz) / l2, 0, 1);
    const dx = a.x + abx * k - c.x, dy = a.y + aby * k - c.y, dz = a.z + abz * k - c.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };
  const prevPos = new T.Vector3();

  // ---------------------------------------------------------------- enemy models
  const metal = (c, r, m) => new T.MeshStandardMaterial({ color: c, roughness: r == null ? 0.4 : r, metalness: m == null ? 0.8 : m });
  const glow = (c, k) => {
    const g = new T.MeshBasicMaterial({ color: c, toneMapped: false });
    g.color.multiplyScalar(k || 2.5);
    return g;
  };
  const EM = {};
  function em() {
    if (EM.body) return EM;
    // Collective hardware: gunmetal plating with panel seams and a worn clear coat (same maps as the suits)
    const P = ZB.armor.panelMaps();
    const plate = (c, r) => new T.MeshPhysicalMaterial({ color: c, metalness: 0.75, roughness: r, clearcoat: 0.6, clearcoatRoughness: 0.25, map: P.map, bumpMap: P.bump, bumpScale: 0.01 });
    EM.body = plate(0x34373f, 0.38);
    EM.dark = metal(0x15161b, 0.5, 0.75);
    EM.armor = plate(0x484c55, 0.32);
    EM.red = glow(0xff2a3a, 3);
    EM.amber = glow(0xffa020, 2.5);
    EM.rotor = new T.MeshBasicMaterial({ color: 0x9aa0aa, transparent: true, opacity: 0.35, depthWrite: false });
    return EM;
  }
  function mesh(geo, mat, x, y, z, parent, rot) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rot) m.rotation.set(...rot);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function buildEnemy(type) {
    const M = em(), g = new T.Group(), parts = {};
    if (type === 'drone') {
      const b = mesh(new T.SphereGeometry(0.7, 20, 14), M.body, 0, 0, 0, g);
      b.scale.set(1, 0.6, 1);
      mesh(new T.SphereGeometry(0.22, 14, 10), M.red, 0, 0, 0.6, g);
      parts.rotors = [];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.cos(a) * 1.1, z = Math.sin(a) * 1.1;
        mesh(new T.BoxGeometry(1.1, 0.08, 0.14), M.dark, x / 2, 0.05, z / 2, g, [0, -a, 0]);
        const r = mesh(new T.CylinderGeometry(0.45, 0.45, 0.02, 20), M.rotor, x, 0.15, z, g);
        parts.rotors.push(r);
      }
    } else if (type === 'interceptor') {
      mesh(new T.ConeGeometry(0.5, 3.2, 12), M.body, 0, 0, 0.3, g, [Math.PI / 2, 0, 0]);
      mesh(new T.BoxGeometry(3.4, 0.08, 1.1), M.armor, 0, 0, -0.4, g);
      mesh(new T.BoxGeometry(0.06, 0.7, 0.8), M.armor, 0, 0.35, -1.0, g);
      mesh(new T.CylinderGeometry(0.28, 0.22, 0.4, 12), M.dark, 0, 0, -1.4, g, [Math.PI / 2, 0, 0]);
      mesh(new T.CircleGeometry(0.22, 14), M.amber, 0, 0, -1.61, g, [0, Math.PI, 0]);
      mesh(new T.SphereGeometry(0.2, 10, 8), M.red, 0, 0.15, 1.0, g);
    } else if (type === 'turret') {
      mesh(new T.CylinderGeometry(1.6, 2, 1.2, 16), M.dark, 0, 0.6, 0, g);
      const head = new T.Group();
      head.position.y = 1.6;
      g.add(head);
      mesh(new T.BoxGeometry(1.8, 1.0, 1.6), M.armor, 0, 0, 0, head);
      for (const s of [-1, 1]) mesh(new T.CylinderGeometry(0.14, 0.18, 2.2, 10), M.body, s * 0.45, 0.1, 1.4, head, [Math.PI / 2, 0, 0]);
      mesh(new T.SphereGeometry(0.16, 10, 8), M.red, 0, 0.3, 0.82, head);
      parts.head = head;
    } else if (type === 'walker') {
      const body = new T.Group();
      body.position.y = 4.2;
      g.add(body);
      mesh(new T.BoxGeometry(3, 1.8, 3.6), M.armor, 0, 0, 0, body);
      mesh(new T.CylinderGeometry(0.35, 0.45, 3.4, 12), M.body, 0, 0.5, 2.6, body, [Math.PI / 2, 0, 0]);
      mesh(new T.SphereGeometry(0.3, 12, 8), M.red, 0, 0.4, 1.82, body);
      parts.legs = [];
      for (const s of [-1, 1]) {
        const hip = new T.Group();
        hip.position.set(s * 1.4, -0.6, 0);
        body.add(hip);
        mesh(new T.BoxGeometry(0.5, 2.2, 0.6), M.dark, 0, -1.1, 0, hip);
        const kn = new T.Group();
        kn.position.y = -2.2;
        hip.add(kn);
        mesh(new T.BoxGeometry(0.45, 1.6, 0.5), M.body, 0, -0.8, 0, kn);
        mesh(new T.BoxGeometry(1.0, 0.25, 1.4), M.dark, 0, -1.6, 0.2, kn);
        parts.legs.push({ hip, kn, s });
      }
      parts.body = body;
    } else if (type === 'gunship') {
      const b = mesh(new T.SphereGeometry(1, 32, 20), M.armor, 0, 0, 0, g);
      b.scale.set(5, 1.6, 9);
      mesh(new T.BoxGeometry(16, 0.5, 4), M.body, 0, -0.2, -1, g);
      mesh(new T.BoxGeometry(2.2, 1.4, 6), M.dark, 0, 1.4, -1, g);
      parts.vents = [];
      for (const [x, z] of [[-6.5, -1], [6.5, -1], [0, -8.4]]) {
        mesh(new T.CylinderGeometry(1.2, 1.5, 2.2, 16), M.dark, x, 0, z, g, [Math.PI / 2, 0, 0]);
        const v = mesh(new T.CircleGeometry(1.05, 20), M.red, x, 0, z - 1.12, g, [0, Math.PI, 0]);
        parts.vents.push(v);
      }
      parts.cannon = new T.Group();
      parts.cannon.position.set(0, -1.5, 5);
      g.add(parts.cannon);
      mesh(new T.SphereGeometry(1, 16, 12), M.dark, 0, 0, 0, parts.cannon);
      for (const s of [-1, 1]) mesh(new T.CylinderGeometry(0.2, 0.25, 3, 10), M.body, s * 0.45, 0, 1.6, parts.cannon, [Math.PI / 2, 0, 0]);
      mesh(new T.SphereGeometry(0.6, 16, 10), M.red, 0, -0.4, 8.6, g);
    }
    g.traverse((o) => o.isMesh && (o.receiveShadow = true));
    return { g, parts };
  }

  // ---------------------------------------------------------------- mission
  class Mission {
    constructor(renderer, opts, ui) {
      this.r = renderer;
      this.opts = opts;
      this.ui = ui;
      this.def = ZB.byId(opts.suit);
      this.m = opts.mission;
      this.up = opts.up || {};
      this.scene = new T.Scene();
      this.cam = new T.PerspectiveCamera(66, 16 / 9, 0.1, 2400);
      this.stage = ZB.stageById(this.m.stage);
      const built = ZB.buildStage(this.scene, this.stage, renderer);
      this.props = built.props;
      this.addCrater = built.addCrater;
      this.exposure = built.exposure;
      const night = ['crystal', 'arena', 'lava'].includes(this.stage.props);
      this.scene.add(new T.HemisphereLight(night ? this.stage.sky[0] : 0xa9c1e8, this.stage.ground2, night ? 1.1 : 0.75));
      this.sun = new T.DirectionalLight(this.stage.sun, night ? 2.2 : 3.0);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.03;
      const sc = this.sun.shadow.camera;
      sc.left = sc.bottom = -45;
      sc.right = sc.top = 45;
      sc.far = 300;
      this.scene.add(this.sun, this.sun.target);
      this.fx = new ZB.FX(this.scene);
      // aerial perspective: distant structures fade into the haze
      if (this.scene.fog) {
        this.scene.fog.near = 90;
        this.scene.fog.far = 650;
      }
      this.post = ZB.quality === 'low' ? null : ZB.post || (ZB.post = new ZB.Post(renderer));
      // ---- player suit
      const lvl = (k) => this.up[k] || 0;
      this.stats = {
        hp: 1000 * (1 + 0.15 * lvl('armor')), rep: 1 + 0.15 * lvl('repulsor'), locks: 2 + lvl('missiles'), lance: 1 + 0.2 * lvl('lance'),
        regen: 16 * (1 + 0.15 * lvl('reactor')), speed: 26 * (1 + 0.08 * lvl('thrusters')) * this.def.spd,
      };
      const model = new ZB.Model(this.def, 0, opts.costume);
      this.scene.add(model.root);
      this.p = {
        model, pos: v3().set(0, 0, -30), vel: v3(), c: v3(), hp: this.stats.hp, maxHp: this.stats.hp, energy: 100, missiles: 6, maxMissiles: 6 + lvl('missiles') * 2,
        od: 0, odT: 0, fireCd: 0, hand: 0, charge: 0, beamT: 0, locks: [], lockT: 0, mRegen: 0, shield: false, hurtT: 0, poseT: 0, pose: 'idle',
      };
      ZB.armor.suitUp(model);
      this.yaw = 0;
      this.pitch = 0.05;
      this.camPos = v3().set(0, 3, -40);
      this.enemies = [];
      this.shots = []; // player repulsor bolts and missiles
      this.eshots = []; // enemy fire
      this.wave = -1;
      this.waveDelay = 0;
      this.time = 0;
      this.kills = 0;
      this.credits = 0;
      this.over = false;
      this.paused = false;
      this.intro = 2.6;
      this.slow = 1;
      this.slowT = 0;
      this.shake = 0;
      this.beam = null;
      this.hitMarker = 0;
      this.dmgDir = null;
      this.bootLines = ['REACTOR ONLINE', 'ARMOUR SEALED', 'HUD CALIBRATED', 'WEAPONS FREE'];
    }

    // ---------------- helpers
    aimDir(out) {
      return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    }
    rayHit(origin, dir, maxD) {
      let best = null, bd = maxD;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const rr = e.radius;
        t3.subVectors(e.c, origin);
        const along = t3.dot(dir);
        if (along < 0 || along > bd) continue;
        const perp = Math.sqrt(Math.max(0, t3.lengthSq() - along * along));
        if (perp < rr) {
          bd = along;
          best = e;
        }
      }
      return { e: best, d: bd };
    }
    spawnWave() {
      this.wave++;
      const w = this.m.waves[this.wave];
      if (!w) return this.finish(true);
      for (const grp of w) {
        for (let i = 0; i < grp.count; i++) this.spawn(grp.type);
      }
      this.ui.banner(this.m.waves.length > 1 ? `WAVE ${this.wave + 1} / ${this.m.waves.length}` : 'HOSTILES INBOUND', 'fight');
      ZB.audio.play('spark');
    }
    spawn(type, at) {
      const d = ZB.ENEMIES[type], b = buildEnemy(type);
      const a = rand(0, Math.PI * 2), r = type === 'gunship' ? 70 : rand(70, 130);
      const ground = d.kind === 'ground';
      const pos = at ? at.clone() : v3().set(Math.cos(a) * r, ground ? 0 : rand(14, 40), Math.sin(a) * r);
      if (type === 'gunship') pos.set(0, 38, 70);
      b.g.position.copy(pos);
      b.g.scale.setScalar(type === 'gunship' ? 1 : d.size > 1 ? 1 : 1);
      this.scene.add(b.g);
      const hp = d.hp * (1 + this.wave * 0.08);
      const e = {
        type, d, g: b.g, parts: b.parts, pos: b.g.position, vel: v3(), c: v3(), hp, maxHp: hp, alive: true, cd: rand(1, d.fire + 1), t: rand(0, 10),
        radius: type === 'gunship' ? 7 : type === 'walker' ? 3.4 : type === 'turret' ? 2.2 : d.size * 1.3, orbit: rand(24, 36) * (Math.random() < 0.5 ? 1 : -1), phase: 0,
      };
      this.enemies.push(e);
      return e;
    }

    // ---------------- main loop
    update(dt, inp) {
      if (this.paused) return this.render();
      dt = Math.min(dt, 1 / 30);
      if (this.slowT > 0 && (this.slowT -= dt) <= 0) this.slow = 1;
      const w = dt * this.slow, P = this.p;
      inp = inp || {};
      // look: mouse (pointer lock), arrow keys or right stick
      const lk = ZB.consumeLook ? ZB.consumeLook() : { x: 0, y: 0 };
      this.yaw -= lk.x * 0.0025 + (inp.lookX || 0) * dt * 2.4;
      this.pitch = clamp(this.pitch - lk.y * 0.0025 - (inp.lookY || 0) * dt * 1.8, -1.2, 1.2);
      this.time += w;
      P.c.copy(P.pos).y += 1.15;
      if (this.intro > 0) {
        // suit-up: plates lock on, visor closes, thrusters ignite, HUD boots
        this.intro -= dt;
        const k = 1 - this.intro / 2.6;
        this.ui.boot && this.ui.boot(this.bootLines.slice(0, Math.min(4, Math.floor(k * 5))));
        P.model.thrust = k > 0.8 ? 0.4 : 0;
        P.model.setPose(k < 0.5 ? 'charge' : 'idle');
        if (this.intro <= 0) {
          this.ui.boot && this.ui.boot(null);
          this.spawnWave();
        }
      } else if (!this.over) {
        this.updatePlayer(w, inp);
        this.updateEnemies(w);
        this.updateShots(w);
        if (this.enemies.every((e) => !e.alive) && this.waveDelay <= 0) this.waveDelay = 1.6;
        if (this.waveDelay > 0 && (this.waveDelay -= w) <= 0) this.spawnWave();
      } else {
        this.overT -= dt;
        if (this.overT <= 0 && !this.ended) {
          this.ended = true;
          this.opts.onEnd(this.result);
        }
        this.updateShots(w);
      }
      this.animatePlayer(w || dt * 0.1);
      this.fx.update(w || dt * 0.05);
      this.updateCamera(dt);
      this.render();
    }
    render() {
      const c = this.r.domElement, a = c.clientWidth / c.clientHeight;
      if (Math.abs(this.cam.aspect - a) > 0.001) {
        this.cam.aspect = a;
        this.cam.updateProjectionMatrix();
      }
      if (this.post) {
        this.post.comp.uniforms.exposure.value = this.exposure;
        this.post.render(this.scene, this.cam, 0.016);
      } else this.r.render(this.scene, this.cam);
    }

    updatePlayer(dt, inp) {
      const P = this.p, S = this.stats, od = P.odT > 0 ? 2 : 1;
      const fwd = this.aimDir(t1), right = t3.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
      // ---- flight: W flies where you look; heavy, with inertia
      const want = t4.set(0, 0, 0).addScaledVector(fwd, inp.mz || 0).addScaledVector(right, inp.mx || 0);
      want.y += ((inp.rise ? 1 : 0) - (inp.sink ? 1 : 0)) * 0.85;
      let spd = S.speed;
      const boosting = inp.dash && want.lengthSq() > 0.01 && P.energy > 2;
      if (boosting) {
        spd *= 2.1;
        P.energy -= 22 * dt;
        // exhaust wake from the boot thrusters
        if (Math.random() < dt * 40) for (const l of P.model.legs) {
          l.kn.getWorldPosition(t5);
          t5.y -= 0.45;
          this.fx.smokeAt(t5, t6.copy(P.vel).multiplyScalar(-0.15), new T.Color(0xb8c0c8), 0.35, 0.7, 1.4);
        }
      }
      want.multiplyScalar(spd);
      P.vel.lerp(want, 1 - Math.exp(-dt * (boosting ? 3.2 : 4.5)));
      P.pos.addScaledVector(P.vel, dt);
      if (P.pos.y < 0) {
        P.pos.y = 0;
        P.vel.y = Math.max(0, P.vel.y);
      }
      P.pos.y = Math.min(P.pos.y, 120);
      // solid scenery: slide along buildings, rocks and pillars instead of passing through them
      for (const pr of this.props) {
        if (!pr.alive || P.pos.y > pr.y1 + 0.5) continue;
        const dx = P.pos.x - pr.x, dz = P.pos.z - pr.z, d = Math.hypot(dx, dz), min = pr.r + 0.8;
        if (d < min && d > 1e-4) {
          P.pos.x = pr.x + (dx / d) * min;
          P.pos.z = pr.z + (dz / d) * min;
          const vn = (P.vel.x * dx + P.vel.z * dz) / d;
          if (vn < 0) {
            P.vel.x -= (vn * dx) / d;
            P.vel.z -= (vn * dz) / d;
            if (vn < -25) {
              this.shake = Math.max(this.shake, 0.5);
              ZB.audio.play('hit');
            }
          }
        }
      }
      const h = Math.hypot(P.pos.x, P.pos.z);
      if (h > ARENA) P.pos.multiplyScalar(ARENA / h).setY(P.pos.y);
      // ---- energy, missiles, overdrive
      P.shield = inp.guard && P.energy > 1;
      if (P.shield) P.energy -= 18 * dt;
      else P.energy = Math.min(100, P.energy + S.regen * dt * (boosting ? 0 : 1));
      P.mRegen += dt;
      if (P.mRegen > 2.5 && P.missiles < P.maxMissiles) {
        P.mRegen = 0;
        P.missiles++;
      }
      if (inp.transformP && P.od >= 100) {
        P.od = 0;
        P.odT = 10;
        P.model.setForm(2);
        this.ui.banner('OVERDRIVE', 'spark');
        ZB.audio.play('transform');
      }
      if (P.odT > 0 && (P.odT -= dt) <= 0) P.model.setForm(0);
      // ---- aim: whatever is under the crosshair
      this.cam.updateMatrixWorld();
      const aim = this.rayHit(this.camPos, fwd, 400);
      this.aimTarget = aim.e;
      const aimPoint = t4.copy(this.camPos).addScaledVector(fwd, aim.e ? aim.d : 300);
      this.aimPoint = aimPoint.clone();
      // ---- repulsors (hold)
      P.fireCd -= dt;
      if (inp.rush && P.fireCd <= 0 && P.energy > 2 && !P.charging) {
        P.fireCd = 0.13;
        P.energy -= 2.2;
        P.hand ^= 1;
        const arm = P.model.arms[P.hand];
        arm.fist.getWorldPosition(t2);
        const dir = t3.subVectors(aimPoint, t2).normalize();
        this.fireBolt(t2, dir, 140, 26 * S.rep * od, this.def.armor.glow, 'rep');
        this.fx.light(t2, this.def.armor.glow, 3, 9, 0.07);
        P.pose = P.hand ? 'blast' : 'blast2';
        P.poseT = 0.2;
        ZB.audio.play('blast');
      }
      // ---- missiles: hold to paint targets, release to fire
      if (inp.blast) {
        P.lockT -= dt;
        if (P.lockT <= 0 && P.locks.length < Math.min(S.locks, P.missiles)) {
          let best = null, bestA = 0.32;
          for (const e of this.enemies) {
            if (!e.alive || P.locks.includes(e)) continue;
            t2.subVectors(e.c, this.camPos);
            const d = t2.length();
            if (d > 220) continue;
            const ang = Math.acos(clamp(t2.dot(fwd) / d, -1, 1));
            if (ang < bestA) {
              bestA = ang;
              best = e;
            }
          }
          if (best) {
            P.locks.push(best);
            P.lockT = 0.22;
            ZB.audio.play('ui');
          }
        }
      } else if (inp.blastR || (P.locks.length && !inp.blast)) {
        const targets = P.locks.length ? P.locks : [null];
        targets.forEach((tg, i) => {
          if (P.missiles <= 0) return;
          P.missiles--;
          P.model.chest.getWorldPosition(t2).add(t3.set(rand(-0.3, 0.3), 0.6, 0));
          const dir = t3.copy(fwd).add(t4.set(rand(-0.4, 0.4), 0.5, rand(-0.4, 0.4))).normalize();
          const m = this.fireBolt(t2, dir, 40, 150 * od, 0xffb040, 'missile');
          m.target = tg;
          m.delay = i * 0.08;
        });
        if (targets.length) ZB.audio.play('dash');
        P.locks = [];
      }
      P.locks = P.locks.filter((e) => e.alive);
      // ---- core lance: hold E to charge, release to fire
      if (inp.charge && P.energy > 5 && !this.beam) {
        P.charging = true;
        P.charge = Math.min(1, P.charge + dt / 0.8);
        if (Math.random() < dt * 30) {
          P.model.core.getWorldPosition(t2);
          this.fx.spawn(t2.add(t3.set(rand(-1, 1), rand(-1, 1), rand(-1, 1))), t3.set(0, 0, 0), this.def.armor.glow, 0.25, 0.25, { grow: -0.6 });
        }
      } else if (P.charging) {
        P.charging = false;
        if (P.charge > 0.3) this.fireLance(P.charge, od);
        P.charge = 0;
      }
      if (this.beam) this.updateLance(dt);
      if (P.hurtT > 0) P.hurtT -= dt;
      P.model.thrust = Math.min(1, 0.25 + P.vel.length() / 45) * (P.pos.y > 0.2 || P.vel.y > 1 ? 1 : 0.15);
    }
    fireBolt(pos, dir, speed, dmg, color, kind) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: this.fx.sprites[0].s.material.map, color, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      s.scale.setScalar(kind === 'missile' ? 0.9 : 0.75);
      s.position.copy(pos);
      this.scene.add(s);
      const b = { s, pos: s.position, vel: dir.clone().multiplyScalar(speed), dmg, color, kind, life: kind === 'missile' ? 6 : 2.4, speed, delay: 0 };
      if (kind === 'missile') {
        const body = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 0.6, 8), metal(0xcfd4dc, 0.3, 0.9));
        body.rotation.x = Math.PI / 2;
        b.body = new T.Group();
        b.body.add(body);
        b.body.position.copy(pos);
        this.scene.add(b.body);
      }
      this.shots.push(b);
      return b;
    }
    fireLance(power, od) {
      const P = this.p;
      P.model.core.getWorldPosition(t2);
      const geo = new T.CylinderGeometry(1, 1, 1, 16, 1, true);
      geo.rotateX(Math.PI / 2);
      geo.translate(0, 0, 0.5);
      const outer = new T.Mesh(geo, new T.MeshBasicMaterial({ color: this.def.armor.glow, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      const core = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      core.scale.set(0.4, 0.4, 1);
      const g = new T.Group();
      g.add(outer, core);
      this.scene.add(g);
      this.beam = { g, t: 0, dur: 0.35 + power * 0.5, w: 0.35 + power * 0.8, dps: 420 * power * this.stats.lance * od, hit: new Set() };
      P.energy = Math.max(0, P.energy - 35 * power);
      ZB.audio.play('beamFire');
      this.shake = Math.max(this.shake, 0.5 + power);
    }
    updateLance(dt) {
      const B = this.beam, P = this.p;
      B.t += dt;
      P.model.core.getWorldPosition(t2);
      const dir = t3.subVectors(this.aimPoint, t2).normalize();
      const len = 260;
      B.g.position.copy(t2);
      B.g.lookAt(t4.copy(t2).add(dir));
      const k = 1 - Math.max(0, B.t - B.dur + 0.15) / 0.15;
      B.g.scale.set(B.w * k * (1 + Math.sin(B.t * 60) * 0.06), B.w * k, len);
      for (const e of this.enemies) {
        if (!e.alive) continue;
        t4.subVectors(e.c, t2);
        const along = t4.dot(dir);
        if (along < 0 || along > len) continue;
        if (Math.sqrt(Math.max(0, t4.lengthSq() - along * along)) < e.radius + B.w) {
          this.damage(e, B.dps * dt, e.c);
          if (Math.random() < dt * 20) this.fx.sparks(e.c, this.def.armor.glow, 4, 10, 0.8);
        }
      }
      if (Math.random() < dt * 25) this.fx.spawn(t4.copy(t2).addScaledVector(dir, rand(0, 60)), t1.set(rand(-3, 3), rand(-3, 3), rand(-3, 3)), this.def.armor.glow, 0.6, 0.3);
      if (B.t >= B.dur) {
        this.scene.remove(B.g);
        B.g.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        this.beam = null;
      }
    }
    damage(e, dmg, at) {
      if (!e.alive) return;
      // the Titan's glowing vents take double damage
      if (e.type === 'gunship' && at && e.parts.vents.some((v) => v.getWorldPosition(t1).distanceTo(at) < 3)) dmg *= 2;
      e.hp -= dmg;
      e.flash = 0.08;
      this.hitMarker = 0.12;
      if (this.ui.dmgNum) {
        const v = t1.copy(at || e.c).project(this.cam);
        if (v.z < 1 && dmg > 8) this.ui.dmgNum((v.x + 1) / 2, (1 - v.y) / 2, Math.round(dmg), dmg > 120, true);
      }
      if (e.hp <= 0) this.kill(e);
      else if (e.type === 'gunship') {
        const ph = e.hp < e.maxHp * 0.33 ? 2 : e.hp < e.maxHp * 0.66 ? 1 : 0;
        if (ph > e.phase) {
          e.phase = ph;
          this.ui.banner(ph === 1 ? 'TITAN DAMAGED' : 'TITAN CRITICAL', 'small');
          for (let i = 0; i < 3 + ph * 2; i++) this.spawn('drone', t2.copy(e.pos).add(t3.set(rand(-10, 10), rand(-3, 3), rand(-10, 10))));
        }
      }
    }
    kill(e) {
      e.alive = false;
      this.kills++;
      this.credits += e.d.credits;
      this.p.od = Math.min(100, this.p.od + (e.type === 'gunship' ? 100 : 12));
      const big = e.type === 'gunship' ? 4 : e.type === 'walker' ? 2.2 : 1.2;
      this.fx.burst(e.c, 0xffa040, big);
      this.fx.rubble(e.c, 0x2a2c33, Math.round(6 * big), 14);
      this.fx.dust(e.pos, Math.round(4 * big), 0x555555, big * 0.6);
      if (e.pos.y < 4) this.addCrater(e.pos.x, e.pos.z, big * 1.6);
      ZB.audio.play(big > 2 ? 'bigboom' : 'boom');
      this.shake = Math.max(this.shake, big * 0.4);
      if (e.type === 'gunship') {
        this.slow = 0.3;
        this.slowT = 1.4;
        if (this.post) this.post.flash = 0.7;
      }
      // falling wreck
      e.fall = { vy: 0, spin: v3().set(rand(-3, 3), rand(-3, 3), rand(-3, 3)) };
      setTimeout(() => this.scene.remove(e.g), 9000);
    }
    hurtPlayer(dmg, from) {
      const P = this.p;
      if (this.over || this.intro > 0) return;
      if (P.shield) {
        dmg *= 0.2;
        this.fx.sparks(P.c, 0x9fe8ff, 6, 8, 0.8);
        ZB.audio.play('guard');
      } else ZB.audio.play('hit');
      P.hp -= dmg;
      P.hurtT = 0.25;
      this.shake = Math.max(this.shake, 0.25);
      this.dmgDir = { yaw: Math.atan2(from.x - P.pos.x, from.z - P.pos.z) - this.yaw, t: 1 };
      P.model.setDamage(1 - Math.max(0, P.hp) / P.maxHp);
      if (P.hp <= 0) {
        this.fx.burst(P.c, 0xff6020, 2);
        ZB.audio.play('ko');
        this.finish(false);
      }
    }
    finish(win) {
      if (this.over) return;
      this.over = true;
      this.overT = win ? 2.8 : 2.4;
      if (win) this.ui.banner('MISSION COMPLETE', 'ko');
      else this.ui.banner('SUIT CRITICAL', 'ko');
      this.result = { win, kills: this.kills, credits: this.credits + (win ? this.m.credits : 0), time: this.time, hpRatio: Math.max(0, this.p.hp) / this.p.maxHp };
    }

    updateEnemies(dt) {
      const P = this.p;
      for (const e of this.enemies) {
        e.c.copy(e.pos);
        if (e.type === 'walker') e.c.y += 4.2;
        if (e.type === 'turret') e.c.y += 1.6;
        if (e.fall) {
          // wreck tumbling down
          if (e.pos.y > 0) {
            e.fall.vy -= 30 * dt;
            e.pos.y = Math.max(0, e.pos.y + e.fall.vy * dt);
            e.g.rotation.x += e.fall.spin.x * dt;
            e.g.rotation.z += e.fall.spin.z * dt;
            if (Math.random() < dt * 30) this.fx.smokeAt(e.pos, t1.set(0, 2, 0), new T.Color(0x333333), 1.2, 1.2, 1);
          } else if (Math.random() < dt * 8) {
            this.fx.smokeAt(e.pos, t1.set(rand(-0.5, 0.5), 3, rand(-0.5, 0.5)), new T.Color(0x2a2826), 1.4 * e.d.size, 2.5, 1.6);
            if (Math.random() < 0.3) this.fx.spawn(t2.copy(e.pos).setY(e.pos.y + 0.5), t3.set(0, 2, 0), 0xff8030, 0.5 * e.d.size, 0.4);
          }
          continue;
        }
        if (!e.alive) continue;
        e.t += dt;
        e.cd -= dt;
        const toP = t1.subVectors(P.c, e.c), dist = toP.length();
        toP.divideScalar(dist || 1);
        const d = e.d;
        if (e.type === 'drone') {
          // orbit the player, bobbing, keeping a standoff distance
          const tang = t2.set(-toP.z, 0, toP.x).multiplyScalar(Math.sign(e.orbit) * d.speed);
          const radial = t3.copy(toP).multiplyScalar((dist - Math.abs(e.orbit)) * 0.8);
          const want = tang.add(radial);
          want.y += (P.pos.y + 6 + Math.sin(e.t) * 4 - e.pos.y) * 0.8;
          e.vel.lerp(want, 1 - Math.exp(-dt * 2));
          e.pos.addScaledVector(e.vel, dt);
          e.g.lookAt(P.c);
          for (const r of e.parts.rotors) r.rotation.y += dt * 40;
        } else if (e.type === 'interceptor') {
          // strafing runs: dive at the player, overshoot, loop back
          if (!e.run || e.t > e.runT) {
            e.run = v3().copy(P.c).add(t2.set(rand(-25, 25), rand(-5, 15), rand(-25, 25)));
            e.runT = e.t + rand(3, 5);
          }
          const want = t2.subVectors(e.run, e.pos);
          if (want.length() < 8) e.run.addScaledVector(want.normalize(), 60);
          want.normalize().multiplyScalar(d.speed);
          e.vel.lerp(want, 1 - Math.exp(-dt * 1.4));
          e.pos.addScaledVector(e.vel, dt);
          e.g.lookAt(t2.copy(e.pos).add(e.vel));
        } else if (e.type === 'turret') {
          e.parts.head.rotation.y = Math.atan2(toP.x, toP.z);
        } else if (e.type === 'walker') {
          const flat = t2.set(toP.x, 0, toP.z).normalize();
          if (dist > 30) e.pos.addScaledVector(flat, d.speed * dt);
          e.g.rotation.y = Math.atan2(flat.x, flat.z);
          for (const l of e.parts.legs) {
            const ph = e.t * 2.4 + (l.s > 0 ? Math.PI : 0);
            l.hip.rotation.x = Math.sin(ph) * 0.4;
            l.kn.rotation.x = Math.max(0, -Math.cos(ph)) * 0.6;
          }
          e.parts.body.position.y = 4.2 + Math.abs(Math.sin(e.t * 2.4)) * 0.2;
        } else if (e.type === 'gunship') {
          const a = e.t * 0.12;
          const want = t2.set(Math.cos(a) * 60, 36 + Math.sin(e.t * 0.5) * 6, Math.sin(a) * 60);
          e.pos.lerp(want, 1 - Math.exp(-dt * 0.4));
          e.g.rotation.y = Math.atan2(toP.x, toP.z);
          e.parts.cannon.lookAt(P.c);
          for (const v of e.parts.vents) v.material.color.setScalar(2 + Math.sin(e.t * 6) * 0.8).multiply(new T.Color(1, 0.16, 0.22));
        }
        if (e.pos.y < 0) e.pos.y = 0;
        if (e.flash > 0) e.flash -= dt;
        if (e.burst && (e.burst.t -= dt) <= 0) {
          const B = e.burst, walker = e.type === 'walker';
          // re-aim each round of the burst
          const spread = 0.035 + dist * 0.0009;
          B.dir.copy(t2.copy(P.c).addScaledVector(P.vel, (dist / 70) * Math.random())).sub(e.c).normalize().add(t4.set(rand(-spread, spread), rand(-spread, spread), rand(-spread, spread))).normalize();
          this.enemyShot(t3.copy(e.c).addScaledVector(B.dir, e.radius), B.dir, walker ? 55 : 75, d.dmg, walker ? 0xffa020 : 0xff2a3a, false, walker ? 1.4 : 0.55);
          B.t = 0.11;
          if (--B.n <= 0) e.burst = null;
        }
        // ---- firing
        if (e.cd <= 0 && dist < (e.type === 'gunship' ? 200 : 150)) {
          const rate = d.fire * (e.type === 'gunship' ? [1, 0.75, 0.55][e.phase] : 1);
          e.cd = rate * rand(0.8, 1.3);
          const lead = t2.copy(P.c).addScaledVector(P.vel, dist / 70);
          const dir = t3.subVectors(lead, e.c).normalize().add(t4.set(rand(-0.04, 0.04), rand(-0.04, 0.04), rand(-0.04, 0.04))).normalize();
          if (e.type === 'gunship' && Math.random() < 0.3) {
            for (let i = 0; i < 6; i++) this.enemyShot(t4.copy(e.pos).add(t1.set(rand(-6, 6), -1, rand(-6, 6))), t3.set(rand(-1, 1), 0.6, rand(-1, 1)).normalize(), 26, d.dmg * 1.4, 0xff6020, true);
            ZB.audio.play('dash');
          } else {
            // bursts are fired over the next frames (game time, so pause and slow-mo apply)
            e.burst = { n: e.type === 'turret' ? 3 : e.type === 'gunship' ? 4 : 1, t: 0, dir: dir.clone() };
            ZB.audio.play(e.type === 'walker' ? 'heavy' : 'blast');
          }
        }
      }
    }
    enemyShot(pos, dir, speed, dmg, color, homing, size) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: this.fx.sprites[0].s.material.map, color, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      s.scale.setScalar((size || 0.55) * 2);
      s.position.copy(pos);
      this.scene.add(s);
      this.eshots.push({ s, pos: s.position, vel: dir.clone().multiplyScalar(speed), dmg, color, homing, life: 5, size: size || 0.55 });
    }
    updateShots(dt) {
      const P = this.p;
      // player fire
      for (let i = this.shots.length - 1; i >= 0; i--) {
        const b = this.shots[i];
        b.life -= dt;
        if (b.delay > 0) {
          b.delay -= dt;
          continue;
        }
        if (b.kind === 'missile') {
          const tg = b.target && b.target.alive ? b.target : null;
          b.speed = Math.min(130, b.speed + 120 * dt);
          const want = tg ? t1.subVectors(tg.c, b.pos).normalize() : t1.copy(b.vel).normalize();
          b.vel.normalize().lerp(want, Math.min(1, dt * (tg ? 5 : 0.5))).normalize().multiplyScalar(b.speed);
          if (Math.random() < dt * 40) this.fx.smokeAt(b.pos, t2.set(0, 0.4, 0), new T.Color(0xbbbbbb), 0.35, 0.8, 0.8);
        }
        prevPos.copy(b.pos);
        b.pos.addScaledVector(b.vel, dt);
        if (b.body) {
          b.body.position.copy(b.pos);
          b.body.lookAt(t2.copy(b.pos).add(b.vel));
        }
        let dead = b.life <= 0 || b.pos.y < 0;
        if (!dead) {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (segDist(prevPos, b.pos, e.c) < e.radius + (b.kind === 'missile' ? 0.8 : 0.4)) {
              this.damage(e, b.dmg, b.pos);
              dead = true;
              break;
            }
          }
        }
        if (dead) {
          this.fx.burst(b.pos, b.color, b.kind === 'missile' ? 0.8 : 0.25);
          if (b.kind === 'missile') {
            ZB.audio.play('boom');
            for (const e of this.enemies) if (e.alive && e.c.distanceTo(b.pos) < 5 + e.radius) this.damage(e, b.dmg * 0.3, e.c);
          }
          this.scene.remove(b.s);
          b.s.material.dispose();
          if (b.body) this.scene.remove(b.body);
          this.shots.splice(i, 1);
        }
      }
      // enemy fire
      for (let i = this.eshots.length - 1; i >= 0; i--) {
        const s = this.eshots[i];
        s.life -= dt;
        if (s.homing) {
          const sp = s.vel.length() + 20 * dt;
          s.vel.normalize().lerp(t1.subVectors(P.c, s.pos).normalize(), Math.min(1, dt * 1.6)).normalize().multiplyScalar(sp);
          if (Math.random() < dt * 30) this.fx.smokeAt(s.pos, t2.set(0, 0.3, 0), new T.Color(0x555555), 0.4, 0.8, 0.6);
        }
        prevPos.copy(s.pos);
        s.pos.addScaledVector(s.vel, dt);
        let dead = s.life <= 0 || s.pos.y < 0;
        if (!dead && segDist(prevPos, s.pos, P.c) < 0.9 + s.size) {
          this.hurtPlayer(s.dmg, s.pos);
          dead = true;
        }
        if (dead) {
          this.fx.burst(s.pos, s.color, 0.3);
          this.scene.remove(s.s);
          s.s.material.dispose();
          this.eshots.splice(i, 1);
        }
      }
    }

    animatePlayer(dt) {
      const P = this.p, m = P.model;
      m.root.position.copy(P.pos);
      m.root.rotation.y = this.yaw;
      // lean into flight like a real flier: horizontal when going fast, upright when hovering
      const fw = t1.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), sp = P.vel.length();
      const lean = clamp(P.vel.dot(fw) / 30, -0.3, 1.25), side = clamp(-P.vel.dot(t2.set(fw.z, 0, -fw.x)) / 40, -0.5, 0.5);
      m.tilt.rotation.x += (lean - m.tilt.rotation.x) * Math.min(1, dt * 5);
      m.tilt.rotation.z += (side - m.tilt.rotation.z) * Math.min(1, dt * 5);
      if (P.poseT > 0) P.poseT -= dt;
      let pose = sp > 22 ? 'fly' : 'idle';
      if (P.charging || this.beam) pose = 'beam';
      else if (P.shield) pose = 'guard';
      else if (P.poseT > 0) pose = P.pose;
      if (this.intro <= 0) m.setPose(pose);
      // aim the firing arm at the target
      if (pose === 'blast' || pose === 'blast2') m.target[pose === 'blast' ? 'aRx' : 'aLx'] = -1.55 - this.pitch;
      m.update(dt || 0.0001, P.odT > 0 ? 0.7 : P.charging ? 0.5 : 0);
      if (P.shield) {
        if (!this.bubble) {
          this.bubble = new T.Mesh(new T.SphereGeometry(1.6, 24, 16), new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false }));
          this.scene.add(this.bubble);
        }
        this.bubble.visible = true;
        this.bubble.position.copy(P.c);
      } else if (this.bubble) this.bubble.visible = false;
      // hit feedback: a short recoil wobble on whatever just got shot (materials are shared, so no colour flash)
      for (const e of this.enemies) if (e.alive) e.g.scale.setScalar(e.flash > 0 ? 1.06 : 1);
    }
    updateCamera(dt) {
      const P = this.p, cam = this.cam;
      const fwd = this.aimDir(t1);
      if (this.intro > 0) {
        const a = this.intro * 0.8 + this.yaw + Math.PI;
        t2.set(P.c.x + Math.sin(a) * 4.5, P.c.y + 0.6, P.c.z + Math.cos(a) * 4.5);
        this.camPos.lerp(t2, 1 - Math.exp(-dt * 6));
        cam.position.copy(this.camPos);
        cam.lookAt(P.c);
      } else {
        // over-the-shoulder chase cam
        const right = t2.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
        const want = t3.copy(P.c).addScaledVector(fwd, -6.2).addScaledVector(UP, 1.1).addScaledVector(right, 1.35);
        if (want.y < 0.4) want.y = 0.4;
        this.camPos.lerp(want, 1 - Math.exp(-dt * 14));
        cam.position.copy(this.camPos);
        cam.lookAt(t4.copy(this.camPos).add(fwd));
      }
      // slight handheld drift + buffeting that grows with speed
      const sp = this.p.vel.length(), tt = this.time;
      cam.position.y += Math.sin(tt * 1.3) * 0.03 + Math.sin(tt * 23) * 0.004 * Math.min(1, sp / 40);
      cam.rotateZ(Math.sin(tt * 0.7) * 0.006 + Math.sin(tt * 17) * 0.002 * Math.min(1, sp / 40));
      if (this.shake > 0) {
        cam.position.add(t4.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.shake * 0.25));
        this.shake = Math.max(0, this.shake - dt * 3);
      }
      const fov = 66 + Math.min(10, this.p.vel.length() * 0.12);
      if (Math.abs(cam.fov - fov) > 0.05) {
        cam.fov += (fov - cam.fov) * Math.min(1, dt * 4);
        cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld();
      this.sun.position.set(P.pos.x + 40, P.pos.y + 80, P.pos.z + 25);
      this.sun.target.position.copy(P.pos);
      if (this.dmgDir && (this.dmgDir.t -= dt) <= 0) this.dmgDir = null;
      if (this.hitMarker > 0) this.hitMarker -= dt;
    }
    // screen positions of enemies for HUD brackets
    screenOf(v) {
      const p = t1.copy(v).project(this.cam);
      return { x: (p.x + 1) / 2, y: (1 - p.y) / 2, behind: p.z > 1 };
    }
    dispose() {
      ZB.audio.chargeLoop(false);
      this.scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mm) => mm.dispose && mm.dispose());
      });
    }
  }
  ZB.Mission = Mission;
})();
