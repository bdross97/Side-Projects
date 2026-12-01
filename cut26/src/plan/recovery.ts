import type { RecoveryKey } from "./types";

export const recoveryRules = {
  /** No cold plunge within this many hours after lifting. It can blunt growth. */
  noPlungeHoursAfterLift: 6,
};

export const sauna = {
  minutes: [15, 20] as [number, number],
  tempF: [170, 190] as [number, number],
  waterAfterOz: [16, 20] as [number, number],
  text: "Sauna 15 to 20 min. Drink 16 to 20 oz water after.",
};

export const contrastProtocol = {
  rounds: 3,
  saunaMin: 12,
  plungeMin: 2,
  plungeTempF: [50, 55] as [number, number],
  restMin: 2,
  text: "3 rounds: sauna 12 min, cold plunge 2 min (50 to 55 F), rest 2 min. End on cold.",
};

export const recoveryText: Record<RecoveryKey, { title: string; steps: string[] }> = {
  sauna: {
    title: "Sauna after the session",
    steps: [sauna.text, "No cold plunge today. Too close to lifting."],
  },
  contrast: {
    title: "Contrast: sauna + cold plunge",
    steps: [contrastProtocol.text],
  },
  sauna_then_plunge_later: {
    title: "Sauna now, plunge later",
    steps: [
      sauna.text,
      "Cold plunge later today, at least 6 hours after lifting. Rest of the day off.",
    ],
  },
  optional_plunge: {
    title: "Optional cold plunge",
    steps: ["Cold plunge 2 to 3 min if you want it. No lifting today, so timing is open."],
  },
  none: { title: "No protocol", steps: [] },
};
