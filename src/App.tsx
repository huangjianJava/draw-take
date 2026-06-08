import { useCallback, useEffect, useRef, useState } from 'react';
import CameraBubble from './components/CameraBubble';
import RecordingDock from './components/RecordingDock';
import SettingsPanel from './components/SettingsPanel';
import ExportDialog from './features/exporting/ExportDialog';
import type { MediaSessionState } from './features/media/mediaService';
import RecordingCanvas from './features/recording/RecordingCanvas';
import { createRecordingSession } from './features/recording/recordingSession';
import WhiteboardCanvas from './features/whiteboard/WhiteboardCanvas';
import './styles/global.css';

function App() {
  const [mediaSession, setMediaSession] = useState<MediaSessionState | null>(
    null,
  );
  const [recordingError, setRecordingError] = useState<string>();
  const [recordingPreviewUrl, setRecordingPreviewUrl] = useState<string>();
  const [isRecording, setIsRecording] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCursorHighlightEnabled, setIsCursorHighlightEnabled] =
    useState(true);
  const recordingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordingSessionRef = useRef<ReturnType<
    typeof createRecordingSession
  > | null>(null);
  const recordingPreviewUrlRef = useRef<string>();

  // 初始化光标高亮设置
  useEffect(() => {
    const savedCursorHighlight = globalThis.localStorage?.getItem(
      'cursorHighlightEnabled',
    );
    if (savedCursorHighlight != null) {
      setIsCursorHighlightEnabled(JSON.parse(savedCursorHighlight));
    }
  }, []);

  const handleRecordingCanvasReady = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      recordingCanvasRef.current = canvas;
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (recordingPreviewUrlRef.current) {
        URL.revokeObjectURL(recordingPreviewUrlRef.current);
      }
    };
  }, []);

  const handleRecordingStart = useCallback(() => {
    if (!recordingCanvasRef.current) {
      setRecordingError('录制画布尚未就绪，请稍后重试。');
      return;
    }

    try {
      const session = createRecordingSession({
        canvas: recordingCanvasRef.current,
        microphoneStream: mediaSession?.audioStream,
      });

      recordingSessionRef.current = session;
      session.start();
      if (recordingPreviewUrlRef.current) {
        URL.revokeObjectURL(recordingPreviewUrlRef.current);
        recordingPreviewUrlRef.current = undefined;
      }
      setRecordingPreviewUrl(undefined);
      setRecordingError(undefined);
      setIsRecording(true);
    } catch (error) {
      setRecordingError(
        error instanceof Error ? error.message : '录制启动失败，请重试。',
      );
    }
  }, [mediaSession?.audioStream]);

  const handleDismissPreview = useCallback(() => {
    if (recordingPreviewUrlRef.current) {
      URL.revokeObjectURL(recordingPreviewUrlRef.current);
      recordingPreviewUrlRef.current = undefined;
    }
    setRecordingPreviewUrl(undefined);
  }, []);

  const handleRecordingStop = useCallback(() => {
    const session = recordingSessionRef.current;
    recordingSessionRef.current = null;
    setIsRecording(false);

    if (!session) {
      setRecordingError('没有正在进行的录制。');
      return;
    }

    void session
      .stop()
      .then((blob) => {
        const previewUrl = URL.createObjectURL(blob);
        recordingPreviewUrlRef.current = previewUrl;
        setRecordingPreviewUrl(previewUrl);
      })
      .catch((error) => {
        setRecordingError(
          error instanceof Error ? error.message : '录制生成失败，请重试。',
        );
      });
  }, []);

  const handleToggleCamera = useCallback(async () => {
    if (mediaSession?.camera.status === 'ready') {
      // 如果摄像头已启用，关闭它（保持音频状态）
      setMediaSession((prev) => ({
        camera: {
          status: 'unavailable',
        },
        microphone: prev?.microphone || {
          status: 'silent',
        },
      }));
    } else {
      // 如果摄像头未启用，请求访问权限
      try {
        const { requestMediaSession } =
          await import('./features/media/mediaService');
        const newSession = await requestMediaSession();
        setMediaSession(newSession);
      } catch (error) {
        // 摄像头权限被拒的情况下，保留之前的音频状态
        setMediaSession((prev) => ({
          camera: {
            status: 'unavailable',
            error,
          },
          microphone: prev?.microphone || {
            status: 'silent',
            error,
          },
        }));
      }
    }
  }, [mediaSession?.camera.status]);

  const handleToggleCursorHighlight = useCallback(() => {
    const newValue = !isCursorHighlightEnabled;
    setIsCursorHighlightEnabled(newValue);
    globalThis.localStorage?.setItem(
      'cursorHighlightEnabled',
      JSON.stringify(newValue),
    );
  }, [isCursorHighlightEnabled]);

  return (
    <main className="app-shell" aria-label="DrawTake MVP">
      <WhiteboardCanvas />
      <RecordingCanvas
        isRecording={isRecording}
        cameraStream={mediaSession?.cameraStream}
        cursorHighlightEnabled={isCursorHighlightEnabled}
        onCanvasReady={handleRecordingCanvasReady}
      />
      <RecordingDock
        mediaSession={mediaSession}
        isPreviewReady={Boolean(recordingPreviewUrl)}
        recordingError={recordingError}
        onRecordingStart={handleRecordingStart}
        onRecordingStop={handleRecordingStop}
        onRetry={() => {
          setRecordingError(undefined);
        }}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />
      <CameraBubble session={mediaSession} onSessionChange={setMediaSession} />
      {recordingPreviewUrl ? (
        <ExportDialog
          videoUrl={recordingPreviewUrl}
          onClose={handleDismissPreview}
        />
      ) : null}
      <SettingsPanel
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        mediaSession={mediaSession}
        onToggleCamera={handleToggleCamera}
        onToggleCursorHighlight={handleToggleCursorHighlight}
        isCursorHighlightEnabled={isCursorHighlightEnabled}
      />
    </main>
  );
}

export default App;
