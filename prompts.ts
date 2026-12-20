import { EXPERIMENTAL_STYLES, type ParasiteReport } from "./experimentalPrompts";
export type RadioMode = "random" | "instrumental" | "vocal";
export type FusionMode = "shuffle" | "extreme";

export interface RadioContext {
  [key: string]: unknown;
}

export interface ChimeraGene {
  key: string;
  sourceLabel: string;
  sourceId: string;
}

export interface PromptOptions {
  fusionMode?: FusionMode;
  lockedIds?: string[];
  includeExperimental?: boolean;
}

export interface StyleEntry {
  id: string;
  label: string;
  schema: Record<string, unknown>;
}

import { coreStyles } from './coreStyles';
import { coreVocals } from './coreVocals';

export const STYLES: StyleEntry[] = (Object.keys(coreStyles) as (keyof typeof coreStyles)[]).map(id => {
  const { label, ...sound } = coreStyles[id];
  return { id, label, schema: { ...sound, ...coreVocals[id] } };
});

export function getAllStyles(includeExperimental = false): StyleEntry[] {
  return includeExperimental ? [...STYLES, ...EXPERIMENTAL_STYLES] : STYLES;
}

export function getAllLyrics(includeExperimental = false) {
  return getAllStyles(includeExperimental).map(({id,label,schema})=>({id,label, vocal:schema.vocal, lyrical_vibe:schema.lyrical_vibe}));
}

export interface GeneratedPromptBundle {
  soundPrompt: string;
  lyrics?: string;
  styleLabel: string;
  lyricsLabel: string;
  sonicFeel: string;
  vocalFeel: string;
  overallOutcome: string;
  fusionMode: FusionMode;
  chimeraMap?: ChimeraGene[];
  parasiteReports?: ParasiteReport[];
}

import { fuse } from "./fusion";

export function getPromptForMode(mode: RadioMode = "random", options?: PromptOptions): GeneratedPromptBundle {
  const locked = options?.lockedIds ?? [];
  const all = getAllStyles(options?.includeExperimental ?? false);
  const pool = all.filter(s => locked.includes(s.id));
  return fuse(pool.length ? pool : all, mode, options?.fusionMode ?? "shuffle", locked);
}

