'use strict';
// AEGIS PROTOCOL — game data: armour suits, stages, missions, enemies, upgrades and paint jobs.
// All characters, suits, companies and places here are original to this game.
globalThis.ZB = globalThis.ZB || {};

// Suits. `armor` describes the plating built onto the rig (fighter.js); the legacy fields (colors, forms, supers)
// drive the 1v1 versus engine. Super move types (battle.js): beam, rush, volley, bomb, disk, nova.
// Forms are power modes: Standard -> Overdrive -> Max Output (glow intensity, aura colour, damage multiplier).
const suit = (o) => Object.assign({ hair: 'none', body: 'normal', kiRegen: 6 }, o);
ZB.ROSTER = [
  suit({
    id: 'sentinel', name: 'Sentinel', title: 'Mk VII \u00b7 Rook Calder', bio: 'Halcyon Dynamics\u2019 flagship suit. Balanced flight, twin palm repulsors and a chest-mounted core lance. Rook Calder built the first one in a hangar fire and never stopped iterating.',
    armor: { paint: 0x3b4352, trim: 0xb8c4d6, glow: 0x29d4ff, crest: 'fin' },
    colors: { skin: 0x2a2e36, gi: 0x3b4352, gi2: 0xb8c4d6, belt: 0x1a1e26, boots: 0x2a2e36, eyes: 0x29d4ff },
    hp: 12000, spd: 1.04, pow: 1.0,
    forms: [{ name: 'Standard', hair: 0x29d4ff, aura: 0x7fe4ff, mult: 1.0 }, { name: 'Overdrive', hair: 0x7fe4ff, aura: 0x29d4ff, mult: 1.22, cost: 2, lightning: 0x9fefff }, { name: 'Max Output', hair: 0xffffff, aura: 0xbff4ff, aura2: 0x0a2a3a, mult: 1.45, cost: 3, spark: true, lightning: 0xffffff, particles: 'sparks' }],
    supers: [{ name: 'Core Lance', type: 'beam', dmg: 1950, cost: 200, color: 0x29d4ff }, { name: 'Micro-Missile Swarm', type: 'volley', dmg: 1500, cost: 150, color: 0xffb040 }],
    ultimate: { name: 'Full Spectrum Lance', type: 'beam', dmg: 4200, color: 0x9fefff, width: 2.4 },
  }),
  suit({
    id: 'bastion', name: 'Bastion', title: 'Heavy Siege Frame', body: 'bulky', bio: 'Built to stand in front of artillery and say no. Bastion trades speed for twin shoulder cannons and enough plating to shrug off a tank round.',
    armor: { paint: 0x4a5040, trim: 0x2a2c26, glow: 0xffb020, crest: 'cannons' },
    colors: { skin: 0x2a2c26, gi: 0x4a5040, gi2: 0x2a2c26, belt: 0x1a1c16, boots: 0x2a2c26, eyes: 0xffb020 },
    hp: 15000, spd: 0.88, pow: 1.12,
    forms: [{ name: 'Standard', hair: 0xffb020, aura: 0xffd27a, mult: 1.0 }, { name: 'Overdrive', hair: 0xffd27a, aura: 0xffb020, mult: 1.24, cost: 2 }, { name: 'Max Output', hair: 0xfff0c0, aura: 0xff8a20, aura2: 0x3a1a00, mult: 1.48, cost: 3, spark: true, particles: 'embers' }],
    supers: [{ name: 'Shoulder Barrage', type: 'volley', dmg: 1600, cost: 160, color: 0xffb020 }, { name: 'Seismic Slam', type: 'nova', dmg: 1700, cost: 170, color: 0xffd27a }],
    ultimate: { name: 'Siege Cannon', type: 'beam', dmg: 4500, color: 0xffb020, width: 2.8 },
  }),
  suit({
    id: 'wraith', name: 'Wraith', title: 'Stealth Interceptor', body: 'slim', bio: 'A matte-black infiltration suit with a phase-shift skin and monofilament wrist blades. Nobody at Halcyon will say who it was built for.',
    armor: { paint: 0x15161c, trim: 0x2c2a3a, glow: 0xa060ff, crest: 'horns' },
    colors: { skin: 0x101116, gi: 0x15161c, gi2: 0x2c2a3a, belt: 0x0a0a10, boots: 0x15161c, eyes: 0xa060ff },
    hp: 10500, spd: 1.16, pow: 0.97,
    forms: [{ name: 'Standard', hair: 0xa060ff, aura: 0xc8a0ff, mult: 1.0 }, { name: 'Overdrive', hair: 0xc8a0ff, aura: 0xa060ff, mult: 1.22, cost: 2, particles: 'void' }, { name: 'Max Output', hair: 0xffffff, aura: 0xd8c0ff, aura2: 0x14081e, mult: 1.44, cost: 3, spark: true, particles: 'void', lightning: 0xd0b8ff }],
    supers: [{ name: 'Phase Blades', type: 'rush', dmg: 1600, cost: 150, color: 0xc8a0ff }, { name: 'Shadow Saw', type: 'disk', dmg: 1550, cost: 160, color: 0xa060ff }],
    ultimate: { name: 'Blackout Pulse', type: 'nova', dmg: 4200, color: 0xa060ff, size: 1.5 },
  }),
  suit({
    id: 'valkyrie', name: 'Valkyrie', title: 'Air Superiority Suit', body: 'slim', bio: 'Winged, fast and loaded with micro-missiles. Valkyrie\u2019s pilot logged more combat hours than anyone alive and treats the sky like a racetrack.',
    armor: { paint: 0xe8ecf2, trim: 0x30a6b8, glow: 0x30ffd0, crest: 'wings' },
    colors: { skin: 0x2a3036, gi: 0xe8ecf2, gi2: 0x30a6b8, belt: 0x1a2a30, boots: 0x2a3036, eyes: 0x30ffd0 },
    hp: 11000, spd: 1.14, pow: 1.0,
    forms: [{ name: 'Standard', hair: 0x30ffd0, aura: 0xa0ffe8, mult: 1.0 }, { name: 'Overdrive', hair: 0xa0ffe8, aura: 0x30ffd0, mult: 1.22, cost: 2, particles: 'sparks' }, { name: 'Max Output', hair: 0xffffff, aura: 0xd0fff4, aura2: 0x0a3a2a, mult: 1.45, cost: 3, spark: true, particles: 'stars', halo: 0x30ffd0 }],
    supers: [{ name: 'Talon Swarm', type: 'volley', dmg: 1550, cost: 150, color: 0x30ffd0 }, { name: 'Afterburner Lance', type: 'beam', dmg: 1900, cost: 200, color: 0xa0ffe8 }],
    ultimate: { name: 'Skyfall', type: 'bomb', dmg: 4300, color: 0x30ffd0, size: 1.3 },
  }),
  suit({
    id: 'warden', name: 'Warden', title: 'Cryo Defence Frame', bio: 'A rescue suit retrofitted for war. Warden\u2019s cryo emitters freeze incoming fire and its shield generator has never once failed.',
    armor: { paint: 0x1d3a6e, trim: 0xe8f1ff, glow: 0x9fe8ff, crest: 'visor' },
    colors: { skin: 0x1a2236, gi: 0x1d3a6e, gi2: 0xe8f1ff, belt: 0x0d1a33, boots: 0x1a2236, eyes: 0x9fe8ff },
    hp: 13000, spd: 1.0, pow: 1.02,
    forms: [{ name: 'Standard', hair: 0x9fe8ff, aura: 0xd8f6ff, mult: 1.0 }, { name: 'Overdrive', hair: 0xd8f6ff, aura: 0x9fe8ff, mult: 1.22, cost: 2 }, { name: 'Max Output', hair: 0xffffff, aura: 0xe8f8ff, aura2: 0x0a1a3a, mult: 1.46, cost: 3, spark: true, particles: 'stars' }],
    supers: [{ name: 'Cryo Beam', type: 'beam', dmg: 1900, cost: 200, color: 0x9fe8ff }, { name: 'Frost Nova', type: 'nova', dmg: 1650, cost: 170, color: 0xd8f6ff }],
    ultimate: { name: 'Absolute Zero', type: 'nova', dmg: 4400, color: 0x9fe8ff, size: 1.6 },
  }),
  suit({
    id: 'obsidian', name: 'Obsidian Prime', title: 'Collective Warlord Suit', body: 'bulky', bio: 'The Obsidian Collective\u2019s command frame: black chrome, red-hot vents and a reactor stolen from Halcyon\u2019s own labs.',
    armor: { paint: 0x1a1a1f, trim: 0x3a1015, glow: 0xff2a3a, crest: 'horns' },
    colors: { skin: 0x101014, gi: 0x1a1a1f, gi2: 0x3a1015, belt: 0x0a0a0d, boots: 0x101014, eyes: 0xff2a3a },
    hp: 14500, spd: 1.02, pow: 1.1,
    forms: [{ name: 'Standard', hair: 0xff2a3a, aura: 0xff7080, mult: 1.0 }, { name: 'Overdrive', hair: 0xff7080, aura: 0xff2a3a, mult: 1.25, cost: 2, particles: 'embers' }, { name: 'Max Output', hair: 0xffd0d0, aura: 0xff4050, aura2: 0x2a0005, mult: 1.5, cost: 3, spark: true, particles: 'embers', lightning: 0xff6070 }],
    supers: [{ name: 'Hellfire Volley', type: 'volley', dmg: 1600, cost: 150, color: 0xff2a3a }, { name: 'Obsidian Lance', type: 'beam', dmg: 2000, cost: 210, color: 0xff4050 }],
    ultimate: { name: 'Collapse Protocol', type: 'bomb', dmg: 4600, color: 0xff2a3a, size: 1.5 },
  }),
];
ZB.byId = (id) => ZB.ROSTER.find((r) => r.id === id);

