import { useEffect, useRef } from 'react';
import {
  type MediaSessionState,
  stopMediaSession,
} from '../features/media/mediaService';
import { useDraggable } from '../hooks/useDraggable';

type CameraBubbleProps = {
  session?: MediaSessionState | null;
  // App 仍会传入这个兼容回调；CameraBubble 现在不再直接修改媒体会话。
  onSessionChange?: (session: MediaSessionState | null) => void;
};

const CAMERA_PREVIEW_SIZE = 144;
const CAMERA_PREVIEW_OFFSET = 20;

function getMediaWarning(session: MediaSessionState | null): string | null {
  if (session?.camera.status === 'unavailable') {
    return '摄像头不可用，仍可继续录制白板和麦克风。';
  }

  if (session?.microphone.status === 'silent') {
    return '麦克风不可用，本次将以无声模式继续。';
  }

  return null;
}

function CameraBubble({ session = null }: CameraBubbleProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const isCameraReady = session?.camera.status === 'ready';
  const warning = getMediaWarning(session);
  const draggable = useDraggable({
    initialPosition: {
      x: window.innerWidth - CAMERA_PREVIEW_SIZE - CAMERA_PREVIEW_OFFSET,
      y: window.innerHeight - CAMERA_PREVIEW_SIZE - CAMERA_PREVIEW_OFFSET,
    },
    storageKey: 'cameraPreviewPosition',
    boundaryPadding: CAMERA_PREVIEW_OFFSET,
  });

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = session?.cameraStream ?? null;
    }
  }, [session?.cameraStream]);

  useEffect(() => {
    return () => {
      stopMediaSession(session);
    };
  }, [session]);

  if (!isCameraReady && !warning) {
    return null;
  }

  return (
    <aside
      className={`camera-bubble-stack ${
        isCameraReady
          ? 'camera-bubble-stack-preview'
          : 'camera-bubble-stack-warning-only'
      }`}
      aria-label="DrawTake 摄像头控件"
      style={{
        left: draggable.position.x,
        top: draggable.position.y,
        cursor: draggable.isDragging ? 'grabbing' : 'grab',
      }}
      {...(isCameraReady ? draggable.handlers : {})}
    >
      {warning ? (
        <p className="camera-bubble-warning" role="status">
          {warning}
        </p>
      ) : null}

      {isCameraReady ? (
        <div className="camera-bubble camera-bubble-preview">
          <video
            ref={videoRef}
            className="camera-preview-video"
            aria-label="摄像头真人预览"
            autoPlay
            muted
            playsInline
          />
        </div>
      ) : null}
    </aside>
  );
}

export default CameraBubble;
