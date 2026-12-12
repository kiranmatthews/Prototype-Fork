# Mayfield Mall architecture and textures

Static Mall geometry and texture images originate from the 1999 PlayStation game by Neversoft. They were recovered from [letmynutzgo's public THPS Mall conversion](https://thpsx.com/creation-details/?obj=958), released 18 July 2018. Its readme credits PS1 extraction and nodes to letmynutzgo and conversion scripting to TylerLasagna.

These third-party game assets retain their original rights and are not covered by this repository's Apache source-code license. Mayfield Mall and its After Hours bonus use parts of the garage, galleria, arcade and atrium.

Archive: `THPS1Mallv2.0.zip` (6,390,584 bytes). SHA-256: `ecee7495cfa3978b939d713d676c2312ae6e220d852380c8a630c1ee74e69153`.

The source strips used by Mayfield live in `src/levels/mayfield-architecture.json` and `src/levels/mayfield-scenery.json`. The render faces stop at the loading concourse cut. Collision includes adjacent control faces so the final transition and landing retain their exact tangents. The batch IDs preserve the original contact mesh boundaries. The texture list in `src/levels/mayfield-textures.json` keeps the material IDs used by these rooms.

The rail chains come from the original-format records retained in a THPS2 retail data pack and registered against this scenery. The retail binaries remain outside the repository. These measurements retain the same third-party asset status described above.
