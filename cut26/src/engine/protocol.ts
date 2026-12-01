// Sauna / plunge timer sequences.

import { contrastProtocol } from "@/plan/recovery";

export type PhaseKind = "sauna" | "plunge" | "rest";
export interface Phase {
  kind: PhaseKind;
  sec: number;
  round: number;
}

export type ProtocolMode = "sauna" | "plunge" | "contrast";

export function buildPhases(mode: ProtocolMode, minutes: number, rounds = contrastProtocol.rounds): Phase[] {
  if (mode === "sauna") return [{ kind: "sauna", sec: minutes * 60, round: 1 }];
  if (mode === "plunge") return [{ kind: "plunge", sec: minutes * 60, round: 1 }];
  const out: Phase[] = [];
  for (let r = 1; r <= rounds; r++) {
    out.push({ kind: "sauna", sec: contrastProtocol.saunaMin * 60, round: r });
    out.push({ kind: "plunge", sec: contrastProtocol.plungeMin * 60, round: r });
    // End on cold: no rest after the last plunge.
    if (r < rounds) out.push({ kind: "rest", sec: contrastProtocol.restMin * 60, round: r });
  }
  return out;
}

/** Minutes spent per kind, given how many seconds of each phase were completed. */
export function tally(phases: Phase[], doneSec: number[]): { sauna: number; plunge: number; rounds: number } {
  let sauna = 0;
  let plunge = 0;
  let rounds = 0;
  phases.forEach((p, i) => {
    const s = doneSec[i] ?? 0;
    if (p.kind === "sauna") sauna += s;
    if (p.kind === "plunge") {
      plunge += s;
      if (s >= p.sec) rounds = Math.max(rounds, p.round);
    }
  });
  return { sauna: Math.round(sauna / 60), plunge: Math.round(plunge / 60), rounds };
}
