# Sandstone Sector A

An original WebGL2 FPS set in a Moroccan courtyard. Angle Clear times a run through six positions. Arena Skirmish puts you on a five-player team with four AI teammates against five bots, first to three rounds. Smoke Training scores coverage across three targets.

![Long Entry in Angle Clear](qa/01_long_vanguard.png)

## Run

Use Node 22.12+ and a desktop browser with hardware-accelerated WebGL2. The repository includes the baked models and textures.

```sh
npm ci
npm run dev
```

Open the Vite URL and click **Start session** to enable pointer lock and sound. For a production build, run `npm run build` and serve `dist/` from the site root. Run `npm run preview` to check it locally.

## Controls

| Input | Game action |
| --- | --- |
| WASD, mouse, Space | Move, look, jump |
| Shift, Ctrl or C | Walk quietly, crouch |
| 1–4, 5 | Select equipment, select smoke |
| Left click, right click | Fire or throw, cycle Longshot zoom |
| R, F | Reload, inspect |
| T, V | Cycle smoke targets, toggle trajectory preview |
| N, Esc | Restart, pause and open the menu |

The settings panel saves mouse sensitivity, DPI, yaw, crosshair and arc preferences in browser storage.

## Visual checks

After building, run `npx playwright install chromium` and `npm run qa` on a GPU-enabled desktop. Set `CHROME` to an installed Chromium executable to use it instead. The script writes seven 1920×1080 PNGs to `qa/`, including the Long Entry reference and inspection close-up. It reports frame times with GPU readback and fails on a sub-60 FPS average, WebGL errors or failed asset responses. Use `QA_DIR` to write elsewhere or `npm run qa -- 1 7` to select views.

## Regenerate assets

Run from the project root with Python 3, curl, Blender 4.3.2 and a Cycles OptiX GPU. The download script checks shared CC0 textures and the Goegap HDRI from [Poly Haven](https://polyhaven.com/license).

```sh
python3 blender/download.py
blender -b --python-exit-code 1 -P blender/arena.py
blender -b --python-exit-code 1 -P blender/players.py
```

The arena generator writes the collision manifest, Draco GLB and secondary-UV lightmap. The character generator bakes vertex occlusion and surface wear into the two avatars and five viewmodels. Keep the sibling `models/` and `textures/` directories together when moving assets.
