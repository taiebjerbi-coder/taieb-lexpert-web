/** Offline-first IndexedDB storage & cryptographic SHA-256 helper for Field Constats (SAD §3.3). */

export interface OfflineConstatItem {
  localId: string;
  dossierId: string;
  caseNumber: string;
  kind: 'EVIDENCE' | 'ATTENDANCE';
  capturedAt: string;
  capturedOffline: boolean;
  // Evidence fields
  evidence_type?: string;
  caption_ar?: string;
  caption_fr?: string;
  gps_decimal?: string;
  gps_dms?: string;
  measurement_label?: string;
  measurement_value?: string;
  sha256_hash?: string;
  included_in_report?: boolean;
  media_preview_svg?: string;
  // Attendance fields
  attendee_name?: string;
  attendee_role?: string;
  cin_number?: string;
  cin_issued_date?: string;
  profession?: string;
  signed?: boolean;
  refusal_note?: string;
  signature_data_uri?: string;
  recorded_at?: string;
}

const DB_NAME = 'taieb_expert_offline_v1';
const STORE_QUEUE = 'constat_queue';
const STORE_CACHE = 'dossier_cache';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, {keyPath: 'localId'});
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error);
    };
  });
}

/** Queues a field constat or digital attendance record into local IndexedDB. */
export async function queueOfflineItem(item: OfflineConstatItem): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).put(item);
      tx.oncomplete = () => {
        resolve();
      };
      tx.onerror = () => {
        reject(tx.error);
      };
    });
  } catch {
    const existing = readFallbackQueue();
    existing.push(item);
    window.localStorage.setItem(STORE_QUEUE, JSON.stringify(existing));
  }
}

/** Lists all queued offline captures (optionally filtered by dossierId). */
export async function listOfflineQueue(
  dossierId?: string,
): Promise<OfflineConstatItem[]> {
  let items: OfflineConstatItem[] = [];
  try {
    const db = await openDb();
    items = await new Promise<OfflineConstatItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => {
        resolve((req.result as OfflineConstatItem[]) || []);
      };
      req.onerror = () => {
        reject(req.error);
      };
    });
  } catch {
    items = readFallbackQueue();
  }
  return dossierId ? items.filter((i) => i.dossierId === dossierId) : items;
}

/** Clears synced items by localId from IndexedDB. */
export async function removeOfflineItems(localIds: string[]): Promise<void> {
  const idSet = new Set(localIds);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      const store = tx.objectStore(STORE_QUEUE);
      for (const id of localIds) {
        store.delete(id);
      }
      tx.oncomplete = () => {
        resolve();
      };
      tx.onerror = () => {
        reject(tx.error);
      };
    });
  } catch {
    const remaining = readFallbackQueue().filter((i) => !idSet.has(i.localId));
    window.localStorage.setItem(STORE_QUEUE, JSON.stringify(remaining));
  }
}

/** Caches dossier list snapshot into IndexedDB for offline site access. */
export async function cacheDossiersOffline(dossiers: unknown[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CACHE, 'readwrite');
      tx.objectStore(STORE_CACHE).put({
        id: 'snapshot',
        cachedAt: new Date().toISOString(),
        dossiers,
      });
      tx.oncomplete = () => {
        resolve();
      };
      tx.onerror = () => {
        reject(tx.error);
      };
    });
  } catch {
    // Ignore cache fallback errors in headless tests.
  }
}

function readFallbackQueue(): OfflineConstatItem[] {
  try {
    const raw = window.localStorage.getItem(STORE_QUEUE);
    return raw ? (JSON.parse(raw) as OfflineConstatItem[]) : [];
  } catch {
    return [];
  }
}

/** Converts decimal GPS coordinates to Tunisian court DMS notation (e.g. 35°08'28.44"N - 10°58'48.94"E). */
export function formatGpsToDms(lat: number, lng: number): string {
  const toDms = (deg: number, pos: string, neg: string): string => {
    const dir = deg >= 0 ? pos : neg;
    const abs = Math.abs(deg);
    const d = Math.floor(abs);
    const mFloat = (abs - d) * 60;
    const m = Math.floor(mFloat);
    const s = ((mFloat - m) * 60).toFixed(2);
    return `${d}°${String(m).padStart(2, '0')}'${s.padStart(5, '0')}"${dir}`;
  };
  return `${toDms(lat, 'N', 'S')} - ${toDms(lng, 'E', 'W')}`;
}

/** Computes a SHA-256 hex digest using Web Crypto API (with deterministic fallback for plain HTTP dev). */
export async function computeClientSha256(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    try {
      const data = new TextEncoder().encode(input);
      const buf = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below on non-secure origin.
    }
  }
  // Deterministic 64-hex-char fallback fingerprint for non-HTTPS local preview
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  const seg = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return (
    seg(h1) +
    seg(h2) +
    seg(h1 ^ 0x5a5a5a5a) +
    seg(h2 ^ 0xa5a5a5a5) +
    seg(h1 + h2) +
    seg(Math.imul(h1, 31) ^ h2) +
    seg(h2 - h1) +
    seg((h1 ^ h2) >>> 1)
  );
}
