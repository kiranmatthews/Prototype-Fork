import type { CustomLevelData } from "../level";
import { COASTAL_STREET_RUN_LEVEL } from "./coastal-street-run";
import { JUNGLE_GATE_RUN_LEVEL } from "./jungle-gate-run";

export interface UnityPortLevelEntry {
  readonly id: string;
  readonly name: string;
  readonly data: CustomLevelData;
}

/** Source-owned, editor-compatible browser ports of the current Unity scenes. */
export const UNITY_PORT_LEVELS: readonly UnityPortLevelEntry[] = [
  {
    id: "coastal-street-run",
    name: COASTAL_STREET_RUN_LEVEL.name,
    data: COASTAL_STREET_RUN_LEVEL,
  },
  {
    id: "jungle-gate-run",
    name: JUNGLE_GATE_RUN_LEVEL.name,
    data: JUNGLE_GATE_RUN_LEVEL,
  },
];
