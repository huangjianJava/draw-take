import { Settings, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MediaSessionState } from '../features/media/mediaService';
import { useDraggable } from '../hooks/useDraggable';

type RecordingMode =
  | 'idle'
  | 'countdown'
  | 'starting'
  | 'recording'
  | 'generating';

type RecordingDockProps = {
  mediaSession?: MediaSessionState | null;
  isPreviewReady?: boolean;
  recordingError?: string;
  shouldStartCountdown?: boolean;
  isRangePreviewOpen?: boolean;
  onRecordingIntent?: () => void;
  onRecordingConfirm?: () => void;
  onCancelRangePreview?: () => void;
  onRecordingStart?: () => void | Promise<void>;
  onRecordingStop?: () => void;
  onRetry?: () => void;
  onOpenSettings?: () => void;
};

function getMicrophoneStatusLabel(mediaSession?: MediaSessionState | null) {
  if (!mediaSession) {
    return '待授权';
  }

  return mediaSession.microphone.status === 'ready' ? '已就绪' : '无麦克风';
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
  isRangePreviewOpen = false,
  onRecordingIntent,
  onRecordingConfirm,
  onCancelRangePreview,
  onRecordingStart,
  onRecordingStop,
  onRetry,
  onOpenSettings,
}: RecordingDockProps) {
  const [mode, setMode] = useState<RecordingMode>('idle');
  const [countdown, setCountdown] = useState(3);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const hasNotifiedRecordingStartRef = useRef(false);
  const previousShouldStartCountdownRef = useRef(false);

  // 临时修复：清除可能错误保存的位置
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const savedPosition = window.localStorage?.getItem('recordingDockPosition');
    if (savedPosition) {
      try {
        const parsed = JSON.parse(savedPosition);
        // 如果位置超出屏幕范围，清除保存的位置
        if (
          parsed.x < 0 ||
          parsed.x > window.innerWidth - 100 ||
          parsed.y < 0 ||
          parsed.y > window.innerHeight - 50
        ) {
          window.localStorage.removeItem('recordingDockPosition');
          // 强制重新渲染以应用新的初始位置（仅在非测试环境）
          if (process.env.NODE_ENV !== 'test') {
            window.location.reload();
          }
        }
      } catch {
        window.localStorage.removeItem('recordingDockPosition');
      }
    }
  }, []);

  // 使用拖拽Hook，初始位置为右侧中央偏下
  const draggable = useDraggable({
    initialPosition: {
      x: Math.max(window.innerWidth - 260, 20), // 确保不超出左边界
      y: Math.max(window.innerHeight - 80, 20), // 确保不超出上边界
    },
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
          setMode('starting');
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
      mode !== 'starting' ||
      recordingError ||
      hasNotifiedRecordingStartRef.current
    ) {
      return;
    }

    hasNotifiedRecordingStartRef.current = true;
    let isCancelled = false;

    try {
      const startResult = onRecordingStart?.();

      if (!startResult || typeof startResult.then !== 'function') {
        setMode('recording');
        return;
      }

      void startResult
        .then(() => {
          if (!isCancelled) {
            setMode('recording');
          }
        })
        .catch(() => {
          if (!isCancelled) {
            setMode('idle');
            hasNotifiedRecordingStartRef.current = false;
          }
        });
    } catch {
      if (!isCancelled) {
        setMode('idle');
        hasNotifiedRecordingStartRef.current = false;
      }
    }

    return () => {
      isCancelled = true;
    };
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

  const showHandle = mode === 'idle';

  // 错误状态
  if (recordingError) {
    return (
      <section
        className="recording-dock recording-dock-error"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: draggable.isDragging ? 'grabbing' : 'grab',
        }}
        {...draggable.handlers}
      >
        <span className="recording-status-dot recording-status-dot-error" />
        <span
          className="recording-status-text recording-status-text-error"
          role="status"
        >
          {recordingError}
        </span>
        <button
          className="recording-action-button"
          type="button"
          aria-label="重试"
          onClick={retryRecording}
        >
          重试
        </button>
      </section>
    );
  }

  // 倒计时状态
  if (mode === 'countdown') {
    return (
      <section
        className="recording-dock recording-dock-countdown"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: draggable.isDragging ? 'grabbing' : 'grab',
        }}
        {...draggable.handlers}
      >
        <span className="recording-countdown-number">{countdown}</span>
      </section>
    );
  }

  // 录制中状态：REC + timer + stop
  if (mode === 'recording') {
    return (
      <section
        className="recording-dock recording-dock-recording"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: draggable.isDragging ? 'grabbing' : 'grab',
        }}
        {...draggable.handlers}
      >
        <span className="recording-rec-indicator" aria-label="正在录制">
          REC
        </span>
        <span className="recording-timer" role="timer" aria-label="录制计时">
          {formatElapsedSeconds(elapsedSeconds)}
        </span>
        <button
          className="recording-stop-button"
          type="button"
          aria-label="停止录制"
          onClick={stopRecording}
        >
          停止
        </button>
      </section>
    );
  }

  if (mode === 'starting') {
    return (
      <section
        className="recording-dock recording-dock-generating"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: draggable.isDragging ? 'grabbing' : 'grab',
        }}
        {...draggable.handlers}
      >
        <span className="recording-status-text" role="status">
          正在准备录制...
        </span>
      </section>
    );
  }

  // 生成预览状态
  if (mode === 'generating') {
    return (
      <section
        className="recording-dock recording-dock-generating"
        aria-label="DrawTake 录制控件"
        style={{
          position: 'absolute',
          left: draggable.position.x,
          top: draggable.position.y,
          cursor: draggable.isDragging ? 'grabbing' : 'grab',
        }}
        {...draggable.handlers}
      >
        <span className="recording-status-text" role="status">
          正在整理录制...
        </span>
      </section>
    );
  }

  // idle 状态：横向 mini bar
  return (
    <section
      className="recording-dock recording-dock-idle"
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
      <span
        className={`recording-status-dot ${mediaSession?.microphone.status === 'ready' ? 'recording-status-dot-ready' : ''}`}
      />
      <span className="recording-status-text">
        {getMicrophoneStatusLabel(mediaSession)}
      </span>
      <button
        className="recording-settings-button"
        type="button"
        aria-label="录制规格"
        onClick={onOpenSettings}
      >
        <Settings size={16} aria-hidden="true" />
      </button>
      {isRangePreviewOpen && onCancelRangePreview ? (
        <button
          className="recording-cancel-button"
          type="button"
          aria-label="取消"
          onClick={onCancelRangePreview}
        >
          取消
        </button>
      ) : null}
      <button
        className="recording-start-button"
        type="button"
        aria-label={isRangePreviewOpen ? '开始录制' : '录制'}
        onClick={
          isRangePreviewOpen
            ? (onRecordingConfirm ?? startCountdown)
            : (onRecordingIntent ?? startCountdown)
        }
      >
        <Video size={16} aria-hidden="true" />
        {isRangePreviewOpen ? '开始录制' : '录制'}
      </button>
    </section>
  );
}

export default RecordingDock;
