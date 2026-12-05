import { INTERVALS, MAX_DECAY_STEPS } from "./constants.js";

export function getNumSteps(from, rate, now = Date.now()) {
  const intervalMs = INTERVALS[rate];
  const elapsedMs = Math.max(0, now - from);
  const completedSteps = Math.floor(elapsedMs / intervalMs);

  return Math.min(MAX_DECAY_STEPS, completedSteps);
}

// find the wait until the next decay step
export function getNextStepDelay(timestamp, rate, step, now) {
  if (!Number.isFinite(timestamp) || step >= MAX_DECAY_STEPS) return null;

  const nextStepAt = timestamp + (step + 1) * INTERVALS[rate];
  return Math.ceil(nextStepAt - now);
}

// calculate the current step and the wait until the next one
export function getPhotoDecaySchedule(timestamp, rate, now, visit) {
  const clockStart = visit ? new Date(visit.visitedAt).getTime() : timestamp;
  const savedStep = visit?.step ?? 0;
  const elapsedSteps = getNumSteps(clockStart, rate, now);
  const step = Math.min(MAX_DECAY_STEPS, savedStep + elapsedSteps);

  return {
    step,
    nextStepInMs:
      step >= MAX_DECAY_STEPS
        ? null
        : getNextStepDelay(clockStart, rate, elapsedSteps, now),
  };
}