ZB.STAGES = [
  { id: 'wasteland', name: 'Crimson Wasteland', sky: [0xf6b26b, 0xe2614a], ground: 0xb98a5e, ground2: 0x93603f, fog: 0xe3a780, props: 'mesa', sun: 0xfff0d0 },
  { id: 'city', name: 'Ruined Metropolis', sky: [0x9bb4cc, 0x55657a], ground: 0x5b5f66, ground2: 0x43464c, fog: 0x8495a8, props: 'city', sun: 0xffffff },
  { id: 'glacier', name: 'Frozen Expanse', sky: [0xbfe6ff, 0x4f8fd1], ground: 0xe6f2fb, ground2: 0xb9d6ee, fog: 0xc8e2f6, props: 'ice', sun: 0xffffff },
  { id: 'realm', name: 'Celestial Realm', sky: [0x3a1d6e, 0x0d0624], ground: 0x2a1650, ground2: 0x1a0d36, fog: 0x2a1650, props: 'crystal', sun: 0xd8c8ff },
  { id: 'arena', name: 'Arena of the Throne', sky: [0x1a2a5a, 0x05081a], ground: 0x8a8fa3, ground2: 0x6b7085, fog: 0x1a2a5a, props: 'arena', sun: 0xe8f1ff },
  { id: 'volcano', name: 'Magma Rift', sky: [0x8a2a14, 0x1a0606], ground: 0x2e2626, ground2: 0x1a1414, fog: 0x4a1a10, props: 'lava', sun: 0xffb070, price: 1500, ambient: 'embers' },
  { id: 'highlands', name: 'Verdant Highlands', sky: [0xbfe3ff, 0x3f86d8], ground: 0x4f8f26, ground2: 0x356b1c, fog: 0xa9cbe8, props: 'grass', sun: 0xfff6e0, price: 1500, ambient: 'leaves' },
];
// stage names in this game's world
Object.assign(ZB.STAGES.find((s) => s.id === 'city'), { name: 'Harbor City' });
Object.assign(ZB.STAGES.find((s) => s.id === 'wasteland'), { name: 'Red Mesa Test Range' });
Object.assign(ZB.STAGES.find((s) => s.id === 'glacier'), { name: 'Arctic Relay Station' });
Object.assign(ZB.STAGES.find((s) => s.id === 'realm'), { name: 'Orbital Breach' });
Object.assign(ZB.STAGES.find((s) => s.id === 'arena'), { name: 'Halcyon Proving Grounds' });
Object.assign(ZB.STAGES.find((s) => s.id === 'volcano'), { name: 'Magma Foundry', price: 0 });
Object.assign(ZB.STAGES.find((s) => s.id === 'highlands'), { name: 'Highland Test Field', price: 0 });
ZB.stageById = (id) => ZB.STAGES.find((s) => s.id === id) || ZB.STAGES[0];

