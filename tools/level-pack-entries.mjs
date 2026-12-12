// The frozen public/levels.json predates the current built-in registry.
// Its archived competition courses have no runtime data model anymore.
export const supportedPackEntry = entry => !entry?.data?.skateRace;
