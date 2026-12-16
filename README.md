# Skyscraper Defense

A tower defense game where the tower is a skyscraper. Robots storm in through the windows; you defend each floor, clear 3 waves to open the stairs, and climb all the way to the roof.

**Play:** https://sect32.github.io/skyscraper-defense/

Built for iPhone in portrait. In Safari, tap Share → **Add to Home Screen** to play it full-screen like an app.

## How it plays
- Each floor has 3 waves. Clearing a wave opens the next part of the floor; clearing the third opens the stairs.
- Floors you've already conquered stay active: your old defenses keep fighting while smaller attacks hit the floors below.
- Defeating robots earns credits and XP. Leveling up makes every defense stronger and unlocks new ones (Tesla Coil at level 2, Laser Turret at level 4).
- Tap a defense you placed to upgrade it (3 tiers) or sell it.
- ⏩ speeds the game up to 2x or 3x. 🔭 shows the whole tower at once.

## Files
- `index.html` – the page
- `js/logic.js` – game rules (waves, towers, robots, leveling)
- `js/audio.js` – sound effects and music
- `js/art.js` – all artwork, drawn in code
- `js/scenes.js` – the screens, camera, touch controls and street life
- `assets/` – Kenney robots, particle effects, sound effects and jingles

## Open-source add-ons
- [Phaser 3](https://phaser.io) (MIT) – game engine
- [jsfxr](https://github.com/chr15m/jsfxr) (public domain) – retro sound effects for menus and coins
- [Kenney](https://kenney.nl) (CC0) – Robot Pack, Particle Pack, Sci-fi Sounds and Music Jingles
