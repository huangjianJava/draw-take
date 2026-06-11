import { useCallback, useEffect, useRef, useState } from 'react';
import type { RecordingFrameState } from './hooks/useRecordingFrame';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import CameraBubble from './components/CameraBubble';
import RecordingDock from './components/RecordingDock';
import RecordingRangePreview from './components/RecordingRangePreview';
import SettingsPanel from './components/SettingsPanel';
import ExportDialog from './features/exporting/ExportDialog';
import {
  requestMediaSession,
  stopMediaSession,
  type MediaSessionState,
} from './features/media/mediaService';
import RecordingCanvas from './features/recording/RecordingCanvas';
import { createRecordingSession } from './features/recording/recordingSession';
import {
  DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION,
  type RecordingCameraOverlayPosition,
} from './features/recording/recordingCameraOverlay';
import {
  ASPECT_RATIO_PRESETS,
  getRecordingCanvasSize,
  getEncoderOptions,
  loadRecordingSettings,
  saveRecordingSettings,
  type RecordingSettings,
} from './features/settings/recordingSettings';
import WhiteboardCanvas from './features/whiteboard/WhiteboardCanvas';
import { getFFmpegLoader } from './features/recording/ffmpeg/ffmpegLoader';
import { getRecommendedEncoderType } from './features/recording/VideoEncoder';
import './styles/global.css';

