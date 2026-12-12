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
| F8 | Reload the model manifest and GLBs |

The settings panel saves mouse sensitivity, DPI, yaw, crosshair and arc preferences in browser storage.

## Visual checks

After building, run `npx playwright install chromium` and `npm run qa` on a GPU-enabled desktop. Set `CHROME` to an installed Chromium executable to use it instead. The script writes seven 1920×1080 PNGs to `qa/`, including the Long Entry reference and inspection close-up. It reports frame times with GPU readback and fails on a sub-60 FPS average, WebGL errors or failed asset responses. Use `QA_DIR` to write elsewhere or `npm run qa -- 1 7` to select views.

## Swap a model

1. Start `npm run dev`. Copy a self-contained glTF 2.0 binary with embedded textures into [external/](public/assets/models/external/). The loader supports Draco and Meshopt geometry.
2. Edit the corresponding entry in [manifest.json](public/assets/models/manifest.json). Keep the slot key. For example, replace the entire `crate` value with `{"file":"my-crate.glb"}` for one crate per collision volume. Retain `"tiles":[1,2,2]` for a stack.
3. Press **F8** after the file finishes copying and any smoke throw lands. The game loads the pack, swaps the props and active models, and emits `models-reloaded` on `window`. If loading fails, the existing pack stays active. Check the browser console, correct the file or manifest, and press F8 again. Production builds read the served copies under `dist/assets/models/`.

For a new first-person asset start with just `file`. The loader measures the posed geometry, centers the grip, scales to the slot length, and aligns the longest equipment axis to camera depth. A bounding box alone cannot determine which end faces forward or where individual fingers belong. Use the following optional fields to fine-tune a specific export.

| Field | Meaning |
| --- | --- |
| `rotation`, `offset` | XYZ Euler degrees overriding automatic orientation, then an XYZ translation in game metres after fitting. The camera looks down −Z with +Y up. |
| `length` | Equipment's longest dimension or standing avatar height in metres. Actors pivot at the bottom center. Props fit their placement bounds on each axis. |
| `hand`, `muzzle` | Grip pivot and visual effect socket, expressed as XYZ fractions of the rotated bounds from min to max. Values can extend outside the box. |
| `boundsMaterial`, `hide` | Use a named material to measure a rig independently of its arms. Hide meshes by mesh or material name. |
| `hands`, `held` | Reference another manifest entry for separate hands or an avatar accessory. Static equipment defaults to `support` or `glove`. Set `hands` to `false` to disable that fallback. |
| `idle`, `reload`, `inspect` | Case-sensitive clip name suffixes. The first idle frame sets the reference pose. The game samples the other clips against its action timers. |
| `tint`, `tiles` | Linear RGB multiplier and XYZ prop repetition counts (1–4 per axis). |

## Assets and credits

The three long-gun slots share one animated rig with different visible attachments. Both teams use the same character with different tints. The [credits](public/assets/models/credits.txt) list the artists, original models, edits and licenses. Keep the CC BY 4.0 notices with distributions. Poly Haven provides the CC0 props, surface maps and sky.

The baked courtyard retains its lightmap, layout and collision volumes. The shipped arena has the old hero props removed so the manifest can place their replacements. The earlier Blender scripts are historical sources. Running the old arena generator over this checkout would restore duplicate props.
