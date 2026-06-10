import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  useRecordingFrame,
  type RecordingFrameState,
} from '../hooks/useRecordingFrame';
import type { RecordingCameraOverlayPosition } from '../features/recording/recordingCameraOverlay';
import type {
  AspectRatioPreset,
  RecordingCanvasSize,
} from '../features/settings/recordingSettings';

type RecordingRangePreviewProps = {
  canvasSize: RecordingCanvasSize;
  aspectRatioPreset?: AspectRatioPreset;
  cameraStream?: MediaStream;
  cameraPosition?: RecordingCameraOverlayPosition;
  onCameraPositionChange?: (position: RecordingCameraOverlayPosition) => void;
  onFrameStateChange?: (state: RecordingFrameState) => void;
  isRecording?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

const RECORDING_RANGE_CAMERA_SIZE = 144;
const RECORDING_RANGE_CAMERA_MARGIN = 32;

type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

function RecordingRangePreview({
  canvasSize,
  aspectRatioPreset,
  cameraStream,
  cameraPosition,
  onCameraPositionChange,
  onFrameStateChange,
  isRecording = false,
  onCancel,
  onConfirm,
}: RecordingRangePreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDraggingCamera, setIsDraggingCamera] = useState(false);

  const {
    frameState,
    isDraggingFrame,
    handleFrameDragStart,
    handleCornerDragStart,
  } = useRecordingFrame({ canvasSize });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (cameraStream) {
      video.srcObject = cameraStream;
      // 确保视频开始播放（某些浏览器可能阻止 autoplay）
      const playPromise = video.play?.();
      if (playPromise) {
        playPromise.catch(() => {
          // autoplay 可能被浏览器阻止，忽略错误
        });
      }
    } else {
      video.srcObject = null;
    }
  }, [cameraStream]);

  // 通知 App 层框状态变化
  useEffect(() => {
    onFrameStateChange?.(frameState);
  }, [frameState, onFrameStateChange]);

  const handleCameraMouseDown = (event: ReactMouseEvent<HTMLButtonElement>) => {
    // 录制时不允许拖拽摄像头
    if (isRecording) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setDragOffset({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    setIsDraggingCamera(true);
  };

  const handleFrameMouseDown = (event: ReactMouseEvent) => {
    // 录制时不允许拖拽
    if (isRecording) return;
    const target = event.target as HTMLElement;
    if (
      target.classList.contains('recording-range-corner') ||
      target.classList.contains('recording-range-camera') ||
      target.closest('.recording-range-camera') ||
      target.closest('.recording-range-actions-inline')
    ) {
      return;
    }
    handleFrameDragStart(event);
  };

  const handleCornerMouseDown = (corner: Corner, event: ReactMouseEvent) => {
    // 录制时不允许缩放
    if (isRecording) return;
    handleCornerDragStart(corner, event);
  };

  // 摄像头拖动逻辑
  useEffect(() => {
    if (!isDraggingCamera) {
      return undefined;
    }

    const handleMouseMove = (event: MouseEvent) => {
      const frameRect = frameRef.current?.getBoundingClientRect();
      if (!frameRect) return;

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

  const frameWidth = canvasSize.width * frameState.scale;
  const frameHeight = canvasSize.height * frameState.scale;

  const corners: Corner[] = [
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ];

  // 构建规格标签
  const specLabel = aspectRatioPreset
    ? `${aspectRatioPreset.platformLabel} · ${aspectRatioPreset.ratioLabel} · ${aspectRatioPreset.width} x ${aspectRatioPreset.height}`
    : `${canvasSize.width} x ${canvasSize.height}`;

  return (
    <section
      className="recording-range-preview"
      role="dialog"
      aria-modal="true"
      aria-label="确认录制范围"
    >
      <div
        ref={frameRef}
        className={`recording-range-frame ${isRecording ? 'recording-range-frame-recording' : ''}`}
        aria-label="录制内容范围"
        style={
          {
            position: 'absolute',
            left: frameState.position.x,
            top: frameState.position.y,
            width: frameWidth,
            height: frameHeight,
            cursor: isRecording ? 'default' : isDraggingFrame ? 'grabbing' : 'grab',
          } as CSSProperties
        }
        onMouseDown={handleFrameMouseDown}
      >
        {!isRecording && corners.map((corner) => (
          <span
            key={corner}
            className={`recording-range-corner recording-range-corner-${corner}`}
            onMouseDown={(e) => handleCornerMouseDown(corner, e)}
          />
        ))}
        {/* 规格标签 - 显示平台、比例、尺寸 */}
        <span className="recording-range-spec-label">{specLabel}</span>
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
        {!isRecording && (
          <div className="recording-range-actions-inline">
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
        )}
      </div>
    </section>
  );
}

export default RecordingRangePreview;
