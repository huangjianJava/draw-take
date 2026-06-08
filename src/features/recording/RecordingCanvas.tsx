import { useEffect, useRef } from 'react';

type RecordingCanvasProps = {
  isRecording: boolean;
  cameraStream?: MediaStream;
  cursorHighlightEnabled?: boolean;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
};

type CursorPosition = {
  x: number;
  y: number;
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
  cursorHighlightEnabled = true, // 默认启用光标高亮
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
        context.save();
        context.beginPath();
        context.arc(
          canvas.width - 110,
          canvas.height - 110,
          72,
          0,
          Math.PI * 2,
        );
        context.clip();
        context.drawImage(
          videoRef.current,
          canvas.width - 182,
          canvas.height - 182,
          144,
          144,
        );
        context.restore();
      }

      animationFrameId = window.requestAnimationFrame(drawFrame);
    };

    drawFrame();

    return () => {
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [cameraStream, isRecording, cursorHighlightEnabled]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="recording-canvas"
        width={1280}
        height={720}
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
