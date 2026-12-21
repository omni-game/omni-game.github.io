'use strict';
// AEGIS PROTOCOL — menus, hangar, mission flow, helmet HUD, duel HUD and the main loop.
(function () {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------------- save data
  const SAVE_KEY = 'aegis-protocol-save-v1';
  const DEFAULT = () => ({ cleared: {}, suits: ['sentinel'], suit: 'sentinel', credits: 0, up: {}, owned: {}, costume: {}, wins: {}, best: {}, vol: { sfx: 0.7, music: 0.35 }, sens: 1, invertY: false, quality: 'high', bestSurvival: 0 });
  let save = load();
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      return Object.assign(DEFAULT(), s || {});
    } catch (e) {
      return DEFAULT();
    }
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage unavailable */ }
  }
  const applyPrefs = () => {
    ZB.audio.setVolume('sfx', save.vol.sfx);
    ZB.audio.setVolume('music', save.vol.music);
    ZB.mouseSens = save.sens;
    ZB.invertY = save.invertY;
  };
  applyPrefs();
  const maxFormFor = (id) => ZB.byId(id).forms.length - 1;
  const missionOpen = (i) => i === 0 || !!save.cleared[ZB.MISSIONS[i - 1].id];
  const costumeOwned = (c) => c.price === 0 || !!save.owned['paint:' + c.id];

  // ---------------- renderer
  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  function applyQuality() {
    ZB.quality = save.quality;
    renderer.setPixelRatio(save.quality === 'low' ? 1 : Math.min(devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = save.quality !== 'low';
    renderer.setSize(innerWidth, innerHeight, false);
  }
  applyQuality();
  addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight, false));
  const showcase = new ZB.Showcase(renderer);
  let battle = null, mission = null, lastLaunch = null, pauseOpen = false, current = 'title';
  const game = () => battle || mission;

  // ---------------- screens
  function go(id) {
    current = id;
    $$('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
    if (ENTER[id]) ENTER[id]();
  }
  function hideScreens() {
    current = null;
    $$('.screen').forEach((s) => s.classList.remove('show'));
  }
  $$('[data-go]').forEach((b) =>
    b.addEventListener('click', () => {
      const to = b.dataset.go;
      ZB.audio.play(b.classList.contains('back') ? 'uiBack' : 'ui');
      if (to === 'training' || to === 'select' || to === 'survival') return openSelect(to === 'select' ? 'versus' : to);
      go(to);
    }),
  );
  const show = (id, extra) => showcase.show([Object.assign({ id, form: 0, x: 0, yaw: -0.45, pose: 'idle', aura: 0, costume: save.costume[id] }, extra || {})]);
  const ENTER = {
    menu() {
      show(save.suit, { suitUp: true });
      const done = ZB.MISSIONS.filter((m) => save.cleared[m.id]).length;
      $('#menuProgress').textContent = `Missions ${done}/${ZB.MISSIONS.length} · Suits ${save.suits.length}/${ZB.ROSTER.length} · ${save.credits} credits`;
      ZB.audio.music(2);
      setTimeout(() => ZB.models.prefetch && ZB.models.prefetch(save.suits), 1500);
    },
    missions() { renderMissions(); },
    hangar() { renderHangar(true); },
    controls() { showcase.show([]); },
    settings() {
      showcase.show([]);
      $('#volSfx').value = save.vol.sfx;
      $('#volMusic').value = save.vol.music;
      $('#sens').value = save.sens;
      $('#invertY').checked = save.invertY;
      $('#quality').value = save.quality;
    },
  };

  // ---------------- title
  function startFromTitle() {
    if (current !== 'title') return;
    ZB.audio.unlock();
    ZB.audio.play('spark');
    go('menu');
  }
  $('#title').addEventListener('pointerdown', startFromTitle);
  addEventListener('keydown', (e) => {
    if (current === 'title') startFromTitle();
    else if (e.code === 'Escape' && current && current !== 'menu' && !game()) {
      const back = document.querySelector('.screen.show .back');
      if (back) back.click();
    }
  });
  show('sentinel', { suitUp: true, yaw: -0.5 });

  // ---------------- suit cards
  function card(def, sel, locked, onClick, note) {
    const b = document.createElement('button');
    b.className = 'card' + (sel ? ' sel' : '') + (locked ? ' locked' : '');
    b.style.setProperty('--a', hex(def.armor.paint));
    b.style.setProperty('--g', hex(def.armor.glow));
    b.innerHTML = `<span class="ini"></span><b>${esc(def.name)}</b><small>${locked ? esc(note || 'Locked') : esc(def.title)}</small>`;
    if (!locked) b.addEventListener('click', () => { ZB.audio.play('ui'); onClick(); });
    return b;
  }
  const unlockNote = (id) => {
    const m = ZB.MISSIONS.find((x) => (x.unlock || []).includes(id));
    return m ? 'Clear ' + m.name : 'Locked';
  };
  function suitRoster(el, sel, onPick, all) {
    el.innerHTML = '';
    for (const def of ZB.ROSTER) {
      const locked = !all && !save.suits.includes(def.id);
      el.appendChild(card(def, sel === def.id, locked, () => onPick(def.id), unlockNote(def.id)));
    }
  }

  // ---------------- missions
  let selMission = 0;
  function renderMissions() {
    $('#misCredits').textContent = save.credits + ' cr';
    const list = $('#misList');
    list.innerHTML = '';
    ZB.MISSIONS.forEach((m, i) => {
      const b = document.createElement('button');
      const open = missionOpen(i), done = save.cleared[m.id];
      b.className = 'mis' + (i === selMission ? ' sel' : '') + (done ? ' done' : '') + (m.boss ? ' boss' : '');
      b.disabled = !open;
      b.innerHTML = `<i>${String(i + 1).padStart(2, '0')}</i><b>${esc(m.name)}</b><small>${open ? esc(ZB.stageById(m.stage).name) : 'Classified'}</small>`;
      b.onclick = () => { ZB.audio.play('ui'); selMission = i; renderMissions(); };
      list.appendChild(b);
    });
    const m = ZB.MISSIONS[selMission];
    $('#mbStage').textContent = ZB.stageById(m.stage).name.toUpperCase();
    $('#mbName').textContent = m.name;
    $('#mbText').textContent = m.brief;
    const types = {};
    for (const w of m.waves) for (const g of w) types[g.type] = (types[g.type] || 0) + g.count;
    $('#mbWaves').textContent = `${m.waves.length} wave${m.waves.length > 1 ? 's' : ''} · ` + Object.entries(types).map(([t, n]) => `${n}× ${ZB.ENEMIES[t].name}`).join(', ') + ` · reward ${m.credits} cr`;
    $('#mbTip').textContent = m.tips || '';
    if (!save.suits.includes(save.suit)) save.suit = 'sentinel';
    suitRoster($('#mbSuits'), save.suit, (id) => { save.suit = id; persist(); renderMissions(); });
    show(save.suit, { x: 0, yaw: -0.4 });
  }
  $('#mbStart').addEventListener('click', () => {
    ZB.audio.play('ui');
    launchMission(ZB.MISSIONS[selMission]);
  });

  // ---------------- versus / training / survival select
  let selP = 'sentinel', selE = 'obsidian', selMode = 'versus';
  const startForm = () => +$('#optForm').value || 0;
  function fillOpts() {
    const f = $('#optForm'), keep = f.dataset.id === selP ? f.value : '0';
    f.innerHTML = '';
    ZB.byId(selP).forms.forEach((x, i) => f.add(new Option(x.name, i)));
    f.dataset.id = selP;
    f.value = keep;
    const c = $('#optCostume');
    c.innerHTML = '';
    for (const x of ZB.COSTUMES) if (costumeOwned(x)) c.add(new Option(x.name, x.id));
    c.value = save.costume[selP] || 'default';
  }
  $('#optCostume').addEventListener('change', (e) => {
    save.costume[selP] = e.target.value;
    persist();
  });
  function openSelect(mode) {
    selMode = mode;
    const training = mode === 'training', solo = mode === 'survival';
    if (!save.suits.includes(selP)) selP = save.suits[0];
    $('#selectTitle').textContent = { training: 'Training', versus: 'Versus', survival: 'Survival' }[mode];
    $('#oppLabel').textContent = training ? 'Training partner' : 'CPU opponent';
    $('#rosterE').parentElement.classList.toggle('hidden', solo);
    $('#optDiffWrap').classList.toggle('hidden', training);
    $('#optDummyWrap').classList.toggle('hidden', !training);
    $('#selectStart').textContent = mode === 'survival' ? 'START SURVIVAL' : 'ENGAGE';
    const st = $('#optStage'), keep = st.value;
    st.innerHTML = '';
    for (const x of ZB.STAGES) st.add(new Option(x.name, x.id));
    if (keep) st.value = keep;
    const draw = () => {
      suitRoster($('#rosterP'), selP, (id) => { selP = id; fillOpts(); draw(); });
      suitRoster($('#rosterE'), selE, (id) => { selE = id; draw(); }, true);
    };
    fillOpts();
    draw();
    showcase.show([]);
    go('select');
  }
  $('#selectStart').addEventListener('click', () => {
    ZB.audio.play('ui');
    if (selMode === 'survival') return startSurvival(selP, +$('#optDiff').value, startForm());
    const training = selMode === 'training', dummy = $('#optDummy').value;
    const ai = training ? (dummy === 'dummy' ? null : +dummy) : +$('#optDiff').value;
    launch({
      mode: training ? 'training' : 'versus', stage: $('#optStage').value, goal: 'win', diff: ai,
      p1: { id: selP, form: startForm(), maxForm: maxFormFor(selP), infiniteKi: training, costume: save.costume[selP] },
      p2: { id: selE, form: 0, maxForm: maxFormFor(selE), ai, dummy: training && dummy === 'dummy' },
    });
  });
  let surv = null;
  function startSurvival(pid, diff, form) {
    surv = { pid, diff, form, wave: 1, hp: 1 };
    nextWave();
  }
  function nextWave() {
    const pool = ZB.ROSTER.map((r) => r.id).filter((id) => id !== surv.pid);
    const opp = pool[Math.floor(Math.random() * pool.length)];
    launch({
      mode: 'survival', wave: surv.wave, stage: ZB.STAGES[surv.wave % ZB.STAGES.length].id, goal: 'win',
      p1: { id: surv.pid, form: surv.form || 0, maxForm: maxFormFor(surv.pid), costume: save.costume[surv.pid], hp: surv.hp },
      p2: { id: opp, form: Math.min(maxFormFor(opp), Math.floor((surv.wave - 1) / 3)), maxForm: maxFormFor(opp), ai: Math.min(0.95, surv.diff + surv.wave * 0.03) },
    });
  }

  // ---------------- hangar
  let hgSel = 'sentinel';
  const upCost = (u) => u.cost * ((save.up[u.id] || 0) + 1);
  function renderHangar(rebuild) {
    if (!save.suits.includes(hgSel)) hgSel = save.suit;
    $('#hgCredits').textContent = save.credits + ' cr';
    suitRoster($('#hgSuits'), hgSel, (id) => { hgSel = id; save.suit = id; persist(); renderHangar(true); });
    const d = ZB.byId(hgSel);
    const bar = (v) => `<span class="sbar"><i style="width:${clamp(v, 0, 1) * 100}%"></i></span>`;
    $('#hgInfo').innerHTML = `<h3>${esc(d.name)}</h3><p class="muted">${esc(d.bio)}</p>
      <div class="sstats"><span>Armour</span>${bar(d.hp / 15000)}<span>Speed</span>${bar((d.spd - 0.7) / 0.5)}<span>Power</span>${bar((d.pow - 0.8) / 0.35)}</div>
      <p class="muted">Duel specials: ${esc(d.supers.map((s) => s.name).join(' · '))} · Ultimate: ${esc(d.ultimate.name)}</p>`;
    const up = $('#hgUp');
    up.innerHTML = '';
    for (const u of ZB.UPGRADES) {
      const lv = save.up[u.id] || 0, max = lv >= ZB.UPGRADE_MAX, cost = upCost(u);
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<b>${esc(u.name)}<small>${esc(u.desc)}</small></b><span class="pips">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(ZB.UPGRADE_MAX - lv)}</span>`;
      const btn = document.createElement('button');
      btn.className = 'buy';
      btn.textContent = max ? 'MAX' : cost + ' cr';
      btn.disabled = max || save.credits < cost;
      btn.onclick = () => {
        save.credits -= cost;
        save.up[u.id] = lv + 1;
        persist();
        ZB.audio.play('transform');
        renderHangar(false);
      };
      row.appendChild(btn);
      up.appendChild(row);
    }
    const pt = $('#hgPaint');
    pt.innerHTML = '';
    for (const c of ZB.COSTUMES) {
      const owned = costumeOwned(c), on = (save.costume[hgSel] || 'default') === c.id;
      const p = ZB.paintFor(d, c.id);
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<span class="sw"><i style="background:${hex(p.paint)}"></i><i style="background:${hex(p.trim)}"></i><i style="background:${hex(p.glow)}"></i></span><b>${esc(c.name)}</b>`;
      const btn = document.createElement('button');
      btn.className = owned ? '' : 'buy';
      btn.textContent = on ? 'EQUIPPED' : owned ? 'Equip' : c.price + ' cr';
      btn.disabled = on || (!owned && save.credits < c.price);
      btn.onclick = () => {
        if (!owned) {
          save.credits -= c.price;
          save.owned['paint:' + c.id] = true;
        }
        save.costume[hgSel] = c.id;
        persist();
        ZB.audio.play('ui');
        renderHangar(true);
      };
      row.appendChild(btn);
      pt.appendChild(row);
    }
    if (rebuild) show(hgSel, { suitUp: true, yaw: -0.35 });
  }
  $('#hgSuitUp').addEventListener('click', () => {
    ZB.audio.play('transform');
    show(hgSel, { suitUp: true, yaw: -0.35 });
  });

  // ---------------- settings
  $('#volSfx').addEventListener('input', (e) => { save.vol.sfx = +e.target.value; applyPrefs(); persist(); });
  $('#volMusic').addEventListener('input', (e) => { save.vol.music = +e.target.value; applyPrefs(); persist(); });
  $('#volSfx').addEventListener('change', () => ZB.audio.play('hit'));
  $('#sens').addEventListener('input', (e) => { save.sens = +e.target.value; applyPrefs(); persist(); });
  $('#invertY').addEventListener('change', (e) => { save.invertY = e.target.checked; applyPrefs(); persist(); });
  $('#quality').addEventListener('change', (e) => { save.quality = e.target.value; persist(); applyQuality(); });
  $('#resetSave').addEventListener('click', () => {
    if (!confirm('Reset all mission progress, credits and upgrades?')) return;
    const keep = { vol: save.vol, sens: save.sens, invertY: save.invertY, quality: save.quality };
    save = Object.assign(DEFAULT(), keep);
    persist();
    ZB.audio.play('uiBack');
  });

  // ---------------- shared HUD hooks
  const H = {};
  ['h1port', 'h1name', 'h1form', 'h1hp', 'h1hpd', 'h1ki', 'h1orbs', 'h2port', 'h2name', 'h2form', 'h2hp', 'h2hpd', 'h2ki', 'h2orbs', 'htimer', 'combo1', 'combo2', 'banner', 'toast', 'goal', 'mash', 'mashBar', 'superList'].forEach((id) => (H[id] = document.getElementById(id)));
  for (const k of ['h1ki', 'h2ki']) H[k].innerHTML = '<span><i></i></span>'.repeat(5);
  for (const k of ['h1orbs', 'h2orbs']) H[k].innerHTML = '<span></span>'.repeat(ZB.SKILL_MAX);
  let toastT = 0, comboT = [0, 0], lbT = 0;
  const hooks = {
    banner(text, kind, team) {
      const b = H.banner;
      b.className = '';
      void b.offsetWidth;
      b.textContent = text;
      const color = { fight: '#29d4ff', ko: '#ff4a5e', spark: '#ffffff', clash: '#ffb020', form: '#9fefff' }[kind];
      const f = team === 0 ? battle && battle.p1 : team === 1 ? battle && battle.p2 : null;
      b.style.setProperty('--bc', color || (f ? hex(f.model.form.aura) : '#29d4ff'));
      b.className = 'go ' + (kind || '') + (kind === 'super' || kind === 'ult' || kind === 'small' ? team === 1 ? ' p2side' : team === 0 ? ' p1side' : '' : '');
    },
    toast(text) {
      H.toast.textContent = text;
      H.toast.classList.add('show');
      toastT = 1.6;
    },
    dmgNum(x, y, n, big, mine) {
      const el = document.createElement('div');
      el.className = 'dmg' + (big ? ' big' : '') + (mine ? ' mine' : '');
      el.textContent = n;
      el.style.left = (x * 100).toFixed(2) + '%';
      el.style.top = (y * 100).toFixed(2) + '%';
      el.style.setProperty('--dx', (Math.random() * 60 - 30).toFixed(0) + 'px');
      $('#dmgLayer').appendChild(el);
      setTimeout(() => el.remove(), 900);
    },
    combo(team, n, dmg) {
      if (n < 2) return;
      const el = team === 0 ? H.combo1 : H.combo2;
      el.innerHTML = `${n} HITS<small>${dmg} dmg</small>`;
      el.classList.add('show');
      comboT[team] = 1.6;
    },
    mash(showIt, p) {
      H.mash.classList.toggle('hidden', !showIt);
      if (showIt) H.mashBar.style.width = ((p + 1) / 2) * 100 + '%';
    },
    letterbox(t) {
      $('#letterbox').classList.add('on');
      lbT = t;
    },
    boot(lines) {
      const el = $('#boot');
      if (!lines) {
        el.innerHTML = '';
        $('#mhud').classList.remove('booting');
        return;
      }
      $('#mhud').classList.add('booting');
      const html = lines.map((l) => `<div>&gt; ${esc(l)} <b>OK</b></div>`).join('');
      if (el.innerHTML !== html) {
        el.innerHTML = html;
        ZB.audio.play('ui');
      }
    },
  };
  function tickShared(dt) {
    if (toastT > 0 && (toastT -= dt) <= 0) H.toast.classList.remove('show');
    for (const t of [0, 1]) if (comboT[t] > 0 && (comboT[t] -= dt) <= 0) (t ? H.combo2 : H.combo1).classList.remove('show');
    if (lbT > 0 && (lbT -= dt) <= 0) $('#letterbox').classList.remove('on');
  }

  // ---------------- duel HUD
  function hudInit(b) {
    for (const [f, n] of [[b.p1, 1], [b.p2, 2]]) {
      H[`h${n}name`].textContent = f.def.name;
      H[`h${n}port`].textContent = '';
      H[`h${n}port`].style.setProperty('--a', hex(f.def.armor.paint));
      H[`h${n}port`].style.setProperty('--g', hex(f.def.armor.glow));
      H[`h${n}hpd`].style.width = '100%';
    }
    H.goal.textContent = b.opts.mode === 'training' ? 'TRAINING — infinite reactor power' : b.opts.mode === 'survival' ? `SURVIVAL — duel ${b.opts.wave}` : '';
    H.combo1.classList.remove('show');
    H.combo2.classList.remove('show');
    H.mash.classList.add('hidden');
    H.banner.className = '';
  }
  let superCue = 0;
  function hudUpdate(b, inp) {
    const os = b.oppScreen, mark = $('#oppMark'), arrow = $('#oppArrow');
    if (os && !b.over && b.intro <= 0) {
      const on = !os.behind && os.x > 0.04 && os.x < 0.96 && os.y > 0.1 && os.y < 0.94;
      mark.style.display = on ? 'block' : 'none';
      arrow.style.display = on ? 'none' : 'block';
      if (on) mark.style.transform = `translate(${(os.x * innerWidth).toFixed(0)}px, ${(os.y * innerHeight).toFixed(0)}px)`;
      else {
        let ax = os.x - 0.5, ay = os.y - 0.5;
        if (os.behind) { ax = -ax; ay = Math.abs(ay) + 0.3; }
        const k = 0.42 / Math.max(Math.abs(ax), Math.abs(ay), 0.001);
        arrow.style.transform = `translate(${((0.5 + ax * k) * innerWidth).toFixed(0)}px, ${((0.5 + ay * k) * innerHeight).toFixed(0)}px) rotate(${Math.atan2(ay, ax).toFixed(3)}rad)`;
      }
    } else mark.style.display = arrow.style.display = 'none';
    $('#chase').classList.toggle('hidden', !b.chaseReady);
    const cheapest = Math.min(...b.p1.def.supers.map((s) => s.cost));
    if (b.p1.ki >= cheapest && superCue < cheapest && !b.over) hooks.toast('Special ready \u2014 X + F / G');
    superCue = b.p1.ki;
    for (const [f, n] of [[b.p1, 1], [b.p2, 2]]) {
      const hp = (clamp(f.hp / f.maxHp, 0, 1) * 100).toFixed(1) + '%';
      if (H[`h${n}hp`].style.width !== hp) {
        H[`h${n}hp`].style.width = hp;
        H[`h${n}hpd`].style.width = hp;
      }
      H[`h${n}form`].textContent = f.model.form.name + (f.spark > 0 ? ' · OVERLOAD ' + Math.ceil(f.spark) : '');
      const ki = H[`h${n}ki`];
      ki.classList.toggle('spark', f.spark > 0);
      for (let i = 0; i < 5; i++) {
        const span = ki.children[i], v = clamp((f.ki - i * 100) / 100, 0, 1);
        span.firstChild.style.width = v * 100 + '%';
        span.classList.toggle('full', v >= 1);
      }
      const orbs = H[`h${n}orbs`];
      for (let i = 0; i < ZB.SKILL_MAX; i++) orbs.children[i].classList.toggle('on', i < f.skill);
      H[`h${n}port`].classList.toggle('spark', f.spark > 0);
    }
    H.htimer.textContent = '∞';
    const p = b.p1, showList = !!inp.mod && !b.over;
    H.superList.classList.toggle('hidden', !showList);
    if (showList) {
      const s = p.def.supers, u = p.def.ultimate;
      const row = (k, name, ok, note) => `<div class="${ok ? '' : 'no'}"><b>${k}</b>${esc(name)} <small>${note}</small></div>`;
      const html = row('F', s[0].name, p.ki >= s[0].cost, s[0].cost / 100 + ' cells') + row('G', s[1].name, p.ki >= s[1].cost, s[1].cost / 100 + ' cells') + row('R', u.name, p.spark > 0, 'Overload only') + row('Q', 'Shockwave escape', p.skill >= 2, '2 cores');
      if (H.superList.innerHTML !== html) H.superList.innerHTML = html;
    }
  }

  // ---------------- mission HUD
  const M = {};
  ['brackets', 'reticle', 'charge', 'hitmark', 'dmgdir', 'mName', 'mWave', 'mKills', 'mCred', 'boss', 'bossHp', 'gArmor', 'gArmorN', 'gEnergy', 'gEnergyN', 'gMis', 'gOd', 'gOdN', 'radar', 'lockHint'].forEach((id) => (M[id] = document.getElementById(id)));
  const radar = M.radar.getContext('2d');
  const brPool = [];
  function mhudUpdate(ms) {
    const P = ms.p;
    M.mName.textContent = ms.m.name.toUpperCase();
    M.mWave.textContent = ms.wave >= 0 ? `WAVE ${Math.min(ms.wave + 1, ms.m.waves.length)}/${ms.m.waves.length}` : 'STANDBY';
    M.mKills.textContent = `KILLS ${ms.kills}`;
    M.mCred.textContent = `${ms.credits} CR`;
    const hp = clamp(P.hp / P.maxHp, 0, 1);
    M.gArmor.style.width = hp * 100 + '%';
    M.gArmor.parentElement.parentElement.classList.toggle('low', hp < 0.3);
    M.gArmorN.textContent = Math.round(hp * 100) + '%';
    M.gEnergy.style.width = P.energy + '%';
    M.gEnergyN.textContent = Math.round(P.energy);
    M.gMis.textContent = P.missiles + ' / ' + P.maxMissiles;
    M.gOd.style.width = (P.odT > 0 ? (P.odT / 10) * 100 : P.od) + '%';
    M.gOd.parentElement.parentElement.classList.toggle('ready', P.od >= 100 || P.odT > 0);
    M.gOdN.textContent = P.odT > 0 ? 'ACTIVE' : P.od >= 100 ? 'PRESS Z' : Math.round(P.od) + '%';
    M.charge.style.setProperty('--c', (P.charge * 360).toFixed(0) + 'deg');
    M.charge.style.opacity = P.charge > 0 ? 1 : 0;
    M.reticle.classList.toggle('on', !!ms.aimTarget);
    M.hitmark.style.opacity = ms.hitMarker > 0 ? 1 : 0;
    // target brackets
    const live = ms.intro > 0 ? [] : ms.enemies.filter((e) => e.alive);
    while (brPool.length < live.length) {
      const d = document.createElement('div');
      d.className = 'br';
      d.innerHTML = '<i></i><span></span>';
      M.brackets.appendChild(d);
      brPool.push(d);
    }
    brPool.forEach((d, i) => {
      const e = live[i];
      if (!e) return (d.style.display = 'none');
      const s = ms.screenOf(e.c);
      if (s.behind || s.x < 0 || s.x > 1 || s.y < 0 || s.y > 1) return (d.style.display = 'none');
      const dist = e.c.distanceTo(ms.cam.position);
      const size = clamp((e.radius * 900) / Math.max(1, dist), 22, 160);
      d.style.display = 'block';
      d.style.transform = `translate(${(s.x * innerWidth - size / 2).toFixed(0)}px, ${(s.y * innerHeight - size / 2).toFixed(0)}px)`;
      d.style.width = d.style.height = size.toFixed(0) + 'px';
      d.className = 'br' + (P.locks.includes(e) ? ' lock' : '') + (e === ms.aimTarget ? ' aim' : '') + (e.type === 'gunship' ? ' bossb' : '');
      d.lastChild.textContent = `${Math.round(dist)}m`;
      d.firstChild.style.width = clamp(e.hp / e.maxHp, 0, 1) * 100 + '%';
    });
    // boss bar
    const boss = ms.enemies.find((e) => e.type === 'gunship' && e.alive);
    M.boss.classList.toggle('hidden', !boss);
    if (boss) M.bossHp.style.width = (boss.hp / boss.maxHp) * 100 + '%';
    // incoming damage direction
    if (ms.dmgDir) {
      M.dmgdir.style.opacity = ms.dmgDir.t;
      M.dmgdir.style.transform = `translate(-50%,-50%) rotate(${(-ms.dmgDir.yaw).toFixed(3)}rad)`;
    } else M.dmgdir.style.opacity = 0;
    // radar: player-relative, forward is up
    const R = 80, sc = R / 150;
    radar.clearRect(0, 0, 160, 160);
    radar.strokeStyle = 'rgba(120,220,255,0.35)';
    radar.lineWidth = 1;
    for (const r of [R - 2, R * 0.5]) {
      radar.beginPath();
      radar.arc(R, R, r, 0, Math.PI * 2);
      radar.stroke();
    }
    radar.beginPath();
    radar.moveTo(R, R);
    radar.lineTo(R - 40, R - 70);
    radar.moveTo(R, R);
    radar.lineTo(R + 40, R - 70);
    radar.stroke();
    const cy = Math.cos(ms.yaw), sy = Math.sin(ms.yaw);
    for (const e of live) {
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z;
      // rotate so the aim direction (sin yaw, cos yaw) points up the screen
      const fx = dx * sy + dz * cy, rx = dx * cy - dz * sy;
      let x = -rx * sc, y = -fx * sc;
      const l = Math.hypot(x, y);
      if (l > R - 6) { x *= (R - 6) / l; y *= (R - 6) / l; }
      radar.fillStyle = e.type === 'gunship' ? '#ff4050' : e.d.kind === 'ground' ? '#ffb020' : '#ff6070';
      const s = e.type === 'gunship' ? 6 : 3;
      radar.fillRect(R + x - s / 2, R + y - s / 2, s, s);
    }
    radar.fillStyle = '#9fefff';
    radar.beginPath();
    radar.moveTo(R, R - 6);
    radar.lineTo(R - 4, R + 4);
    radar.lineTo(R + 4, R + 4);
    radar.fill();
    const noLock = ZB.lockFailed && ms.time < 6;
    M.lockHint.textContent = ZB.lockFailed ? 'Steer: move the mouse away from the centre' : 'Click to take control';
    M.lockHint.classList.toggle('hidden', (ZB.lockFailed ? !noLock : !!document.pointerLockElement) || pauseOpen || ms.over || matchMedia('(pointer: coarse)').matches);
  }

  // ---------------- lifecycle
  let launchReq = 0;
  function whenReady(ids, fn) {
    if (ids.every((id) => ZB.models.ready(id))) return true;
    const req = ++launchReq;
    hideScreens();
    ZB.models.ensure(ids).then(() => req === launchReq && fn());
    return false;
  }
  function launch(opts) {
    if (!whenReady([opts.p1.id, opts.p2.id], () => launch(opts))) return;
    launchReq++;
    endGame();
    hideScreens();
    showcase.show([]);
    lastLaunch = { kind: 'duel', opts };
    opts.onEvent = (e, cb) => cb();
    opts.onEnd = (res) => onBattleEnd(opts, res);
    battle = new ZB.Battle(renderer, opts, hooks);
    hudInit(battle);
    $('#hud').classList.remove('hidden');
    $('#touch').classList.remove('hidden');
    $('#pauseBtn').classList.remove('hidden');
    ZB.clearInput();
    ZB.audio.music(0);
  }
  function launchMission(m) {
    const suit = save.suit;
    if (!whenReady([suit], () => launchMission(m))) return;
    launchReq++;
    endGame();
    hideScreens();
    showcase.show([]);
    const opts = { suit, mission: m, up: Object.assign({}, save.up), costume: save.costume[suit], onEnd: (res) => onMissionEnd(m, res) };
    lastLaunch = { kind: 'mission', m };
    mission = new ZB.Mission(renderer, opts, hooks);
    ZB.lookMode = true;
    $('#mhud').classList.remove('hidden');
    $('#pauseBtn').classList.remove('hidden');
    brPool.forEach((d) => (d.style.display = 'none'));
    ZB.clearInput();
    ZB.audio.music(m.boss ? 1 : 0);
    requestLock();
  }
  function requestLock() {
    if (!mission || matchMedia('(pointer: coarse)').matches) return;
    try {
      if (!canvas.requestPointerLock) return (ZB.lockFailed = true);
      const r = canvas.requestPointerLock();
      if (r && r.catch) r.catch((e) => { if (e && e.name !== 'NotAllowedError') ZB.lockFailed = true; });
    } catch (e) {
      ZB.lockFailed = true;
    }
  }
  canvas.addEventListener('mousedown', () => {
    if (mission && !pauseOpen && !document.pointerLockElement) requestLock();
  });
  let hadLock = false, lockChangeAt = 0;
  document.addEventListener('pointerlockchange', () => {
    const locked = !!document.pointerLockElement;
    lockChangeAt = performance.now();
    // Esc releases the mouse: treat that as pause
    if (hadLock && !locked && mission && !mission.over && !pauseOpen) openPause();
    hadLock = locked;
  });
  function endGame() {
    if (battle) battle.dispose();
    if (mission) mission.dispose();
    battle = mission = null;
    ZB.lookMode = false;
    if (document.pointerLockElement) document.exitPointerLock();
    $('#hud').classList.add('hidden');
    $('#mhud').classList.add('hidden');
    $('#touch').classList.add('hidden');
    $('#pauseBtn').classList.add('hidden');
    $('#letterbox').classList.remove('on');
    closePause();
    $('#results').classList.add('hidden');
    H.banner.className = '';
    ZB.audio.chargeLoop(false);
  }
  function quitToMenu(to) {
    endGame();
    go(to || 'menu');
  }
  function onMissionEnd(m, res) {
    if (document.pointerLockElement) document.exitPointerLock();
    const unlocks = [];
    save.credits += res.credits;
    const first = res.win && !save.cleared[m.id];
    if (res.win) {
      save.cleared[m.id] = true;
      if (first) {
        for (const id of m.unlock || []) {
          if (!save.suits.includes(id)) {
            save.suits.push(id);
            unlocks.push(`New suit: ${ZB.byId(id).name}`);
          }
        }
        const i = ZB.MISSIONS.indexOf(m);
        if (ZB.MISSIONS[i + 1]) unlocks.push(`Mission unlocked: ${ZB.MISSIONS[i + 1].name}`);
      }
      const best = save.best[m.id];
      if (!best || res.time < best) save.best[m.id] = Math.round(res.time);
    }
    persist();
    const list = [[`Hostiles destroyed: ${res.kills}`, true], [`Armour left: ${Math.round(res.hpRatio * 100)}%`, res.win], [`Time: ${Math.round(res.time)}s`, true], [`Credits earned: ${res.credits}`, true]];
    const i = ZB.MISSIONS.indexOf(m), next = res.win && ZB.MISSIONS[i + 1];
    showResults(res.win ? 'MISSION COMPLETE' : 'SUIT CRITICAL', res.win, list, unlocks, next ? () => { endGame(); selMission = i + 1; go('missions'); } : null, 'missions');
  }
  function onBattleEnd(opts, res) {
    $('#touch').classList.add('hidden');
    const unlocks = [];
    if (opts.mode === 'survival') {
      if (res.win) {
        const cr = 60 + surv.wave * 15;
        save.credits += cr;
        unlocks.push(`+${cr} credits`);
        surv.hp = Math.min(1, res.hpRatio + 0.25);
        surv.wave++;
      }
      const reached = surv.wave - 1;
      if (reached > (save.bestSurvival || 0)) {
        save.bestSurvival = reached;
        unlocks.push(`New best: ${reached} duels`);
      }
      persist();
      showResults(res.win ? `DUEL ${reached} WON` : 'RUN OVER', res.win, [[`Duels won: ${reached}`, true], [res.win ? `Armour for next duel: ${Math.round(surv.hp * 100)}%` : 'Run over', res.win]], unlocks,
        res.win ? () => { endGame(); nextWave(); } : null, 'menu', true);
      return;
    }
    if (res.win && opts.mode === 'versus') {
      const cr = Math.round(80 + 160 * (opts.diff || 0.5));
      save.credits += cr;
      save.wins[opts.p1.id] = (save.wins[opts.p1.id] || 0) + 1;
      unlocks.push(`+${cr} credits`);
    }
    persist();
    showResults(res.win ? 'VICTORY' : 'DEFEAT', res.win, [[`Time: ${Math.round(res.time)}s`, true], [`Armour left: ${Math.round(res.hpRatio * 100)}%`, res.win]], unlocks);
  }
  function showResults(title, win, list, unlocks, nextFn, back, noRetry) {
    const r = $('#results');
    r.classList.remove('hidden');
    $('#resTitle').textContent = title;
    $('#resTitle').className = win ? 'win' : 'lose';
    $('#resList').innerHTML = list.map(([t, ok]) => `<li class="${ok ? 'ok' : 'no'}">${esc(t)}</li>`).join('');
    $('#resUnlocks').innerHTML = unlocks.map((u) => `<div>${esc(u)}</div>`).join('');
    $('#resNext').classList.toggle('hidden', !nextFn);
    $('#resRetry').classList.toggle('hidden', !!noRetry);
    $('#resNext').onclick = () => { ZB.audio.play('ui'); nextFn(); };
    $('#resRetry').onclick = () => { ZB.audio.play('ui'); retry(); };
    $('#resQuit').onclick = () => { ZB.audio.play('uiBack'); quitToMenu(back || 'menu'); };
    ZB.audio.play(win ? 'spark' : 'ko');
  }
  function retry() {
    if (!lastLaunch) return;
    if (lastLaunch.kind === 'mission') launchMission(lastLaunch.m);
    else launch(lastLaunch.opts);
  }

  // ---------------- pause
  function openPause() {
    const g = game();
    if (!g || g.over) return;
    pauseOpen = true;
    g.paused = true;
    $('#pause').classList.remove('hidden');
    ZB.audio.chargeLoop(false);
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function closePause() {
    if (!pauseOpen) return;
    pauseOpen = false;
    $('#pause').classList.add('hidden');
    const g = game();
    if (g) g.paused = false;
    ZB.clearInput();
    if (mission) requestLock();
  }
  $('#pauseBtn').addEventListener('click', openPause);
  $('#pResume').addEventListener('click', closePause);
  $('#pRestart').addEventListener('click', retry);
  $('#pQuit').addEventListener('click', () => quitToMenu(lastLaunch && lastLaunch.kind === 'mission' ? 'missions' : 'menu'));

  // ---------------- main loop
  ZB.setupTouch(document.body);
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const inp = ZB.readInput();
    const g = game();
    if (g) {
      if (inp.pauseP && !document.pointerLockElement && now - lockChangeAt > 400) pauseOpen ? closePause() : openPause();
      g.update(dt, pauseOpen ? {} : inp);
      if (battle) hudUpdate(battle, pauseOpen ? {} : inp);
      if (mission) mhudUpdate(mission);
      tickShared(dt);
    } else {
      showcase.update(dt);
    }
  }
  requestAnimationFrame(frame);
  ZB.debug = { launch, launchMission, showcase, save: () => save, get battle() { return battle; }, get mission() { return mission; } };
})();
