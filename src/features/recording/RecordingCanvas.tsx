import { useEffect, useRef } from 'react';
import { exportToCanvas } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { RecordingFrameState } from '../../hooks/useRecordingFrame';
import { getCameraAvatarLayout } from './cameraAvatarLayout';
import {
  getRecordingCameraOverlayCanvasLayout,
  type RecordingCameraOverlayPosition,
} from './recordingCameraOverlay';
import {
  getContainDrawRect,
  mapViewportFrameToCanvasCrop,
} from './recordingFrameDrawing';

type RecordingCanvasProps = {
  isRecording: boolean;
  excalidrawAPI?: ExcalidrawImperativeAPI | null;
  cameraStream?: MediaStream;
  cameraOverlayPosition?: RecordingCameraOverlayPosition;
  cursorHighlightEnabled?: boolean;
  canvasSize?: RecordingCanvasSize;
  recordingFrameState?: RecordingFrameState;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
};

type CursorPosition = {
  x: number;
  y: number;
};

type ViewportRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type RecordingCanvasSize = {
  width: number;
  height: number;
};

const DEFAULT_CANVAS_SIZE: RecordingCanvasSize = {
  width: 1280,
  height: 720,
};

function getExcalidrawCanvases(targetCanvas: HTMLCanvasElement) {
  return Array.from(
    document.querySelectorAll<HTMLCanvasElement>(
      '.excalidraw__canvas.static, .excalidraw__canvas.interactive',
    ),
  ).filter((sourceCanvas) => sourceCanvas !== targetCanvas);
}

function drawRecordingFrameCrop({
  context,
  targetCanvas,
  recordingFrameState,
}: {
  context: CanvasRenderingContext2D;
  targetCanvas: HTMLCanvasElement;
  recordingFrameState: RecordingFrameState;
}): boolean {
  const whiteboard = document.querySelector<HTMLElement>('.whiteboard-canvas');
  const sourceCanvases = getExcalidrawCanvases(targetCanvas);

  if (!whiteboard || sourceCanvases.length === 0) {
    return false;
  }

  const sourceViewportRect = whiteboard.getBoundingClientRect();
  const frameRect = {
    left: recordingFrameState.position.x,
    top: recordingFrameState.position.y,
    width: targetCanvas.width * recordingFrameState.scale,
    height: targetCanvas.height * recordingFrameState.scale,
  };

  if (
    sourceViewportRect.width === 0 ||
    sourceViewportRect.height === 0 ||
    frameRect.width <= 0 ||
    frameRect.height <= 0
  ) {
    return false;
  }

  sourceCanvases.forEach((sourceCanvas) => {
    const cropRect = mapViewportFrameToCanvasCrop({
      sourceCanvasWidth: sourceCanvas.width,
      sourceCanvasHeight: sourceCanvas.height,
      sourceViewportRect,
      frameRect,
    });

    if (cropRect.sWidth <= 0 || cropRect.sHeight <= 0) {
      return;
    }

    context.drawImage(
      sourceCanvas,
      cropRect.sx,
      cropRect.sy,
      cropRect.sWidth,
      cropRect.sHeight,
      0,
      0,
      targetCanvas.width,
      targetCanvas.height,
    );
  });

  return true;
}

function drawContainCanvas(
  context: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
) {
  const drawRect = getContainDrawRect({
    sourceWidth: sourceCanvas.width,
    sourceHeight: sourceCanvas.height,
    targetWidth: targetCanvas.width,
    targetHeight: targetCanvas.height,
  });

  context.drawImage(
    sourceCanvas,
    drawRect.dx,
    drawRect.dy,
    drawRect.dWidth,
    drawRect.dHeight,
  );
}

function drawWhiteboardCanvases(
  context: CanvasRenderingContext2D,
  targetCanvas: HTMLCanvasElement,
) {
  const sourceCanvases = getExcalidrawCanvases(targetCanvas);

  sourceCanvases.forEach((sourceCanvas) => {
    drawContainCanvas(context, sourceCanvas, targetCanvas);
  });
}

function getFrameViewportRect(
  targetCanvas: HTMLCanvasElement,
  recordingFrameState: RecordingFrameState,
): ViewportRect {
  return {
    left: recordingFrameState.position.x,
    top: recordingFrameState.position.y,
    width: targetCanvas.width * recordingFrameState.scale,
    height: targetCanvas.height * recordingFrameState.scale,
  };
}

