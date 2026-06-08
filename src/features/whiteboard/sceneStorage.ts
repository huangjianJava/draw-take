import type { ExcalidrawInitialDataState } from '@excalidraw/excalidraw/types';

export type StoredWhiteboardScene = {
  elements: NonNullable<ExcalidrawInitialDataState['elements']>;
  appState: NonNullable<ExcalidrawInitialDataState['appState']>;
  files: NonNullable<ExcalidrawInitialDataState['files']>;
  updatedAt: number;
};

export type WhiteboardSceneStorage = {
  load: () => Promise<StoredWhiteboardScene | null>;
  save: (scene: StoredWhiteboardScene) => Promise<void>;
};

const DB_NAME = 'drawtake-whiteboard';
const DB_VERSION = 1;
const STORE_NAME = 'scenes';
const LATEST_SCENE_KEY = 'latest';

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function openDatabase(indexedDB: IDBFactory): Promise<IDBDatabase> {
  const request = indexedDB.open(DB_NAME, DB_VERSION);

  request.onupgradeneeded = () => {
    const database = request.result;

    if (!database.objectStoreNames.contains(STORE_NAME)) {
      database.createObjectStore(STORE_NAME);
    }
  };

  return requestToPromise(request);
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction failed'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export function createWhiteboardSceneStorage(
  indexedDB: IDBFactory = globalThis.indexedDB,
): WhiteboardSceneStorage {
  return {
    async load() {
      const database = await openDatabase(indexedDB);

      try {
        const transaction = database.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const scene = await requestToPromise<StoredWhiteboardScene | undefined>(
          store.get(LATEST_SCENE_KEY),
        );

        return scene ?? null;
      } finally {
        database.close();
      }
    },

    async save(scene) {
      const database = await openDatabase(indexedDB);

      try {
        const transaction = database.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);

        store.put(scene, LATEST_SCENE_KEY);
        await transactionDone(transaction);
      } finally {
        database.close();
      }
    },
  };
}

export const whiteboardSceneStorage = createWhiteboardSceneStorage();
