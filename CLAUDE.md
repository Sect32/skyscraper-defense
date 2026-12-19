# Skyscraper Defense — notes for Claude Code

Portrait iPhone tower-defense web game. Live at https://sect32.github.io/skyscraper-defense (GitHub Pages deploys from `main`, repo root, about 1 minute after a push).

## How the game works
- You defend a 15-floor skyscraper one floor at a time, starting at the ground floor. Floors are switchbacks: odd floors have their base on the right. Robots come down the stairs at the far end and walk toward your base.
- Clearing a floor's waves earns XP and levels. Levels unlock more of the floor (locked sections are see-through with caution tape) and finally the stairs up.
- Lower floors stay active after you climb: smaller waves keep attacking them, and there are no refunds.
- 6 defenses, 3 tiers each: guard, sprinkler, tesla, laser, rocket (unlocks at level 6, splash damage), railgun (unlocks at level 9, pierces). There are 5 robot types: scuttler, runner, drone (air), brute, boss.
- Power-up orbs drop from robots (overcharge, freeze, airstrike, cash, repair). There is also a fast-forward button, a 🔭 whole-tower view, and street life (cars, heli, people) that shows only in the whole-tower view.

## Files
- `index.html` loads Phaser 3.90 and jsfxr 1.4.1 from jsDelivr, then the 4 scripts below in order. There is no build step and no bundler.
- `js/logic.js` holds all the rules (no rendering). The constants at the top set floor height, world size and the tower/enemy stats. It runs in Node too (`module.exports` on one line at the bottom).
- `js/audio.js` has the jsfxr sound effects, Kenney mp3s, music and ducking. It includes the iOS/Firefox audio unlock on the first touch. Keep the `navigator.audioSession` line and the unlock code.
- `js/art.js` draws the canvas world (sky, building, stairs, roof, street), lock overlays, fallback textures, cars and power-up orbs.
- `js/scenes.js` has GameScene (world camera, between the HUD and the card panel) and UIScene (HUD and cards).
  - The UI scene must be started with `scene.launch('UI')`.
  - The canvas is 1080x2160: a logical 540x1080 layout times RES=2.
- `assets/bots3d/`: 5 robot types x 8 walk frames, rendered in Blender from Quaternius models.
- `assets/towers3d/`: 18 defense looks plus `towers3d.json`, which gives anchors and head pivots. Laser, rocket and railgun have a separate head that rotates to aim. The guard has a firing frame.
- `assets/rooms/`: 3 painted floor backgrounds (lobby, office, server) from ChatGPT images, one per floor via `ROOM_FOR_FLOOR` in `js/art.js`; even floors are mirrored. Art style rules are in `art/ART_BRIEF.md`; new art goes in `art/incoming/`. `?classic` uses the old drawn rooms.
- `assets/fx`, `assets/sfx`, `assets/music` hold Kenney CC0 assets.
- `tools/` contains the Blender render scripts and the balance simulator (see `tools/README.md`).
- `?classic` in the URL switches back to the old hand-drawn art.

## Testing
- Run locally with `python3 -m http.server 8000` in the repo, then open http://localhost:8000. Use the browser's iPhone device mode (portrait).
- Check the browser console for errors after every change.
- After any balance change, run `node tools/sim.js 1`, `node tools/sim.js 0.5` and `node tools/sim.js 0.2`.
  - A good player (1) should win with lives to spare.
  - 0.5 should get far.
  - 0.2 should lose somewhere in the middle floors.
- The save key is `skyscraper-defense-v3`. Bump it if the save format changes.

## Rules for changes
- Keep it a static site: plain JS files and CDN libraries, nothing that needs a build.
- It must work on iPhone Safari and iPhone Firefox in portrait. Touch targets need to be big. Keep the defense cards always visible.
- Keep logic in `logic.js` and drawing in `art.js`/`scenes.js`.
- After a change works, commit with a short plain-English message saying what changed for the player, and push to `main`. Then confirm the Pages deploy succeeded.
- Update README.md credits when adding new art or sound packs. Only use CC0 or similarly free assets.

## Ideas backlog
- Leela and Stan from the Quaternius mech pack as new enemy types.
- Pinch-to-zoom (option C) or a landscape layout.
- More floors or an endless mode after floor 15.
