[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/wenwijaya/flipfall-isles/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/wenwijaya/flipfall-isles/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

# Flipfall Isles

A 2D pixel-art voxel sandbox set among floating sky-islands. Walk the isles, mine their turf, soil,
stone and cloud, build with what you dig up, hunt down six buried sunstones, then step into the sky
portal they open. Three lives, a storm of dark clouds below, and a whole second island hanging
upside-down overhead.

Plain HTML, CSS and JavaScript on one `<canvas>`: no build step, no library, no network request.

![The title screen](screenshots/1-start.jpg)

## The twist: flip gravity

Press **G** and gravity reverses. The world tips over — the camera mirrors vertically, the sky turns
to dusk and the whole view is momentarily upside-down — and the miner falls *up*, landing on the
underside of the mirrored isle above. Half the sunstones are buried up there, and the sand on that
island's ceiling starts to pour in whichever direction gravity currently points.

Press **G** again to fall back down to the sunny main isle. The trick is that on the ceiling you
mine and build exactly as before: same reach, same rules, just inverted.

![Mining and building](screenshots/2-play.jpg)
![Gravity flipped - the mirrored isle overhead](screenshots/3-flip.jpg)

## Controls

| Key | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Walk |
| `W`, `↑` or `Space` | Jump |
| `G` | Flip gravity |
| Hold left mouse | Mine the block under the cursor |
| Right mouse | Place the selected block |
| `1` – `6` | Pick a block from your pack |
| `R` | Restart |
| `P` / `Esc` | Pause |
| `M` | Mute |

## Running it

Serve the `game/` folder with any static file server. The repository includes one that uses only the
Node standard library:

```bash
node serve.ts            # http://localhost:8080
node serve.ts --port 9000
```

Or open `game/index.html` through a local server of your choice — ES modules need `http://`, not
`file://`.

Add `?seed=N` to pick a different island, and `?shot=start|play|flip|end` to stage one of the scenes
used for the screenshots (the page sets `window.__shotReady` when the frame is painted).

## Hand-in

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

## Screenshots

| | |
| --- | --- |
| ![Start](screenshots/1-start.jpg) | ![Play](screenshots/2-play.jpg) |
| ![Flip](screenshots/3-flip.jpg) | ![End](screenshots/4-end.jpg) |

## License

MIT — see [LICENSE](LICENSE).

Built with [make.fun](https://make.fun) · referral code `de3tegw5`
