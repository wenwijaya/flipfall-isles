[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/wenwijaya/flipfall-isles/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/wenwijaya/flipfall-isles/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

# Flipfall Isles

A 2D pixel-art voxel sandbox on two floating sky-isles, built as plain HTML,
CSS and JavaScript on one `<canvas>` — no build step, no libraries, no network
requests. Every block, sprite and sound is drawn or synthesized by the game
itself.

## The twist

The isles are a mirror pair: one hangs right way up, the other upside-down
overhead. Press **G** and gravity flips — you fall *up*, the view turns over,
and you land on the underside of the mirrored isle. Sunstones are buried in
both halves of the pair, so the only way to gather all six is to flip, dig,
and flip again.

Six sunstones wake the sky portal on the lower isle. Step through it to win.
Fall out of the isles into the storm and you lose a heart; lose all three and
the isles go quiet.

## Controls

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Move |
| `Space` / `W` | Jump |
| Left click | Mine the block under the cursor |
| Right click | Place the selected block |
| `1`–`6` | Pick a hotbar block |
| `G` | Flip gravity |
| `P` | Pause |
| `R` | Restart |

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080>. Or serve `game/` with any static file
server. A screenshot scene can be staged with
`?shot=start|play|flip|end&seed=7`.

The hand-in program writes the make.fun dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Referral code: **de3tegw5**
