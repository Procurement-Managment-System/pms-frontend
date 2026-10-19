import type { RequisitionPayload } from '../types';
import type { Draft } from '../types/requests';

export interface StoredDraft extends Draft {
  storageKey: string;
  ownerKey: string;
  apiId: number;
  emergency: boolean;
  form: RequisitionPayload;
}

const DATABASE_NAME = 'greenhill-pms-drafts';
const STORE_NAME = 'drafts';

function openDraftDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('Draft storage is unavailable in this browser.'));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: 'storageKey' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Draft storage could not be opened.'));
  });
}

export async function saveDraftSnapshot(
  ownerKey: string,
  apiId: number,
  form: RequisitionPayload,
): Promise<void> {
  const database = await openDraftDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put({
        storageKey: `${ownerKey}:${apiId}`,
        ownerKey,
        apiId,
        id: `DRF-${apiId}`,
        title: form.title.trim() || 'Untitled draft',
        lastUpdated: new Date().toISOString(),
        itemCount: form.items.length,
        emergency: form.priority === 'emergency',
        form,
      } satisfies StoredDraft);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Draft could not be saved on this device.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Draft could not be saved on this device.'));
    });
  } finally {
    database.close();
  }
}

export async function loadDraftSnapshots(ownerKey: string): Promise<StoredDraft[]> {
  const database = await openDraftDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
      request.onsuccess = () =>
        resolve(
          (request.result as StoredDraft[])
            .filter((draft) => draft.ownerKey === ownerKey)
            .sort((left, right) => right.lastUpdated.localeCompare(left.lastUpdated)),
        );
      request.onerror = () =>
        reject(request.error ?? new Error('Saved drafts could not be loaded.'));
    });
  } finally {
    database.close();
  }
}

export async function deleteDraftSnapshot(draft: StoredDraft): Promise<void> {
  const database = await openDraftDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).delete(draft.storageKey);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Draft could not be deleted.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Draft could not be deleted.'));
    });
  } finally {
    database.close();
  }
}
