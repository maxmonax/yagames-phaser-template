import type { SaveRecord } from './ISaveStorage';

/**
 * Everything the game persists between sessions.
 *
 * To add a field: declare it here, give it a default in `DEFAULT_SAVE`
 * and read it in `parseSave`.
 */
export type SaveData = {
  /** Language picked by the player in the menu; `null` until the player picks one. */
  lang: string | null;
  /** Sound effects switch, see `AudioSettings`. */
  sfx: boolean;
  /** Music switch, see `AudioSettings`. */
  music: boolean;
  /** Best score of the demo round, see `GameScene`. */
  best: number;
};

export const DEFAULT_SAVE: Readonly<SaveData> = {
  lang: null,
  sfx: true,
  music: true,
  best: 0,
};

/**
 * Builds the game state from a stored record. Saved data may come from an older
 * version of the game or be edited by hand: every field is checked, and a missing
 * or invalid field gets its default value.
 */
export function parseSave(raw: SaveRecord | null): SaveData {
  const data: SaveData = { ...DEFAULT_SAVE };
  if (!raw) return data;

  if (typeof raw.lang === 'string') data.lang = raw.lang;
  if (typeof raw.sfx === 'boolean') data.sfx = raw.sfx;
  if (typeof raw.music === 'boolean') data.music = raw.music;
  if (typeof raw.best === 'number' && Number.isFinite(raw.best)) data.best = raw.best;

  return data;
}

/**
 * Conflict policy for two copies of the same player's save. Keep the latest preferences
 * and the highest score. Adapt this when adding game-specific progress such as inventory.
 */
export function mergeSaves(older: SaveRecord, newer: SaveRecord): SaveRecord {
  const merged = { ...older, ...newer };
  if ('best' in merged) merged.best = Math.max(parseSave(older).best, parseSave(newer).best);
  return merged;
}
