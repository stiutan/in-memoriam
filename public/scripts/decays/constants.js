export const MS_PER_SECOND = 1000;
export const MS_PER_DAY = 24 * 60 * 60 * MS_PER_SECOND;
export const MS_PER_YEAR = 365.2425 * MS_PER_DAY;
export const MS_PER_MONTH = MS_PER_YEAR / 12;
export const MAX_DECAY_STEPS = 7; // Set max to 2019 for now

export const INTERVALS = {
  s: MS_PER_SECOND,
  d: MS_PER_DAY,
  m: MS_PER_MONTH,
  y: MS_PER_YEAR,
};
