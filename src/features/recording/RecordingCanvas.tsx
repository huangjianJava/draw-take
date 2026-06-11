import { useEffect, useRef } from 'react';
import { exportToCanvas } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import { getCameraAvatarLayout } from './cameraAvatarLayout';
import {
  getRecordingCameraOverlayCanvasLayout,
  type RecordingCameraOverlayPosition,
} from './recordingCameraOverlay';

type RecordingCanvasProps = {
  isRecording: boolean;
  excalidrawAPI?: ExcalidrawImperativeAPI | null;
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
  excalidrawAPI,
  cameraStream,
  cameraOverlayPosition,
  cursorHighlightEnabled = true, // 默认启用光标高亮
  canvasSize = DEFAULT_CANVAS_SIZE,
  onCanvasReady,
}: RecordingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cursorPositionRef = useRef<CursorPosition | null>(null);
  const whiteboardCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    onCanvasReady(canvasRef.current);

    return () => {
      onCanvasReady(null);
    };
  }, [onCanvasReady]);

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

  // 定期从 Excalidraw API 导出白板内容
  useEffect(() => {
    if (!isRecording || !excalidrawAPI) {
      return undefined;
    }

    let exportIntervalId: number;

    const exportWhiteboard = async () => {
      try {
        const elements = excalidrawAPI.getSceneElements();
        const appState = excalidrawAPI.getAppState();
        const files = excalidrawAPI.getFiles();

        const exportedCanvas = await exportToCanvas({
          elements,
          appState,
          files,
          maxWidthOrHeight: Math.max(canvasSize.width, canvasSize.height),
        });

        whiteboardCanvasRef.current = exportedCanvas;
      } catch (error) {
        console.error('Failed to export whiteboard canvas:', error);
      }
    };

    // 立即导出一次
    exportWhiteboard();

    // 每100ms导出一次（足够频繁以捕捉快速绘制）
    exportIntervalId = window.setInterval(exportWhiteboard, 100);

    return () => {
      window.clearInterval(exportIntervalId);
    };
  }, [isRecording, excalidrawAPI, canvasSize]);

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

      // 使用导出的白板 canvas 或从 DOM 查找（后备方案）
      const whiteboardCanvas = whiteboardCanvasRef.current;
      if (whiteboardCanvas) {
        context.drawImage(
          whiteboardCanvas,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      } else {
        // 后备方案：从 DOM 查找 canvas（如果 excalidrawAPI 不可用）
        drawWhiteboardCanvases(context, canvas);
      }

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

        // 实现类似 object-fit: cover 的裁剪逻辑
        const video = videoRef.current;
        const vw = video.videoWidth;
        const vh = video.videoHeight;

        if (vw > 0 && vh > 0) {
          // 从视频帧中心裁剪正方形区域，保持宽高比
          const cropSize = Math.min(vw, vh);
          const sx = (vw - cropSize) / 2;
          const sy = (vh - cropSize) / 2;

          context.save();
          context.translate(cameraLayout.centerX * 2, 0);
          context.scale(-1, 1);
          context.drawImage(
            video,
            sx,
            sy,
            cropSize,
            cropSize,
            cameraLayout.centerX - cameraLayout.width / 2,
            cameraLayout.centerY - cameraLayout.height / 2,
            cameraLayout.width,
            cameraLayout.height,
          );
          context.restore();
        }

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
