import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DonateBankProfile } from '@/config/donateConfig';
import type {
  CapturedPhoto,
  CheckInLogEntry,
  SavedSessionRecord,
  StudioDocument,
} from '@/core/types';

interface KromaVaultDB extends DBSchema {
  sessions: {
    key: string;
    value: SavedSessionRecord;
    indexes: { 'by-updated': number };
  };
  checkins: {
    key: string;
    value: CheckInLogEntry;
    indexes: { 'by-timestamp': number; 'by-day': string };
  };
  kv: {
    key: string;
    value: { key: string; payload: unknown; updatedAt: number };
  };
}

export interface DraftSnapshot {
  capturedPool: CapturedPhoto[];
  studio: StudioDocument;
  savedAt: number;
}

export interface StorageStatus {
  mode: 'indexeddb' | 'memory-fallback';
  usageBytes: number | null;
  quotaBytes: number | null;
  quotaExceeded: boolean;
}

const DB_NAME = 'kroma-photobooth-vault';
const DB_VERSION = 1;
const SYNC_CHANNEL = 'kroma-vault-sync-v1';

/**
 * Privacy-First 100% Client-Side Storage Engine:
 * - Uses IndexedDB for large strip sessions, autosave draft (F5 recovery), and Daily Check-in Timeline
 * - Automatically falls back to In-Memory storage in Private/Incognito mode when IndexedDB throws SecurityError
 * - Catches QuotaExceededError cleanly without losing in-RAM active photos
 * - Broadcasts deletions/updates across multiple browser tabs via BroadcastChannel
 */
class DarkroomVault {
  private dbPromise: Promise<IDBPDatabase<KromaVaultDB> | null> | null = null;
  private memoryFallback = false;
  private quotaExceeded = false;

  // In-memory mirrors for Private Mode / SecurityError resilience
  private memSessions = new Map<string, SavedSessionRecord>();
  private memCheckIns = new Map<string, CheckInLogEntry>();
  private memKv = new Map<string, unknown>();

