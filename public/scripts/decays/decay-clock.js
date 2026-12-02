import { INTERVALS, MAX_DECAY_STEPS } from "./constants.js";

export function getNumSteps(from, rate) {
  const intervalMs = INTERVALS[rate];
  const elapsedMs = Math.max(0, Date.now() - from);
  const completedSteps = Math.floor(elapsedMs / intervalMs);

  return Math.min(MAX_DECAY_STEPS, completedSteps);
}
