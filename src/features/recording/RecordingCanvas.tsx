import { useEffect, useRef } from 'react';
import { getCameraAvatarLayout } from './cameraAvatarLayout';
import {
  getRecordingCameraOverlayCanvasLayout,
  type RecordingCameraOverlayPosition,
} from './recordingCameraOverlay';

type RecordingCanvasProps = {
  isRecording: boolean;
  cameraStream?: MediaStream;
  cameraOverlayPosition?: RecordingCameraOverlayPosition;
  cursorHighlightEnabled?: boolean;
  canvasSize?: RecordingCanvasSize;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
};

type CursorPosition = {
  x: number;
  y: number;
};

type RecordingCanvasSize = {
  width: number;
  height: number;
};

const DEFAULT_CANVAS_SIZE: RecordingCanvasSize = {
  width: 1280,
  height: 720,
};

function drawWhiteboardCanvases(
  context: CanvasRenderingContext2D,
  targetCanvas: HTMLCanvasElement,
) {
  const sourceCanvases = Array.from(
    document.querySelectorAll<HTMLCanvasElement>(
      '.excalidraw__canvas.static, .excalidraw__canvas.interactive',
    ),
  ).filter((sourceCanvas) => sourceCanvas !== targetCanvas);

  sourceCanvases.forEach((sourceCanvas) => {
    context.drawImage(
      sourceCanvas,
      0,
      0,
      targetCanvas.width,
      targetCanvas.height,
    );
  });
}

function RecordingCanvas({
  isRecording,
  cameraStream,
  cameraOverlayPosition,
  cursorHighlightEnabled = true, // 默认启用光标高亮
  canvasSize = DEFAULT_CANVAS_SIZE,
  onCanvasReady,
}: RecordingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cursorPositionRef = useRef<CursorPosition | null>(null);

  useEffect(() => {
    onCanvasReady(canvasRef.current);

    return () => {
      onCanvasReady(null);
    };
  }, [onCanvasReady]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = cameraStream ?? null;
    }
  }, [cameraStream]);

  useEffect(() => {
    const whiteboard =
      document.querySelector<HTMLElement>('.whiteboard-canvas');

    if (!whiteboard || !canvasRef.current) {
      return undefined;
    }

    const canvas = canvasRef.current;

    const updateCursorPosition = (event: PointerEvent | MouseEvent) => {
      const rect = whiteboard.getBoundingClientRect();

      if (rect.width === 0 || rect.height === 0) {
        cursorPositionRef.current = null;
        return;
      }

      cursorPositionRef.current = {
        x: ((event.clientX - rect.left) / rect.width) * canvas.width,
        y: ((event.clientY - rect.top) / rect.height) * canvas.height,
      };
    };

    const clearCursorPosition = () => {
      cursorPositionRef.current = null;
    };

    whiteboard.addEventListener('pointermove', updateCursorPosition);
    whiteboard.addEventListener('pointerleave', clearCursorPosition);

    return () => {
      whiteboard.removeEventListener('pointermove', updateCursorPosition);
      whiteboard.removeEventListener('pointerleave', clearCursorPosition);
    };
  }, []);

  useEffect(() => {
    if (!isRecording || !canvasRef.current) {
      return undefined;
    }

    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context) {
      return undefined;
    }

    let animationFrameId = 0;

    const drawFrame = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      drawWhiteboardCanvases(context, canvas);
      const cursorPosition = cursorPositionRef.current;

      // 只有当光标高亮功能启用且存在光标位置时才绘制高亮
      if (cursorHighlightEnabled && cursorPosition) {
        context.fillStyle = 'rgba(220, 38, 38, 0.18)';
        context.beginPath();
        context.arc(cursorPosition.x, cursorPosition.y, 26, 0, Math.PI * 2);
        context.fill();
      }

      if (videoRef.current && cameraStream) {
        const cameraLayout = cameraOverlayPosition
          ? getRecordingCameraOverlayCanvasLayout({
              canvasSize,
              position: cameraOverlayPosition,
            })
          : getCameraAvatarLayout(canvasSize);

        context.save();

        const bw = cameraLayout.borderWidth;
        const outerRadius = cameraLayout.borderRadius + bw;

        // White border background
        context.beginPath();
        context.roundRect(
          cameraLayout.centerX - cameraLayout.width / 2 - bw,
          cameraLayout.centerY - cameraLayout.height / 2 - bw,
          cameraLayout.width + bw * 2,
          cameraLayout.height + bw * 2,
          outerRadius,
        );
        context.fillStyle = '#ffffff';
        context.fill();

        // Clip to rounded rectangle for camera feed
        context.beginPath();
        context.roundRect(
          cameraLayout.centerX - cameraLayout.width / 2,
          cameraLayout.centerY - cameraLayout.height / 2,
          cameraLayout.width,
          cameraLayout.height,
          cameraLayout.borderRadius,
        );
        context.clip();

        context.save();
        context.translate(cameraLayout.centerX * 2, 0);
        context.scale(-1, 1);
        context.drawImage(
          videoRef.current,
          cameraLayout.centerX - cameraLayout.width / 2,
          cameraLayout.centerY - cameraLayout.height / 2,
          cameraLayout.width,
          cameraLayout.height,
        );
        context.restore();

        context.restore();
      }

      animationFrameId = window.requestAnimationFrame(drawFrame);
    };

    drawFrame();

    return () => {
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [
    cameraStream,
    isRecording,
    cursorHighlightEnabled,
    canvasSize,
    cameraOverlayPosition,
  ]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="recording-canvas"
        width={canvasSize.width}
        height={canvasSize.height}
        aria-hidden="true"
        aria-label="DrawTake 录制合成画布"
      />
      <video
        ref={videoRef}
        className="recording-camera-source"
        autoPlay
        muted
        playsInline
        aria-hidden="true"
      />
    </>
  );
}

export default RecordingCanvas;
