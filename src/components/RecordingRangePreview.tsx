import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import type { RecordingCameraOverlayPosition } from '../features/recording/recordingCameraOverlay';
import type { RecordingCanvasSize } from '../features/settings/recordingSettings';

type RecordingRangePreviewProps = {
  canvasSize: RecordingCanvasSize;
  cameraStream?: MediaStream;
  cameraPosition?: RecordingCameraOverlayPosition;
  onCameraPositionChange?: (position: RecordingCameraOverlayPosition) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

const RECORDING_RANGE_CAMERA_SIZE = 144;
const RECORDING_RANGE_CAMERA_MARGIN = 32;

function RecordingRangePreview({
  canvasSize,
  cameraStream,
  cameraPosition,
  onCameraPositionChange,
  onCancel,
  onConfirm,
}: RecordingRangePreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDraggingCamera, setIsDraggingCamera] = useState(false);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = cameraStream ?? null;
    }
  }, [cameraStream]);

  const handleCameraMouseDown = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();

    event.preventDefault();
    setDragOffset({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    setIsDraggingCamera(true);
  };

  useEffect(() => {
    if (!isDraggingCamera) {
      return undefined;
    }

    const handleMouseMove = (event: MouseEvent) => {
      const frameRect = frameRef.current?.getBoundingClientRect();

      if (!frameRect) {
        return;
      }

      const minLeft = RECORDING_RANGE_CAMERA_MARGIN;
      const minTop = RECORDING_RANGE_CAMERA_MARGIN;
      const maxLeft =
        frameRect.width -
        RECORDING_RANGE_CAMERA_SIZE -
        RECORDING_RANGE_CAMERA_MARGIN;
      const maxTop =
        frameRect.height -
        RECORDING_RANGE_CAMERA_SIZE -
        RECORDING_RANGE_CAMERA_MARGIN;
      const nextLeft = Math.min(
        Math.max(event.clientX - frameRect.left - dragOffset.x, minLeft),
        maxLeft,
      );
      const nextTop = Math.min(
        Math.max(event.clientY - frameRect.top - dragOffset.y, minTop),
        maxTop,
      );

      onCameraPositionChange?.({
        x: maxLeft === minLeft ? 0 : (nextLeft - minLeft) / (maxLeft - minLeft),
        y: maxTop === minTop ? 0 : (nextTop - minTop) / (maxTop - minTop),
      });
    };

    const handleMouseUp = () => {
      setIsDraggingCamera(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragOffset.x, dragOffset.y, isDraggingCamera, onCameraPositionChange]);

  return (
    <section
      className="recording-range-preview"
      role="dialog"
      aria-modal="true"
      aria-label="确认录制范围"
    >
      <div
        ref={frameRef}
        className="recording-range-frame"
        aria-label="录制内容范围"
        style={
          {
            '--recording-frame-ratio': `${canvasSize.width} / ${canvasSize.height}`,
          } as CSSProperties
        }
      >
        <span className="recording-range-corner recording-range-corner-top-left" />
        <span className="recording-range-corner recording-range-corner-top-right" />
        <span className="recording-range-corner recording-range-corner-bottom-left" />
        <span className="recording-range-corner recording-range-corner-bottom-right" />
        <span className="recording-range-label">最终视频内容范围</span>
        {cameraStream && cameraPosition ? (
          <button
            className="recording-range-camera"
            type="button"
            aria-label="录制范围内摄像头预览"
            style={{
              left: `calc(${cameraPosition.x * 100}% - ${
                cameraPosition.x *
                (RECORDING_RANGE_CAMERA_SIZE + RECORDING_RANGE_CAMERA_MARGIN)
              }px)`,
              top: `calc(${cameraPosition.y * 100}% - ${
                cameraPosition.y *
                (RECORDING_RANGE_CAMERA_SIZE + RECORDING_RANGE_CAMERA_MARGIN)
              }px)`,
              cursor: isDraggingCamera ? 'grabbing' : 'grab',
            }}
            onMouseDown={handleCameraMouseDown}
          >
            <video
              ref={videoRef}
              className="recording-range-camera-video"
              autoPlay
              muted
              playsInline
              aria-hidden="true"
            />
          </button>
        ) : null}
      </div>
      <div className="recording-range-actions">
        <button
          className="recording-range-secondary"
          type="button"
          onClick={onCancel}
        >
          取消
        </button>
        <button
          className="recording-range-primary"
          type="button"
          onClick={onConfirm}
        >
          开始录制
        </button>
      </div>
    </section>
  );
}

export default RecordingRangePreview;