function getLineHeight(style: CSSStyleDeclaration, fontSize: number) {
  const lineHeight = Number.parseFloat(style.lineHeight);

  if (Number.isFinite(lineHeight)) {
    return lineHeight;
  }

  return fontSize * 1.2;
}

function drawActiveTextEditors({
  context,
  targetCanvas,
  recordingFrameState,
}: {
  context: CanvasRenderingContext2D;
  targetCanvas: HTMLCanvasElement;
  recordingFrameState?: RecordingFrameState;
}) {
  const whiteboard = document.querySelector<HTMLElement>('.whiteboard-canvas');

  if (!whiteboard) {
    return;
  }

  const whiteboardRect = whiteboard.getBoundingClientRect();
  const sourceRect = recordingFrameState
    ? getFrameViewportRect(targetCanvas, recordingFrameState)
    : whiteboardRect;

  if (sourceRect.width <= 0 || sourceRect.height <= 0) {
    return;
  }

  const targetRect = recordingFrameState
    ? { dx: 0, dy: 0, dWidth: targetCanvas.width, dHeight: targetCanvas.height }
    : getContainDrawRect({
        sourceWidth: whiteboardRect.width,
        sourceHeight: whiteboardRect.height,
        targetWidth: targetCanvas.width,
        targetHeight: targetCanvas.height,
      });

  const scaleX = targetRect.dWidth / sourceRect.width;
  const scaleY = targetRect.dHeight / sourceRect.height;
  const editors = Array.from(
    document.querySelectorAll<HTMLTextAreaElement>(
      '.excalidraw-wysiwyg[data-type="wysiwyg"]',
    ),
  );

  editors.forEach((editor) => {
    if (!editor.value || editor.hidden || editor.style.display === 'none') {
      return;
    }

    const editorRect = editor.getBoundingClientRect();

    if (editorRect.width <= 0 || editorRect.height <= 0) {
      return;
    }

    const style = window.getComputedStyle(editor);
    const fontSize = Number.parseFloat(style.fontSize) || 16;
    const lineHeight = getLineHeight(style, fontSize);
    const x = targetRect.dx + (editorRect.left - sourceRect.left) * scaleX;
    const y = targetRect.dy + (editorRect.top - sourceRect.top) * scaleY;

    context.save();
    context.translate(x, y);
    context.scale(scaleX, scaleY);
    context.globalAlpha = Number.parseFloat(style.opacity) || 1;
    context.fillStyle = style.color || '#1e1e1e';
    context.font =
      style.font ||
      `${style.fontStyle} ${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
    context.textAlign = style.textAlign as CanvasTextAlign;
    context.textBaseline = 'top';

    const textAlignOffset =
      style.textAlign === 'center'
        ? editorRect.width / 2
        : style.textAlign === 'right' || style.textAlign === 'end'
          ? editorRect.width
          : 0;

    editor.value.split('\n').forEach((line, index) => {
      context.fillText(line, textAlignOffset, index * lineHeight);
    });

    context.restore();
  });
}

function RecordingCanvas({
  isRecording,
  excalidrawAPI,
  cameraStream,
  cameraOverlayPosition,
  cursorHighlightEnabled = true, // 默认启用光标高亮
  canvasSize = DEFAULT_CANVAS_SIZE,
  recordingFrameState,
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
    const exportIntervalId = window.setInterval(exportWhiteboard, 100);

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

      const drewRecordingFrame = recordingFrameState
        ? drawRecordingFrameCrop({
            context,
            targetCanvas: canvas,
            recordingFrameState,
          })
        : false;

      if (!drewRecordingFrame) {
        // 使用导出的白板 canvas 或从 DOM 查找（后备方案）
        const whiteboardCanvas = whiteboardCanvasRef.current;
        if (whiteboardCanvas) {
          drawContainCanvas(context, whiteboardCanvas, canvas);
        } else {
          // 后备方案：从 DOM 查找 canvas（如果 excalidrawAPI 不可用）
          drawWhiteboardCanvases(context, canvas);
        }
      }

      drawActiveTextEditors({
        context,
        targetCanvas: canvas,
        recordingFrameState,
      });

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
    recordingFrameState,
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
