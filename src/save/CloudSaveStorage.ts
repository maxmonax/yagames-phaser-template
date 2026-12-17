import { withTimeout } from '../utils/async';
import { LogMng } from '../utils/LogMng';
import type { ISaveStorage, SaveDiagnostics, SaveRecord } from './ISaveStorage';
import { DEFAULT_SAVE, mergeSaves } from './SaveData';

const VERSION = 1;
const READ_TIMEOUT_MS = 5_000;
const WRITE_INTERVAL_MS = 6_000;
type Snapshot = { version: number; savedAt: number; data: SaveRecord };

/** Unversioned records predate the mirror. Upgrade them on the next change. */
function decode(record: SaveRecord | null): Snapshot | 'newer' | 'invalid' | null {
  if (!record) return null;
  if (!Object.hasOwn(record, 'version')) return { version: VERSION, savedAt: 0, data: record };
  const { version, savedAt, data } = record;
  if (typeof version === 'number' && version > VERSION) return 'newer';
  if (
    version !== VERSION ||
    typeof savedAt !== 'number' ||
    !Number.isFinite(savedAt) ||
    savedAt < 0 ||
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data)
  ) {
    return 'invalid';
  }
  return { version, savedAt, data: data as SaveRecord };
}

/**
 * One session, one player. The game reads the two copies once, before it starts.
 * A failed or late read must never let a fresh installation replace progress in the cloud.
 * The local mirror is updated independently of throttled, serialized network requests.
 */
export class CloudSaveStorage implements ISaveStorage {
  private status: SaveDiagnostics['status'] = 'loading';
  private lastError: SaveDiagnostics['lastError'] = null;
  private current: Snapshot | null = null;
  private read: Promise<void> | null = null;
  private protectLocal = false;
  private pending = false;
  private sending = false;
  private flushNext = false;
  private sentAt: number | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(
    private readonly local: ISaveStorage,
    private readonly cloud: ISaveStorage,
    private readonly merge = mergeSaves
  ) {}

  get diagnostics(): SaveDiagnostics {
    return {
      status: this.status,
      dirty: this.pending || this.sending,
      sentAt: this.sentAt,
      lastError: this.lastError,
    };
  }

  async load(): Promise<SaveRecord | null> {
    this.read ??= this.restore();
    await this.read;
    return this.current?.data ?? null;
  }

  private async restore(): Promise<void> {
    const local = decode(await this.local.load());
    this.protectLocal = typeof local === 'string';
    const remote = await withTimeout(
      this.cloud
        .load()
        .then(decode)
        .catch((error) => {
          LogMng.warn('Cannot read the cloud save', error);
          return 'failed' as const;
        }),
      READ_TIMEOUT_MS,
      'Cloud save'
    ).catch(() => 'timeout' as const);
    if (this.closed) return;

    // Unknown formats stay untouched. A timed-out read is ignored even if it later succeeds.
    if (typeof local === 'string') {
      this.status = local;
      this.lastError = 'read';
      this.current = typeof remote === 'string' ? null : remote;
      return;
    }
    if (typeof remote === 'string') {
      this.status = remote;
      this.lastError = 'read';
      this.current = local;
      return;
    }

    this.current = remote ?? local;
    if (local && remote) {
      const [older, newer] = local.savedAt > remote.savedAt ? [remote, local] : [local, remote];
      this.current = { ...newer, data: this.merge(older.data, newer.data) };
    }
    this.status = local ? 'merged' : 'cloud';
    if (!this.current) return;
    await this.local.save(this.current, false);
    if (!remote || JSON.stringify(this.current.data) !== JSON.stringify(remote.data)) {
      this.pending = true;
      this.schedule();
    }
  }

  async save(data: SaveRecord, flush: boolean): Promise<void> {
    if (this.closed || this.status === 'loading') return;
    if (this.lastError === 'read') {
      // A new device may have started with defaults. Keep only known or changed fields so
      // an offline sound toggle cannot reset the player's language on the next visit.
      const defaults: SaveRecord = DEFAULT_SAVE;
      const known = this.current?.data ?? {};
      data = Object.fromEntries(
        Object.entries(data).filter(
          ([key, value]) => Object.hasOwn(known, key) || value !== defaults[key]
        )
      );
    }
    this.current = { version: VERSION, savedAt: Date.now(), data };
    if (!this.protectLocal) await this.local.save(this.current, flush);
    if (this.status !== 'cloud' && this.status !== 'merged') return;
    this.pending = true;
    this.schedule(flush);
  }

  flush(): void {
    this.schedule(true);
  }

  private schedule(flush = false): void {
    if (this.closed || !this.pending) return;
    this.flushNext ||= flush;
    if (this.sending) return;
    if (this.timer !== null) clearTimeout(this.timer);
    const wait = (this.sentAt ?? -Infinity) + WRITE_INTERVAL_MS - Date.now();
    if (!this.flushNext && wait > 0) {
      this.timer = setTimeout(() => this.schedule(), wait);
      return;
    }
    void this.send();
  }

  private async send(): Promise<void> {
    if (!this.current) return;
    this.sending = true;
    this.pending = false;
    const flush = this.flushNext;
    this.flushNext = false;
    this.sentAt = Date.now();
    try {
      await this.cloud.save(this.current, flush);
      this.lastError = null;
    } catch (error) {
      // Retry the latest snapshot. Never roll back edits made during the failed request.
      this.pending = true;
      this.lastError = 'write';
      LogMng.warn('Cloud write failed, keeping the local save for retry', error);
    } finally {
      this.sending = false;
      this.schedule();
    }
  }

  dispose(): void {
    this.closed = true;
    if (this.timer !== null) clearTimeout(this.timer);
  }
}
