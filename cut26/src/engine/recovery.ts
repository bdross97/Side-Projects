// 6e. Recovery flags from the daily quick check.

export interface QuickCheck {
  sleepHours: number | null;
  energy: number | null;
  soreness: number | null;
}

export interface RecoveryFlag {
  reduce: boolean;
  reason: string | null;
  text: string;
}

export const REDUCE_TEXT =
  "Reduce today: drop the last set of each exercise, skip the cold plunge, keep cardio easy.";

export function recoveryFlag(today: QuickCheck | null, yesterday: QuickCheck | null): RecoveryFlag {
  const shortSleep = (q: QuickCheck | null) => q?.sleepHours != null && q.sleepHours < 6;
  if (today?.energy != null && today.energy <= 2) {
    return { reduce: true, reason: `Energy ${today.energy} of 5.`, text: REDUCE_TEXT };
  }
  if (shortSleep(today) && shortSleep(yesterday)) {
    return {
      reduce: true,
      reason: `Under 6 hours of sleep two nights running (${yesterday!.sleepHours} then ${today!.sleepHours}).`,
      text: REDUCE_TEXT,
    };
  }
  return { reduce: false, reason: null, text: "" };
}
