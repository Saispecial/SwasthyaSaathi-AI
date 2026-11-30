import type { LanguageCode } from '../i18n/languages';
import type { MeasurementDraft } from '../measurement/draftManager';
import type { MeasurementType, MeasurementUnit } from '../measurement/parser';

export interface SavedMeasurementRecord {
  id: string;
  type: MeasurementType;
  systolic?: number;
  diastolic?: number;
  value?: number;
  unit: MeasurementUnit;
  timeDescription?: string;
  measuredAtIso: string;
  savedAtIso: string;
}

const DB_NAME = 'swasthyasaathi_db';
const DB_VERSION = 1;
const SETTINGS_STORE = 'settings';
const MEASUREMENTS_STORE = 'measurements';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(MEASUREMENTS_STORE)) {
        const store = db.createObjectStore(MEASUREMENTS_STORE, { keyPath: 'id' });
        store.createIndex('savedAtIso', 'savedAtIso', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getSavedLanguage(): Promise<LanguageCode | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SETTINGS_STORE, 'readonly');
    const req = tx.objectStore(SETTINGS_STORE).get('preferredLanguage');
    req.onsuccess = () => {
      resolve((req.result?.value as LanguageCode | undefined) ?? null);
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function setSavedLanguage(lang: LanguageCode): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SETTINGS_STORE, 'readwrite');
    tx.objectStore(SETTINGS_STORE).put({ key: 'preferredLanguage', value: lang });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getSavedBackendUrl(): Promise<string | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SETTINGS_STORE, 'readonly');
    const req = tx.objectStore(SETTINGS_STORE).get('backendUrl');
    req.onsuccess = () => resolve((req.result?.value as string | undefined) ?? null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function setSavedBackendUrl(url: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SETTINGS_STORE, 'readwrite');
    tx.objectStore(SETTINGS_STORE).put({ key: 'backendUrl', value: url.trim() });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// In-flight deduplication map keyed by entryId so rapid duplicate confirmations
// share the exact same IndexedDB transaction and reuse one deterministic entry ID.
const inFlightSaves = new Map<string, Promise<SavedMeasurementRecord>>();

export function saveConfirmedDraftToIndexedDb(
  draft: MeasurementDraft
): Promise<SavedMeasurementRecord> {
  if (!draft.readyToConfirm || !draft.type || !draft.unit) {
    return Promise.reject(new Error('Draft is incomplete and cannot be saved.'));
  }

  const existingPromise = inFlightSaves.get(draft.entryId);
  if (existingPromise) {
    return existingPromise;
  }

  const record: SavedMeasurementRecord = {
    id: draft.entryId,
    type: draft.type,
    systolic: draft.systolic,
    diastolic: draft.diastolic,
    value: draft.value,
    unit: draft.unit,
    timeDescription: draft.timeDescription,
    measuredAtIso: draft.measuredAtIso,
    savedAtIso: new Date().toISOString(),
  };

  const writePromise = (async () => {
    const db = await openDatabase();
    return new Promise<SavedMeasurementRecord>((resolve, reject) => {
      const tx = db.transaction(MEASUREMENTS_STORE, 'readwrite');
      const store = tx.objectStore(MEASUREMENTS_STORE);
      // Keyed by draft.entryId -> duplicate confirmations overwrite/reuse the single record
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        inFlightSaves.delete(draft.entryId);
        resolve(record);
      };
      tx.onerror = () => {
        db.close();
        inFlightSaves.delete(draft.entryId);
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        inFlightSaves.delete(draft.entryId);
        reject(tx.error || new Error('IndexedDB transaction aborted'));
      };
    });
  })();

  inFlightSaves.set(draft.entryId, writePromise);
  return writePromise;
}

export async function listSavedMeasurements(): Promise<SavedMeasurementRecord[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEASUREMENTS_STORE, 'readonly');
    const req = tx.objectStore(MEASUREMENTS_STORE).getAll();
    req.onsuccess = () => {
      const items = (req.result as SavedMeasurementRecord[]) || [];
      items.sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function deleteSavedMeasurement(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEASUREMENTS_STORE, 'readwrite');
    tx.objectStore(MEASUREMENTS_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

/**
 * Privacy audit helper: inspects all object stores in IndexedDB to guarantee
 * zero images, audio blobs, or speech/OCR transcripts are persisted.
 */
export async function inspectPersistedStoreSummary(): Promise<{
  settingsKeys: string[];
  measurementCount: number;
  hasForbiddenFields: boolean;
}> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([SETTINGS_STORE, MEASUREMENTS_STORE], 'readonly');
    const sReq = tx.objectStore(SETTINGS_STORE).getAll();
    const mReq = tx.objectStore(MEASUREMENTS_STORE).getAll();
    tx.oncomplete = () => {
      db.close();
      const settings = (sReq.result as Array<{ key: string }>) || [];
      const measurements = (mReq.result as Array<Record<string, unknown>>) || [];
      const forbidden = measurements.some(
        (m) =>
          'transcript' in m ||
          'audio' in m ||
          'image' in m ||
          'frozenFrameDataUrl' in m ||
          'rawText' in m
      );
      resolve({
        settingsKeys: settings.map((s) => s.key),
        measurementCount: measurements.length,
        hasForbiddenFields: forbidden,
      });
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
