# Character asset pipeline for Tripo and Meshy

Use the provider named in the brief. When the brief leaves the choice open, use whichever of Tripo or Meshy is available on the owner’s account.

## Model and rig

1. Run the modelling reference through the project’s Crash 4 aesthetic imagegen pass. Set the triangle budget for the character or individual piece. The maximum is 30,000 triangles per model. Small props generally need 5,000 or fewer.
2. Generate and inspect the unrigged surface. On Tripo, use Smart Mesh. On Meshy, use smart topology with a target appropriate to the piece. Check the exported triangle count, silhouette, scale and material assignments before rigging.
3. Use the selected provider’s rigging and animation tools for the intended skeleton and clips. Save the unrigged source, rigged export and selected animations locally. Record the provider, task IDs, source and export hashes, and actual credit use in the asset’s provenance. Use the existing task record to resume a job.
4. Check joint mapping, weights and any character-specific secondary joints. Review the entire motion cycle from the front, 40° and 90° at MAX/native. Check the rest pose, planted hands and feet, limb clearance, stretch, compression, rebound and the final settle.
5. Integrate the approved export through the character’s existing runtime loader. Preserve the approved geometry at every viewing distance.

## Provider tools

For Tripo CLI work, `tools/tripo-character/tripo_character.py` composes the official CLI. It owns the local workflow manifest and supports a dry run and resuming a recorded generation. [Tripo adapter commands](../tools/tripo-character/README.md)

For Meshy, use the Meshy workflow supplied with the asset. The enemy asset tools show how this project records geometry, rigging and motion tasks and prepares their GLBs. [Meshy enemy asset workflow](../tools/enemies/README.md)

Keep credentials, local account profiles, signed download URLs and private working exports out of the browser bundle, screenshots, logs and commits. Download provider outputs before their URLs expire.
