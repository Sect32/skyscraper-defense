# Tools

## Balance simulator
`node tools/sim.js [skill] [grab]` makes a bot play the whole game with no graphics. It prints lives and credits every few floors.
- `skill` ranges from 0 to 1 and sets how often the bot upgrades.
- Add `grab` to have it collect power-ups too.

## Blender art pipeline
The art scripts need Blender (4.x or newer) or the `bpy` Python package. They also need the free Quaternius packs, which are not in the repo because of their size.

Download these from quaternius.com and unzip them into one folder, by default `~/quaternius`:

```
~/quaternius/
  mech/Animated Mech Pack - March 2021/...      (Animated Mech Pack)
  scifi/glTF/... and scifi/Textures/...         (Sci-Fi Essentials Kit)
  Cyberpunk Game Kit - Quaternius/...           (Cyberpunk Game Kit)
```

You can use a different folder by setting `QUATERNIUS_DIR=/path/to/folder`.

Commands:
- `python tools/blender_quaternius.py sprites` re-renders the robots into `assets/bots3d/`.
- `python tools/blender_defenses.py` re-renders all 18 defense looks into `assets/towers3d/`.
- `python tools/blender_defenses.py laser,rocket` re-renders only those types.

These commands assume `bpy` is installed (`pip install bpy` with a matching Python). With the Blender app instead, run `blender -b -P tools/blender_defenses.py`.

Rendering uses Cycles on the CPU with the AgX look, a fixed orthographic camera and transparent backgrounds. Sprites are saved at 2x their in-game size.
