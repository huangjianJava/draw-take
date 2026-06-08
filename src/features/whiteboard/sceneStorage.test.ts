import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
  createWhiteboardSceneStorage,
  type StoredWhiteboardScene,
} from './sceneStorage';

describe('whiteboard scene storage', () => {
  it('saves and reads the latest scene from IndexedDB', async () => {
    const indexedDB = new IDBFactory();
    const storage = createWhiteboardSceneStorage(indexedDB);
    const scene: StoredWhiteboardScene = {
      elements: [
        { id: 'rect-1', type: 'rectangle' },
      ] as unknown as StoredWhiteboardScene['elements'],
      appState: {
        viewBackgroundColor: '#ffffff',
        theme: 'light',
        zoom: { value: 1 },
        scrollX: 12,
        scrollY: 34,
      } as unknown as StoredWhiteboardScene['appState'],
      files: {
        file1: {
          id: 'file1',
          mimeType: 'image/png',
          dataURL: 'data:image/png;base64,abc',
          created: 1,
        },
      } as unknown as StoredWhiteboardScene['files'],
      updatedAt: 100,
    };

    await storage.save(scene);

    await expect(storage.load()).resolves.toEqual(scene);
  });

  it('surfaces save failures so the UI can show a non-blocking warning', async () => {
    const blockedIndexedDB = {
      open() {
        throw new Error('IndexedDB unavailable');
      },
    } as unknown as IDBFactory;
    const storage = createWhiteboardSceneStorage(blockedIndexedDB);

    await expect(
      storage.save({
        elements: [],
        appState: {},
        files: {},
        updatedAt: 100,
      }),
    ).rejects.toThrow('IndexedDB unavailable');
  });
});
