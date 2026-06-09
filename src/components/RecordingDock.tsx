import { RotateCcw, Settings, Square, Upload, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MediaSessionState } from '../features/media/mediaService';
import { useDraggable } from '../hooks/useDraggable';

type RecordingMode = 'idle' | 'countdown' | 'recording' | 'generating';

type RecordingDockProps = {
  mediaSession?: MediaSessionState | null;
  isPreviewReady?: boolean;
  recordingError?: string;
  shouldStartCountdown?: boolean;
  onRecordingIntent?: () => void;
  onRecordingStart?: () => void;
  onRecordingStop?: () => void;
  onRetry?: () => void;
  onOpenSettings?: () => void; // 新增属性
};

function getMicrophoneStatusLabel(mediaSession?: MediaSessionState | null) {
  if (!mediaSession) {
    return '麦克风待授权';
  }

  return mediaSession.microphone.status === 'ready'
    ? '麦克风已就绪'
    : '无麦克风';
}

function formatElapsedSeconds(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');

  return `${minutes}:${seconds}`;
}

function RecordingDock({
  mediaSession,
  isPreviewReady = false,
  recordingError,
  shouldStartCountdown = false,
  onRecordingIntent,
  onRecordingStart,
  onRecordingStop,
  onRetry,
  onOpenSettings, // 新增属性
}: RecordingDockProps) {
  const [mode, setMode] = useState<RecordingMode>('idle');
  const [countdown, setCountdown] = useState(3);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const hasNotifiedRecordingStartRef = useRef(false);
  const previousShouldStartCountdownRef = useRef(false);

  // 使用拖拽Hook，初始位置为右侧中央
  const draggable = useDraggable({
    initialPosition: {
      x: window.innerWidth - 140,
      y: window.innerHeight / 2 - 100,
    }, // 基于原始位置
    storageKey: 'recordingDockPosition',
    boundaryPadding: 20,
  });

  useEffect(() => {
    if (!isPreviewReady || mode !== 'generating') {
      return;
    }

    setMode('idle');
    setCountdown(3);
    setElapsedSeconds(0);
    hasNotifiedRecordingStartRef.current = false;
  }, [isPreviewReady, mode]);

  useEffect(() => {
    if (shouldStartCountdown && !previousShouldStartCountdownRef.current) {
      startCountdown();
    }

    previousShouldStartCountdownRef.current = shouldStartCountdown;
  }, [shouldStartCountdown]);

  useEffect(() => {
    if (!recordingError) {
      return;
    }

    setMode('idle');
    setCountdown(3);
    setElapsedSeconds(0);
    hasNotifiedRecordingStartRef.current = false;
  }, [recordingError]);

  useEffect(() => {
    if (mode !== 'countdown' || recordingError) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setCountdown((current) => {
        if (current <= 1) {
          window.clearInterval(intervalId);
          setElapsedSeconds(0);
          setMode('recording');
          return 1;
        }

        return current - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [mode, recordingError]);

  useEffect(() => {
    if (
      mode !== 'recording' ||
      recordingError ||
      hasNotifiedRecordingStartRef.current
    ) {
      return;
    }

    hasNotifiedRecordingStartRef.current = true;
    onRecordingStart?.();
  }, [mode, onRecordingStart, recordingError]);

  useEffect(() => {
    if (mode !== 'recording' || recordingError) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setElapsedSeconds((current) => current + 1);
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [mode, recordingError]);

  function startCountdown() {
    hasNotifiedRecordingStartRef.current = false;
    setCountdown(3);
    setElapsedSeconds(0);
    setMode('countdown');
  }

  function stopRecording() {
    setMode('generating');
    onRecordingStop?.();
  }

  function retryRecording() {
    setMode('idle');
    setCountdown(3);
    setElapsedSeconds(0);
    onRetry?.();
  }

  // 根据模式决定是否显示拖动句柄
  const showHandle = mode === 'idle';

  if (recordingError) {
    return (
      <section
        className="recording-dock recording-dock-status"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: draggable.isDragging ? 'grabbing' : 'default',
        }}
      >
        <p className="recording-error" role="status">
          {recordingError}
        </p>
        <button
          className="recording-retry-button"
          type="button"
          aria-label="重试录制"
          title="重试录制"
          onClick={retryRecording}
        >
          <RotateCcw size={18} aria-hidden="true" />
        </button>
      </section>
    );
  }

  if (mode === 'countdown') {
    return (
      <section
        className="recording-dock recording-dock-status"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: 'default',
        }}
      >
        <span className="recording-countdown" aria-live="polite">
          {countdown}
        </span>
      </section>
    );
  }

  if (mode === 'recording') {
    return (
      <section
        className="recording-dock recording-dock-recording"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: 'default',
        }}
      >
        <span className="recording-timer" role="timer" aria-label="录制计时">
          {formatElapsedSeconds(elapsedSeconds)}
        </span>
        <button
          className="stop-recording-button"
          type="button"
          aria-label="停止录制"
          title="停止录制"
          onClick={stopRecording}
        >
          <Square size={18} aria-hidden="true" />
        </button>
      </section>
    );
  }

  if (mode === 'generating') {
    return (
      <section
        className="recording-dock recording-dock-status"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: 'default',
        }}
      >
        <p className="recording-generating" role="status">
          正在生成预览...
        </p>
      </section>
    );
  }

  return (
    <section
      className="recording-dock"
      aria-label="DrawTake 录制控件"
      style={{
        position: 'absolute',
        left: draggable.position.x,
        top: draggable.position.y,
        cursor: draggable.isDragging
          ? 'grabbing'
          : showHandle
            ? 'grab'
            : 'default',
      }}
      {...draggable.handlers}
    >
      <p className="recording-audio-status">
        {getMicrophoneStatusLabel(mediaSession)}
      </p>
      <button
        className="icon-button"
        type="button"
        aria-label="录制设置"
        title="录制设置"
        onClick={onOpenSettings} // 使用传入的回调
      >
        <Settings size={18} aria-hidden="true" />
      </button>
      <button
        className="icon-button"
        type="button"
        aria-label="发布素材"
        title="发布素材"
      >
        <Upload size={18} aria-hidden="true" />
      </button>
      <button
        className="record-button"
        type="button"
        aria-label="开始录制"
        title="开始录制"
        onClick={onRecordingIntent ?? startCountdown}
      >
        <Video size={20} aria-hidden="true" />
      </button>
    </section>
  );
}

export default RecordingDock;
