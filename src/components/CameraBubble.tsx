import { Camera, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  type MediaSessionState,
  requestMediaSession,
  stopMediaSession,
} from '../features/media/mediaService';

type CameraBubbleProps = {
  requestMedia?: () => Promise<MediaSessionState>;
  session?: MediaSessionState | null;
  onSessionChange?: (session: MediaSessionState | null) => void;
};

function getMediaWarning(session: MediaSessionState | null): string | null {
  if (session?.camera.status === 'unavailable') {
    return '摄像头不可用，仍可继续录制白板和麦克风。';
  }

  if (session?.microphone.status === 'silent') {
    return '麦克风不可用，本次将以无声模式继续。';
  }

  return null;
}

function CameraBubble({
  requestMedia = requestMediaSession,
  session: controlledSession,
  onSessionChange,
}: CameraBubbleProps) {
  const [internalSession, setInternalSession] =
    useState<MediaSessionState | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const isControlled = controlledSession !== undefined;
  const session = isControlled ? controlledSession : internalSession;
  const isCameraReady = session?.camera.status === 'ready';
  const isMicrophoneReady = session?.microphone.status === 'ready';
  const warning = getMediaWarning(session);

  const updateSession = (nextSession: MediaSessionState | null) => {
    if (isControlled && onSessionChange) {
      onSessionChange(nextSession);
    } else {
      setInternalSession(nextSession);
    }
  };

  useEffect(() => {
    if (videoRef.current && session?.cameraStream) {
      videoRef.current.srcObject = session.cameraStream;
    }
  }, [session?.cameraStream]);

  useEffect(() => {
    return () => {
      stopMediaSession(session);
    };
  }, [session]);

  const handleEnableCamera = async () => {
    setIsRequesting(true);

    try {
      const nextSession = await requestMedia();

      updateSession(nextSession);
    } catch (error) {
      updateSession({
        camera: {
          status: 'unavailable',
          error,
        },
        microphone: {
          status: 'silent',
          error,
        },
      });
    } finally {
      setIsRequesting(false);
    }
  };

  const handleDisableCamera = () => {
    updateSession(null);
  };

  return (
    <aside className="camera-bubble-stack" aria-label="DrawTake 摄像头控件">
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
          <button
            className="camera-close-button"
            type="button"
            aria-label="关闭摄像头"
            title="关闭摄像头"
            onClick={handleDisableCamera}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="camera-bubble camera-bubble-audio">
          <button
            className="camera-enable-inline-button"
            type="button"
            aria-label="开启摄像头"
            title="开启摄像头"
            onClick={handleEnableCamera}
            disabled={isRequesting}
          >
            <Camera size={28} aria-hidden="true" />
          </button>
          {isMicrophoneReady ? (
            <button
              className="camera-close-button"
              type="button"
              aria-label="停止麦克风"
              title="停止麦克风"
              onClick={handleDisableCamera}
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      )}
    </aside>
  );
}

export default CameraBubble;
