import { Excalidraw } from '@excalidraw/excalidraw';
import type { ExcalidrawProps, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import '@excalidraw/excalidraw/index.css';
import {
  type StoredWhiteboardScene,
  type WhiteboardSceneStorage,
  whiteboardSceneStorage,
} from './sceneStorage';

const DEFAULT_SAVE_DELAY_MS = 700;

const APP_STATE_KEYS_TO_SAVE = [
  'viewBackgroundColor',
  'theme',
  'zoom',
  'scrollX',
  'scrollY',
  'gridSize',
  'currentItemStrokeColor',
  'currentItemBackgroundColor',
  'currentItemFillStyle',
  'currentItemStrokeWidth',
  'currentItemStrokeStyle',
  'currentItemRoughness',
  'currentItemOpacity',
  'currentItemFontFamily',
  'currentItemFontSize',
  'currentItemTextAlign',
  'currentItemStartArrowhead',
  'currentItemEndArrowhead',
  'currentItemRoundness',
] as const;

type WhiteboardCanvasProps = {
  storage?: WhiteboardSceneStorage;
  saveDelayMs?: number;
  onExcalidrawAPIReady?: (api: ExcalidrawImperativeAPI) => void;
};

type ExcalidrawOnChange = NonNullable<ExcalidrawProps['onChange']>;

function pickAppStateForStorage(
  appState: Parameters<ExcalidrawOnChange>[1],
): StoredWhiteboardScene['appState'] {
  const pickedAppState: Record<string, unknown> = {};

  APP_STATE_KEYS_TO_SAVE.forEach((key) => {
    if (key in appState) {
      pickedAppState[key] = appState[key];
    }
  });

  return pickedAppState as StoredWhiteboardScene['appState'];
}

function WhiteboardCanvas({
  storage = whiteboardSceneStorage,
  saveDelayMs = DEFAULT_SAVE_DELAY_MS,
  onExcalidrawAPIReady,
}: WhiteboardCanvasProps) {
  const [initialScene, setInitialScene] =
    useState<StoredWhiteboardScene | null>();
  const [saveError, setSaveError] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const pendingSceneRef = useRef<StoredWhiteboardScene | null>(null);

  const saveScene = useCallback(
    (scene: StoredWhiteboardScene) => {
      pendingSceneRef.current = null;

      void storage
        .save(scene)
        .then(() => {
          setSaveError(false);
        })
        .catch(() => {
          setSaveError(true);
        });
    },
    [storage],
  );

  useEffect(() => {
    let isActive = true;

    storage
      .load()
      .then((scene) => {
        if (isActive) {
          setInitialScene(scene);
        }
      })
      .catch(() => {
        if (isActive) {
          setInitialScene(null);
        }
      });

    return () => {
      isActive = false;
    };
  }, [storage]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      if (pendingSceneRef.current) {
        void storage.save(pendingSceneRef.current);
        pendingSceneRef.current = null;
      }
    };
  }, [storage]);

  const scheduleSave = useCallback(
    (...[elements, appState, files]: Parameters<ExcalidrawOnChange>) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      pendingSceneRef.current = {
        elements,
        appState: pickAppStateForStorage(appState),
        files,
        updatedAt: Date.now(),
      };

      saveTimerRef.current = setTimeout(() => {
        if (pendingSceneRef.current) {
          saveScene(pendingSceneRef.current);
        }
      }, saveDelayMs);
    },
    [saveDelayMs, saveScene],
  );

  return (
    <section className="whiteboard-canvas" aria-label="DrawTake 白板画布">
      {initialScene !== undefined ? (
        <Excalidraw
          initialData={initialScene}
          onChange={scheduleSave}
          excalidrawAPI={onExcalidrawAPIReady}
        />
      ) : null}
      {saveError ? (
        <p className="whiteboard-save-warning" role="status">
          白板自动保存失败，本次绘图仍可继续。
        </p>
      ) : null}
    </section>
  );
}

export default WhiteboardCanvas;
