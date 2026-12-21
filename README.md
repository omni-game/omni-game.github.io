# omni-game
## Aegis Protocol (`/saga/`)

A 3D powered-armour action game with original suits, pilots and villains (Halcyon Dynamics vs the Obsidian Collective).
Open `saga/index.html` (live at `https://omni-game.github.io/saga/`).

- **Missions**: third-person flight combat over six locations. Mouse aim (pointer lock), WASD flight, afterburner,
  palm repulsors, lock-on missiles, a charged chest-core lance, an energy shield and Overdrive. Enemies are sentry drones,
  interceptors, flak turrets, siege walkers and the Obsidian Titan boss gunship. Clearing missions unlocks new suits.
- **Hangar**: spend mission credits on suit upgrades (armour, repulsors, missile racks, lance, reactor, thrusters) and paint jobs.
- **Versus / Survival / Training**: 1v1 armour duels against the CPU, with strike combos, heavy strikes, repulsor blasts,
  specials, ultimates and power modes.
- **Suit-ups**: every mission and duel starts with the armour assembling plate by plate, the faceplate locking shut,
  the visor lighting and the helmet HUD booting.
- Realistic rendering: PBR painted-metal plating with procedural panel lines, rivets and scratches, glowing reactor,
  visor and thrusters; armour scorches as it takes damage. HDR bloom + filmic tone mapping, sky-based lighting,
  destructible terrain (Settings → Graphics → Low turns the heavy effects off).
- Keyboard + mouse, gamepad and touch controls. No build step; three.js r149 is vendored in `saga/lib/`.

Code map: `data.js` (suits, missions, enemies, upgrades), `armor.js` (suit plating + suit-up), `shooter.js` (missions),
`battle.js` (duels), `ui.js` (menus, hangar, HUDs), `fighter.js` / `sculpt.js` (rigged body under the armour).

Animation clips in `mocap.js` are retargeted from Quaternius' CC0 "Universal Animation Library" (see `saga/models/CREDITS.txt`).
