# Tripo character adapter

Use this adapter for a character brief using Tripo. It runs image-to-model generation, rig-check, humanoid rigging and selected in-place motions through the official blocking CLI. The CLI handles authentication, polling, retries, credits and downloads. The adapter records hashes and task provenance. For provider choice and the shared rig review, see the [character asset pipeline](../../docs/CHARACTER_ASSET_PIPELINE.md).

## One-time setup

From the repository root:

```sh
git submodule update --init --recursive
cd tools/tripo-character
pnpm install --frozen-lockfile
cd ../..
python3 tools/tripo-character/tripo_character.py login --region ov
python3 tools/tripo-character/tripo_character.py doctor
```

The login command prints a Tripo verification URL and one-time code. The human must sign in, confirm that the browser code matches the terminal, and authorize it. Never paste an API key into chat or commit one. China-mainland accounts use `--region cn`.

`doctor` checks the local CLI, authentication, network, balance and prerequisites for export inspection.

## Plan without spending credits

```sh
python3 tools/tripo-character/tripo_character.py generate \
  --image /absolute/path/to/front.png \
  --name hero-character \
  --out tools/tripo-character/work/hero-character \
  --dry-run
```

## Generate, rig, and prepare evidence

```sh
python3 tools/tripo-character/tripo_character.py generate \
  --image /absolute/path/to/front.png \
  --name hero-character \
  --out tools/tripo-character/work/hero-character \
  --model tripo-p1 \
  --face-limit 5000 \
  --animation preset:biped:idle \
  --animation preset:biped:walk \
  --animation preset:biped:victory_celebration
```

The default rig is `v1.0-20240301`, `biped`, Mixamo naming, GLB output. This humanoid rig supports the biped preset family. Choose a face limit within the project’s triangle budget and verify the exported mesh. Tripo accepts at most five animations in one retarget batch.

The command is blocking and can take several minutes. Do not stop it after seeing a task ID. Read `workflow-manifest.json` in the output directory for source and export hashes, sanitized commands and task results. Keep working exports and credentials local. Review each complete motion cycle in the game before approving the rig.

## Inspect a paid stage before continuing

With an installed official CLI (for example `TRIPO_CLI=/Users/kiki/.local/bin/tripo`),
`generate --stop-after generate` saves the completed surface for review. Repeat
the identical generation arguments with `--resume --stop-after rigCheck` or
`--resume --stop-after rig` to continue without paying for earlier stages again.
A normal resume finishes the remaining steps. The output directory refuses an
accidental fresh submission; an unknown interrupted submission must be recovered
through the official CLI before resuming. Generation uses the chain-free `toy`
preset with the explicit face, texture and PBR settings.

CLI 0.8 artifact summaries omit the free rig-check decision. The adapter reads
that completed task once, requires `riggable: true`, then passes the original
surface task to rigging. The rig-check task itself is not a valid mesh input.
The CLI still owns all remote submission, waiting, retries and downloads.
