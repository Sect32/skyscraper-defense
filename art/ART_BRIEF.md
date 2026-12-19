# Skyscraper Defense — Art Brief

Shared style guide for artwork made outside Blender (for example with ChatGPT). Everything here must match the existing Blender-rendered robots and defenses in `assets/bots3d/` and `assets/towers3d/`.

## The game in one paragraph
A portrait iPhone tower defense game. Robots took a 15-floor skyscraper from the roof and come down the stairs. The player defends one floor at a time from the stairs they came up, clearing waves to unlock the stairs to the next floor. The view is a side-on cutaway of the building: you see one floor as a long horizontal room, with floors stacked above and below.

## Look and feel
- Stylized 3D-render look: clean shapes, soft rounded forms, smooth shading, subtle ambient occlusion. Not pixel art, not photoreal.
- Lighting: one soft key light from the upper left, gentle fill, no harsh cast shadows on the ground.
- Colors: office interiors in muted blues, grays and warm beige; robots in saturated accents (orange, red, cyan) so they stand out from the background.
- Mood: playful but a little tense. A bright corporate tower under robot invasion.
- Side-on view. No perspective tilt, no top-down.

## Technical specs
- Format: PNG with a transparent background. If transparency fails, use a flat pure-magenta (#FF00FF) background so it can be removed.
- Sprites face right unless noted. One subject per image, centered, with a little padding.
- Scale reference (pixels in the game's current sprites):
  - Enemies: scuttler 134x80, brute and boss up to about 194x256.
  - Defenses: about 113x140 for a base, about 81x48 for a rotating head.
  - One floor is 170 world pixels tall and the game canvas is 540x1080 (rendered at 2x). Keep detail readable at phone size.
- Generate at 2x to 4x the sizes above and we will scale down.
- Backgrounds and room art: draw one floor-height strip, about 3:1 wide to tall, that tiles or crops horizontally. Keep the middle of the strip uncluttered because sprites walk there.
- UI icons: square, 256x256, bold simple shapes, readable at 48 px.

## Naming
Lowercase, underscores, no spaces: `type_name_variant.png`
- `enemy_scuttler_idle.png`, `enemy_brute_hit.png`
- `defense_laser_lv2.png`
- `bg_office_floor_a.png`, `bg_lobby_street.png`
- `ui_icon_freeze.png`, `fx_explosion_a.png`
- `concept_...` for reference art that is not going into the game

## Existing roster (match these)
- Enemies: scuttler, runner, drone (flying), brute, boss.
- Defenses (3 tiers each, they get bigger and cooler at each tier): guard (becomes SWAT trooper, then power armor), sprinkler, tesla coil, laser turret, rocket pod, railgun.
- Power-up orbs: overcharge, freeze, airstrike, jackpot (cash), repair.

## Asset wish list
1. Office floor backgrounds: 4 variants (open office, server room, lobby, executive suite).
2. Street and lobby art for the ground floor and whole-tower view (cars, people, helicopter).
3. UI: icons for credits, XP, lives, fast-forward, whole-tower view and the 5 power-ups.
4. Effects: explosion, electric arc, smoke puff, laser beam.
5. Title screen and app icon.

## Rules
- Original art only. Do not copy or imitate existing games, movies or characters, or use logos and brand names.
- Keep the style consistent. When in doubt, match the reference image attached to the chat.
- Put finished art in `art/incoming/` in the repo. Claude will wire it into the game.
