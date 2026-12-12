# Waterpark source assets

Five models provide source geometry for the island landmarks in tools/map-landmarks/assets.json. The fiberglass texture is shared by the playable waterpark.

To repack the original local model downloads, run `python3 tools/waterslide-assets/pack_assets.py` with NumPy, Pillow and Blender available. Set `BLENDER` if Blender is outside the usual installation paths. The packer preserves the near geometry and embedded maps when it appends the distant planted cliff.