function App() {
  const [mediaSession, setMediaSession] = useState<MediaSessionState | null>(
    null,
  );
  const [recordingError, setRecordingError] = useState<string>();
  const [recordingPreviewUrl, setRecordingPreviewUrl] = useState<string>();
  const [isRecording, setIsRecording] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRangePreviewOpen, setIsRangePreviewOpen] = useState(false);
  const [shouldStartCountdown, setShouldStartCountdown] = useState(false);
  const [recordingCameraOverlayPosition, setRecordingCameraOverlayPosition] =
    useState<RecordingCameraOverlayPosition | undefined>();
  // recordingFrameState 用于后续录制裁剪区域计算
  const [, setRecordingFrameState] = useState<
    RecordingFrameState | undefined
  >();
  const [recordingSettings, setRecordingSettings] = useState<RecordingSettings>(
    () => loadRecordingSettings(),
  );
  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawImperativeAPI | null>(null);
  const recordingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordingSessionRef = useRef<ReturnType<
    typeof createRecordingSession
  > | null>(null);
  const recordingPreviewUrlRef = useRef<string>();
  const recordingCanvasSize = getRecordingCanvasSize(
    recordingSettings.aspectRatioPresetId,
    recordingSettings,
  );

  const handleRecordingCanvasReady = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      recordingCanvasRef.current = canvas;
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (mediaSession) {
        stopMediaSession(mediaSession);
      }
      if (recordingPreviewUrlRef.current) {
        URL.revokeObjectURL(recordingPreviewUrlRef.current);
      }
    };
  }, [mediaSession]);

  // 预加载 ffmpeg.wasm
  useEffect(() => {
    const loader = getFFmpegLoader();
    if (!loader.isLoaded() && !loader.isLoading()) {
      loader.load().catch(() => {
        // 预加载失败不影响应用使用
      });
    }

    // 获取推荐编码器类型（可用于 UI 提示）
    getRecommendedEncoderType().then((type) => {
      console.log('Using encoder:', type);
    });
  }, []);

  const updateRecordingSettings = useCallback((settings: RecordingSettings) => {
    setRecordingSettings(settings);
    saveRecordingSettings(settings);
  }, []);

  const handleRecordingStart = useCallback(() => {
    setShouldStartCountdown(false);

    if (!recordingCanvasRef.current) {
      setRecordingError('录制画布尚未就绪，请稍后重试。');
      return;
    }

    try {
      const session = createRecordingSession({
        canvas: recordingCanvasRef.current,
        microphoneStream: mediaSession?.audioStream,
        encoderOptions: getEncoderOptions(
          recordingSettings.resolution,
          recordingSettings.quality,
        ),
      });

      recordingSessionRef.current = session;
      void session.start();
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

  const handleRecordingIntent = useCallback(() => {
    setShouldStartCountdown(false);
    setRecordingCameraOverlayPosition(
      DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION,
    );
    setIsRangePreviewOpen(true);
  }, []);

  const handleCancelRangePreview = useCallback(() => {
    setIsRangePreviewOpen(false);
    setShouldStartCountdown(false);
    setRecordingCameraOverlayPosition(undefined);
  }, []);

  const handleConfirmRangePreview = useCallback(() => {
    // 不关闭录制范围预览，让用户在录制时看到录制范围
    setShouldStartCountdown(true);
  }, []);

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
    setIsRangePreviewOpen(false);
    setRecordingCameraOverlayPosition(undefined);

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

  const handleSettingsChange = useCallback(
    (nextSettings: RecordingSettings) => {
      const wasCameraReady = mediaSession?.camera.status === 'ready';
      const shouldEnableCamera = nextSettings.cameraEnabled && !wasCameraReady;
      const shouldDisableCamera = !nextSettings.cameraEnabled && wasCameraReady;

      updateRecordingSettings(nextSettings);

      if (shouldDisableCamera) {
        stopMediaSession(mediaSession);
        setMediaSession((prev) => ({
          audioStream: prev?.audioStream,
          camera: {
            status: 'unavailable',
          },
          microphone: prev?.microphone || {
            status: 'silent',
          },
        }));
      }

      if (shouldEnableCamera) {
        void requestMediaSession()
          .then((newSession) => {
            setMediaSession(newSession);
          })
          .catch((error) => {
            setMediaSession((prev) => ({
              audioStream: prev?.audioStream,
              camera: {
                status: 'unavailable',
                error,
              },
              microphone: prev?.microphone || {
                status: 'silent',
                error,
              },
            }));
            updateRecordingSettings({
              ...nextSettings,
              cameraEnabled: false,
            });
          });
      }
    },
    [mediaSession?.camera.status, updateRecordingSettings],
  );

  return (
    <main className="app-shell" aria-label="DrawTake MVP">
      <WhiteboardCanvas onExcalidrawAPIReady={setExcalidrawAPI} />
      <RecordingCanvas
        isRecording={isRecording}
        excalidrawAPI={excalidrawAPI}
        cameraStream={
          recordingSettings.cameraEnabled
            ? mediaSession?.cameraStream
            : undefined
        }
        cameraOverlayPosition={recordingCameraOverlayPosition}
        cursorHighlightEnabled={recordingSettings.cursorHighlightEnabled}
        canvasSize={recordingCanvasSize}
        onCanvasReady={handleRecordingCanvasReady}
      />
      <RecordingDock
        mediaSession={mediaSession}
        isPreviewReady={Boolean(recordingPreviewUrl)}
        recordingError={recordingError}
        shouldStartCountdown={shouldStartCountdown}
        isRangePreviewOpen={isRangePreviewOpen}
        onRecordingIntent={handleRecordingIntent}
        onRecordingConfirm={handleConfirmRangePreview}
        onCancelRangePreview={handleCancelRangePreview}
        onRecordingStart={handleRecordingStart}
        onRecordingStop={handleRecordingStop}
        onRetry={() => {
          setRecordingError(undefined);
        }}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />
      {!isRangePreviewOpen ? (
        <CameraBubble
          session={mediaSession}
          onSessionChange={setMediaSession}
        />
      ) : null}
      {(isRangePreviewOpen || isRecording) ? (
        <RecordingRangePreview
          canvasSize={recordingCanvasSize}
          aspectRatioPreset={ASPECT_RATIO_PRESETS.find(
            (preset) => preset.id === recordingSettings.aspectRatioPresetId,
          )}
          cameraStream={
            recordingSettings.cameraEnabled &&
            mediaSession?.camera.status === 'ready'
              ? mediaSession.cameraStream
              : undefined
          }
          cameraPosition={recordingCameraOverlayPosition}
          onCameraPositionChange={setRecordingCameraOverlayPosition}
          onFrameStateChange={setRecordingFrameState}
          isRecording={isRecording}
          onCancel={handleCancelRangePreview}
          onConfirm={handleConfirmRangePreview}
        />
      ) : null}
      {recordingPreviewUrl ? (
        <ExportDialog
          videoUrl={recordingPreviewUrl}
          onClose={handleDismissPreview}
        />
      ) : null}
      <SettingsPanel
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={recordingSettings}
        aspectRatioPresets={ASPECT_RATIO_PRESETS}
        onSettingsChange={handleSettingsChange}
      />
    </main>
  );
}

export default App;