// Paint jobs (Hangar). paint/trim replace the suit's colours; glow stays the suit's own unless given.
ZB.COSTUMES = [
  { id: 'default', name: 'Factory', price: 0 },
  { id: 'crimson', name: 'Crimson Hot Rod', price: 600, paint: 0x8a1c22, trim: 0x2a2a30 },
  { id: 'arctic', name: 'Arctic Camo', price: 600, paint: 0xd8e0e8, trim: 0x6a7a8a },
  { id: 'stealth', name: 'Stealth Matte', price: 600, paint: 0x18191e, trim: 0x2a2c34 },
  { id: 'chrome', name: 'Mirror Chrome', price: 900, paint: 0xc8ccd4, trim: 0x8a909a },
  { id: 'jungle', name: 'Jungle Ops', price: 600, paint: 0x3e4a2a, trim: 0x6a5a3a },
  { id: 'royal', name: 'Royal Indigo', price: 900, paint: 0x2a1e6e, trim: 0xd8b45a },
];
ZB.costumeColors = (def) => def.colors;
ZB.paintFor = (def, costumeId) => {
  const c = ZB.COSTUMES.find((x) => x.id === costumeId);
  const a = def.armor || { paint: 0x888888, trim: 0x444444, glow: 0x29d4ff };
  return c && c.id !== 'default' ? Object.assign({}, a, { paint: c.paint, trim: c.trim }) : a;
};

// The old anime story is gone; missions replace it.
ZB.CAMPAIGN = [];
ZB.allEpisodes = () => [];
ZB.episodeById = () => null;
ZB.speakerName = (id) => (ZB.byId(id) || {}).name || id;

