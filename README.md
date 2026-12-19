# Skyscraper Defense

A tower defense game where the tower is a skyscraper. Robots took the building from the roof and are coming down the stairs; you defend each floor from the stairs you came up, clear 3 waves to push toward the stairs up, and climb all the way to the roof.

**Play:** https://sect32.github.io/skyscraper-defense/

Built for iPhone in portrait. In Safari, tap Share → **Add to Home Screen** to play it full-screen like an app.

## How it plays
- Each floor has 3 waves. Clearing a wave opens the next part of the floor; clearing the third opens the stairs.
- Floors you've already conquered stay active: your old defenses keep fighting while smaller attacks hit the floors below.
- Defeating robots earns credits and XP. Leveling up makes every defense stronger and unlocks new ones: Tesla Coil (level 2), Laser Turret (4), Rocket Pod (6), Railgun (9).
- Tap a defense you placed to upgrade it. Every defense changes look at each of its 3 tiers (e.g. Guard → SWAT Trooper → Power Armor).
- Robots sometimes drop power-ups: tap them for Overcharge, Deep Freeze, Airstrike, Jackpot or Repair.
- ⏩ speeds the game up to 2x or 3x. 🔭 shows the whole tower at once.

## Files
- `index.html` – the page
- `js/logic.js` – game rules (waves, towers, robots, leveling)
- `js/audio.js` – sound effects and music
- `js/art.js` – all artwork, drawn in code
- `js/scenes.js` – the screens, camera, touch controls and street life
- `assets/rooms/` – painted room backgrounds (lobby, office, server room) made with ChatGPT image generation; full-size originals are in `art/source/`
- `assets/` – Kenney particle effects, sound effects and jingles; `assets/bots3d/` robot sprites and `assets/towers3d/` defense sprites rendered in Blender
- `tools/blender_quaternius.py` – Blender script that renders the robot sprites
- `tools/blender_defenses.py` – Blender script that builds and renders all 18 defense looks (writes `assets/towers3d/towers3d.json` with layout data)
- Add `?classic` to the address to see the original hand-drawn art

## Open-source add-ons
- [Phaser 3](https://phaser.io) (MIT) – game engine
- [jsfxr](https://github.com/chr15m/jsfxr) (public domain) – retro sound effects for menus and coins
- [Kenney](https://kenney.nl) (CC0) – Particle Pack, Sci-fi Sounds and Music Jingles
- [Quaternius](https://quaternius.com) (CC0) – Animated Mech Pack, Sci-Fi Essentials Kit and Cyberpunk Game Kit, rendered to sprites with [Blender](https://www.blender.org)
