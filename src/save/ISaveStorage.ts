/** Saved state as it is stored: a plain JSON-compatible object. */
export type SaveRecord = Record<string, unknown>;

/** Status of the initial read, plus the current state of the write queue. */
export type SaveDiagnostics = {
  status: 'local' | 'loading' | 'cloud' | 'merged' | 'failed' | 'timeout' | 'newer' | 'invalid';
  dirty: boolean;
  sentAt: number | null;
  lastError: 'read' | 'write' | null;
};

/**
 * Where the game state is persisted: `localStorage`, a portal's cloud save, ...
 * `SaveMng` keeps the whole state as one record and decides when to write it.
 */
export interface ISaveStorage {
  /** Returns the saved record, or `null` when nothing is saved yet. */
  load(): Promise<SaveRecord | null>;
  /**
   * Writes the whole record.
   * @param flush `true` when the data must be sent right away (the page is being hidden);
   *   storages that batch writes may queue the data otherwise.
   */
  save(data: SaveRecord, flush: boolean): Promise<void>;
  /** Send a queued cloud update even if the game has no new changes. */
  flush?(): void;
  /** Cancel background work if a game starts another session. */
  dispose?(): void;
  readonly diagnostics?: SaveDiagnostics;
}