  private channel: BroadcastChannel | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel(SYNC_CHANNEL);
        this.channel.onmessage = () => {
          this.listeners.forEach((cb) => cb());
        };
      } catch {
        this.channel = null;
      }
    }
  }

  public subscribeCrossTab(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyTabs(): void {
    try {
      this.channel?.postMessage({ type: 'vault-changed', at: Date.now() });
    } catch {
      /* Ignore closed channel */
    }
  }

  private async getDb(): Promise<IDBPDatabase<KromaVaultDB> | null> {
    if (this.memoryFallback || typeof indexedDB === 'undefined') {
      this.memoryFallback = true;
      return null;
    }
    if (!this.dbPromise) {
      this.dbPromise = openDB<KromaVaultDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('sessions')) {
            const s = db.createObjectStore('sessions', { keyPath: 'id' });
            s.createIndex('by-updated', 'updatedAt');
          }
          if (!db.objectStoreNames.contains('checkins')) {
            const c = db.createObjectStore('checkins', { keyPath: 'id' });
            c.createIndex('by-timestamp', 'timestamp');
            c.createIndex('by-day', 'dayKey');
          }
          if (!db.objectStoreNames.contains('kv')) {
            db.createObjectStore('kv', { keyPath: 'key' });
          }
        },
      }).catch(() => {
        this.memoryFallback = true;
        return null;
      });
    }
    return this.dbPromise;
  }

  private handleWriteError(err: unknown): void {
    const name = err instanceof Error ? err.name : '';
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      this.quotaExceeded = true;
    } else if (name === 'SecurityError' || name === 'InvalidStateError') {
      this.memoryFallback = true;
    }
  }

  public async getStorageStatus(): Promise<StorageStatus> {
    let usageBytes: number | null = null;
    let quotaBytes: number | null = null;
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage ?? null;
        quotaBytes = est.quota ?? null;
      }
    } catch {
      /* Estimate unsupported */
    }
    return {
      mode: this.memoryFallback ? 'memory-fallback' : 'indexeddb',
      usageBytes,
      quotaBytes,
      quotaExceeded: this.quotaExceeded,
    };
  }

  public async saveDraft(draft: DraftSnapshot): Promise<boolean> {
    this.memKv.set('active-draft', draft);
    const db = await this.getDb();
    if (!db) return true;
    try {
      await db.put('kv', { key: 'active-draft', payload: draft, updatedAt: Date.now() });
      this.quotaExceeded = false;
      return true;
    } catch (err) {
      this.handleWriteError(err);
      return false;
    }
  }

  public async loadDraft(): Promise<DraftSnapshot | null> {
    const db = await this.getDb();
    if (!db) {
      return (this.memKv.get('active-draft') as DraftSnapshot | undefined) ?? null;
    }
    try {
      const row = await db.get('kv', 'active-draft');
      return (row?.payload as DraftSnapshot | undefined) ?? null;
    } catch {
      return (this.memKv.get('active-draft') as DraftSnapshot | undefined) ?? null;
    }
  }

  public async clearDraft(): Promise<void> {
    this.memKv.delete('active-draft');
    const db = await this.getDb();
    if (!db) return;
    try {
      await db.delete('kv', 'active-draft');
    } catch {
      /* Ignore */
    }
  }

  public async saveSession(record: SavedSessionRecord): Promise<boolean> {
    this.memSessions.set(record.id, record);
    const db = await this.getDb();
    if (!db) {
      this.notifyTabs();
      return true;
    }
    try {
      await db.put('sessions', record);
      this.quotaExceeded = false;
      this.notifyTabs();
      return true;
    } catch (err) {
      this.handleWriteError(err);
      return false;
    }
  }

  public async listSessions(): Promise<SavedSessionRecord[]> {
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.memSessions.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    }
    try {
      const rows = await db.getAll('sessions');
      return rows.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch {
      return Array.from(this.memSessions.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    }
  }

  public async deleteSession(id: string): Promise<void> {
    this.memSessions.delete(id);
    const db = await this.getDb();
    if (db) {
      try {
        await db.delete('sessions', id);
      } catch {
        /* Ignore */
      }
    }
    this.notifyTabs();
  }

  public async saveCheckInLog(entry: CheckInLogEntry): Promise<boolean> {
    this.memCheckIns.set(entry.id, entry);
    const db = await this.getDb();
    if (!db) {
      this.notifyTabs();
      return true;
    }
    try {
      await db.put('checkins', entry);
      this.quotaExceeded = false;
      this.notifyTabs();
      return true;
    } catch (err) {
      this.handleWriteError(err);
      return false;
    }
  }

  public async listCheckInLogs(): Promise<CheckInLogEntry[]> {
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.memCheckIns.values()).sort((a, b) => b.timestamp - a.timestamp);
    }
    try {
      const rows = await db.getAll('checkins');
      return rows.sort((a, b) => b.timestamp - a.timestamp);
    } catch {
      return Array.from(this.memCheckIns.values()).sort((a, b) => b.timestamp - a.timestamp);
    }
  }

  public async deleteCheckInLog(id: string): Promise<void> {
    this.memCheckIns.delete(id);
    const db = await this.getDb();
    if (db) {
      try {
        await db.delete('checkins', id);
      } catch {
        /* Ignore */
      }
    }
    this.notifyTabs();
  }

  public async saveDonateProfile(profile: DonateBankProfile): Promise<void> {
    this.memKv.set('donate-profile', profile);
    const db = await this.getDb();
    if (!db) return;
    try {
      await db.put('kv', { key: 'donate-profile', payload: profile, updatedAt: Date.now() });
    } catch (err) {
      this.handleWriteError(err);
    }
  }

  public async loadDonateProfile(): Promise<DonateBankProfile | null> {
    const db = await this.getDb();
    if (!db) {
      return (this.memKv.get('donate-profile') as DonateBankProfile | undefined) ?? null;
    }
    try {
      const row = await db.get('kv', 'donate-profile');
      return (row?.payload as DonateBankProfile | undefined) ?? null;
    } catch {
      return (this.memKv.get('donate-profile') as DonateBankProfile | undefined) ?? null;
    }
  }

  /**
   * 1-Click Privacy Wipe: removes EVERY photo, draft, session, and check-in log stored locally.
   */
  public async wipeAllData(): Promise<void> {
    this.memSessions.clear();
    this.memCheckIns.clear();
    this.memKv.clear();
    this.quotaExceeded = false;
    const db = await this.getDb();
    if (db) {
      try {
        await Promise.all([
          db.clear('sessions'),
          db.clear('checkins'),
          db.clear('kv'),
        ]);
      } catch {
        /* Ignore */
      }
    }
    this.notifyTabs();
  }
}

export const darkroomVault = new DarkroomVault();