// ---- Enemies (shooter missions)
// hp, speed, fire: seconds between shots, dmg per shot, credits on kill, kind: flier/ground/boss
ZB.ENEMIES = {
  drone: { name: 'Sentry Drone', hp: 60, speed: 14, fire: 2.6, dmg: 55, credits: 20, kind: 'flier', size: 1 },
  interceptor: { name: 'Interceptor', hp: 110, speed: 30, fire: 1.8, dmg: 70, credits: 35, kind: 'flier', size: 1.3 },
  turret: { name: 'Flak Turret', hp: 260, speed: 0, fire: 2.2, dmg: 40, credits: 50, kind: 'ground', size: 2 },
  walker: { name: 'Siege Walker', hp: 700, speed: 4, fire: 3.4, dmg: 200, credits: 120, kind: 'ground', size: 3.2 },
  gunship: { name: 'Obsidian Titan', hp: 11000, speed: 6, fire: 1.1, dmg: 80, credits: 1500, kind: 'boss', size: 9 },
};

// ---- Missions. waves: [{ type, count, delay }]; objective text; unlock: suit ids / next mission.
ZB.MISSIONS = [
  { id: 'm1', name: 'First Flight', stage: 'highlands', brief: 'Systems check over the Highland Test Field. Shoot down the training drones.', waves: [[{ type: 'drone', count: 4 }], [{ type: 'drone', count: 6 }]], credits: 300, tips: 'Click to lock the mouse. Move with WASD, aim with the mouse, fire repulsors with left click.' },
  { id: 'm2', name: 'Harbor City Siege', stage: 'city', brief: 'The Obsidian Collective is hitting Harbor City. Clear the skies before the evacuation ends.', waves: [[{ type: 'drone', count: 8 }], [{ type: 'drone', count: 6 }, { type: 'interceptor', count: 3 }], [{ type: 'interceptor', count: 6 }]], credits: 600, unlock: ['bastion'], tips: 'Hold right click to lock missiles onto several targets, release to fire.' },
  { id: 'm3', name: 'Arctic Relay', stage: 'glacier', brief: 'Collective flak turrets have taken the relay. Destroy the emplacements.', waves: [[{ type: 'turret', count: 4 }, { type: 'drone', count: 4 }], [{ type: 'turret', count: 3 }, { type: 'interceptor', count: 4 }]], credits: 800, unlock: ['valkyrie'], tips: 'Hold E to charge the core lance. It pierces everything in a line.' },
  { id: 'm4', name: 'Red Mesa Breakout', stage: 'wasteland', brief: 'Siege walkers are marching on the test range. Bring them down.', waves: [[{ type: 'walker', count: 2 }, { type: 'drone', count: 6 }], [{ type: 'walker', count: 3 }, { type: 'interceptor', count: 4 }]], credits: 1000, unlock: ['wraith'], tips: 'Hold Q to raise your shield when walkers fire their cannons.' },
  { id: 'm5', name: 'Foundry Fire', stage: 'volcano', brief: 'Find the Collective\u2019s factory in the Magma Foundry and burn it out.', waves: [[{ type: 'drone', count: 10 }, { type: 'turret', count: 3 }], [{ type: 'interceptor', count: 6 }, { type: 'walker', count: 2 }], [{ type: 'interceptor', count: 8 }, { type: 'turret', count: 3 }]], credits: 1300, unlock: ['warden'], tips: 'Kills fill your overdrive meter. Press Z for double damage while it lasts.' },
  { id: 'm6', name: 'Obsidian Titan', stage: 'realm', brief: 'The Collective\u2019s flagship has breached orbit. Take it down.', waves: [[{ type: 'gunship', count: 1 }, { type: 'drone', count: 4 }]], credits: 3000, unlock: ['obsidian'], boss: true, tips: 'Shoot the Titan\u2019s glowing reactor vents. It calls in drones when damaged.' },
];

// ---- Suit upgrades (Hangar): each level multiplies the stat. cost grows per level.
ZB.UPGRADES = [
  { id: 'armor', name: 'Armour plating', desc: '+15% armour per level', per: 0.15, cost: 400 },
  { id: 'repulsor', name: 'Repulsor output', desc: '+15% blaster damage per level', per: 0.15, cost: 400 },
  { id: 'missiles', name: 'Missile racks', desc: '+1 missile lock per level', per: 1, cost: 500 },
  { id: 'lance', name: 'Core lance', desc: '+20% beam damage per level', per: 0.2, cost: 500 },
  { id: 'reactor', name: 'Reactor', desc: '+15% energy regen per level', per: 0.15, cost: 450 },
  { id: 'thrusters', name: 'Thrusters', desc: '+8% flight speed per level', per: 0.08, cost: 450 },
];
ZB.UPGRADE_MAX = 5;
