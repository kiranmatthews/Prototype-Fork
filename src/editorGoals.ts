import type { CustomLevelData } from "./level";

export const goalLabels = {
  standard: "Standard",
  challenge: "All crystals",
  archive: "Open practice",
  tokens: "All park tokens",
} as const;
type Goal = keyof typeof goalLabels;

export function courseGoal(d: CustomLevelData): Goal {
  return d.crystalTrials ?? (d.skateCollectathon ? "tokens" : "standard");
}

export function ordinaryCourse(d: CustomLevelData): boolean {
  return !d.encounter && d.hudMode !== "bonus" && d.hudMode !== "hub" && !d.components.some(c => c.t === "worldmap");
}

/** Switching off independent crystals would make the legacy single-pickup
 * migration discard all but the last. Never offer such a transition. */
export function goalOptions(d: CustomLevelData): Goal[] {
  const current = courseGoal(d);
  if (!ordinaryCourse(d) || !d.components.some(c => c.t === "gate")) return [current];
  const crystals = d.components.filter(c => c.t === "crystal").length;
  const choices: Goal[] = [];
  if (crystals <= 1) choices.push("standard");
  if (crystals) choices.push("challenge");
  choices.push("archive");
  if (d.skatepark && crystals <= 1 && d.components.some(c => c.t === "wumpa")) choices.push("tokens");
  return choices;
}

export function setCourseGoal(d: CustomLevelData, goal: unknown): boolean {
  if (goal === courseGoal(d)) return false;
  if (!goalOptions(d).some(v => v === goal)) {
    if ((goal === "standard" || goal === "tokens") && d.components.filter(c => c.t === "crystal").length > 1)
      throw new Error("Keep at most one crystal before changing this goal");
    throw new Error("Choose an available exit goal from courseOptions.objective");
  }
  if (goal === "archive" || goal === "challenge") d.crystalTrials = goal;
  else delete d.crystalTrials;
  if (goal === "tokens") d.skateCollectathon = true;
  else delete d.skateCollectathon;
  return true;
}

export function goalHint(d: CustomLevelData): string {
  if (!d.components.some(c => c.t === "gate")) return "Add a finish gate to choose an exit goal.";
  const crystals = d.components.filter(c => c.t === "crystal").length;
  const extra = crystals > 1 ? " Keep at most one crystal before returning to Standard." : "";
  switch (courseGoal(d)) {
    case "archive": return "Place independent crystals. The exit stays open." + extra;
    case "challenge": return "Collect every crystal to open the exit. Each new crystal adds a goal." + extra;
    case "tokens": return "Wumpa markers become park tokens. Collect them all to open the exit.";
    case "standard": return "A new crystal replaces the old one. Choose Open practice to place more, then All crystals to require them." +
      (d.skatepark ? " Add Wumpa to unlock the token goal." : "");
  }
}

export function canCopyAsPark(d: CustomLevelData): boolean {
  return !d.skatepark && ordinaryCourse(d) && !d.kiteTow && !d.boulderChase && !d.downhill && !d.railNavigation;
}

/** Park imports omit the trial-only objects. Keep the source and its
 * component array intact, even if storage or the park preflight fails. */
export function parkCopy(d: CustomLevelData): CustomLevelData {
  if (!canCopyAsPark(d)) throw new Error("Choose a normal platforming course to copy as a skatepark");
  const copy: CustomLevelData = {
    ...d, skatepark: true, name: (d.name.slice(0, 50) + " park").trim(),
    components: d.components.filter(c => c.t !== "clock" && c.t !== "comboorb"),
  };
  delete copy.startWarpPad;
  return copy;
}
