import type { StyleEntry } from './prompts';
import { experimentalStyles } from './experimentalStyles';
import { experimentalVocals } from './experimentalVocals';

export const EXPERIMENTAL_STYLES: StyleEntry[] = (Object.keys(experimentalStyles) as (keyof typeof experimentalStyles)[]).map(id => {
  const { label, ...sound } = experimentalStyles[id];
  return { id, label, schema: { ...sound, ...experimentalVocals[id] } };
});

export interface ParasiteReport {
  hostKey: string;
  targetKey: string;
  stage: 1 | 2;
  prose: string;
}

export function applyCorruptedCdInfection(
  schema: Record<string, unknown>,
  hostKeys: string[],
  allKeys: readonly string[]
): { schema: Record<string, unknown>; reports: ParasiteReport[] } {
  const next: Record<string, unknown> = { ...schema };
  const infectedSet = new Set<string>();
  const reports: ParasiteReport[] = [];

  for (const hostKey of hostKeys) {
    const candidates = allKeys.filter((k) => k !== hostKey);
    const pool = candidates.length > 0 ? candidates : [...allKeys];
    const targetKey = pool[Math.floor(Math.random() * pool.length)];

    const alreadyInfected = infectedSet.has(targetKey) || hostKeys.includes(targetKey);
    const stage: 1 | 2 = alreadyInfected ? 2 : 1;
    infectedSet.add(targetKey);

    const prose =
      stage === 2
        ? `I am a stage-II recursive Corrupted CD parasite inside ${hostKey}, latching onto already-corrupted ${targetKey}: 00:00-00:10 plays deceptively clean, then compounding autoimmune checksum collapse, recursive laser skips, frozen buffer loops, and optical bit-rot devour ${targetKey} and ${hostKey} only, leaving untouched segments intact.`
        : `I am a Corrupted CD laser-skip parasite inside ${hostKey}, latching onto ${targetKey}: for the first 10 seconds ${targetKey} plays completely normal and clean, then at 00:10 a progressive autoimmune temporal disease erupts—laser skips, optical read-error stutters, and system collapse consume ONLY ${hostKey} and ${targetKey}.`;

    const existing = next[targetKey];
    if (existing && typeof existing === "object" && !Array.isArray(existing)) {
      next[targetKey] = {
        ...(existing as Record<string, unknown>),
        corrupted_cd_parasite: prose
      };
    } else if (typeof existing === "string") {
      next[targetKey] = `${existing} [${prose}]`;
    } else {
      next[targetKey] = prose;
    }

    const hostVal = next[hostKey];
    if (hostVal && typeof hostVal === "object" && !Array.isArray(hostVal)) {
      next[hostKey] = {
        ...(hostVal as Record<string, unknown>),
        parasite_target: targetKey,
        disease_timer: "00:00-00:10 clean playback -> 00:10+ localized autoimmune system collapse",
        parasite_directive: prose
      };
    } else if (typeof hostVal === "string") {
      next[hostKey] = `${hostVal} [TARGET=${targetKey}: ${prose}]`;
    }

    reports.push({ hostKey, targetKey, stage, prose });
  }

  return { schema: next, reports };
}
