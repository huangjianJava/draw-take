import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RecordingCanvas from './RecordingCanvas';

vi.mock('@excalidraw/excalidraw', () => ({
  exportToCanvas: vi.fn(),
}));

describe('RecordingCanvas', () => {
  it('renders a hidden capture canvas and exposes it to the parent', async () => {
    const onCanvasReady = vi.fn();
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
        roundRect: vi.fn(),
        save: vi.fn(),
      } as unknown as CanvasRenderingContext2D);

    try {
      const { unmount } = render(
        <RecordingCanvas
          isRecording
          cameraStream={undefined}
          onCanvasReady={onCanvasReady}
        />,
      );

      const canvas = screen.getByLabelText('DrawTake 录制合成画布');

      await waitFor(() => {
        expect(onCanvasReady).toHaveBeenCalledWith(canvas);
      });
      expect(canvas).toHaveAttribute('width', '1280');
      expect(canvas).toHaveAttribute('height', '720');
      expect(canvas).toHaveAttribute('aria-hidden', 'true');
      expect(getContextSpy).toHaveBeenCalledWith('2d');
      expect(requestAnimationFrameSpy).toHaveBeenCalled();

      unmount();

      expect(cancelAnimationFrameSpy).toHaveBeenCalledWith(1);
    } finally {
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });

  it('uses the requested recording canvas size', async () => {
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
        roundRect: vi.fn(),
        save: vi.fn(),
      } as unknown as CanvasRenderingContext2D);

    try {
      const { unmount } = render(
        <RecordingCanvas
          isRecording
          canvasSize={{ width: 1080, height: 1440 }}
          onCanvasReady={vi.fn()}
        />,
      );

      const canvas = screen.getByLabelText('DrawTake 录制合成画布');

      expect(canvas).toHaveAttribute('width', '1080');
      expect(canvas).toHaveAttribute('height', '1440');

      unmount();
    } finally {
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });

  it('draws existing Excalidraw canvases into the recording canvas without stretching', async () => {
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.className = 'excalidraw__canvas static';
    sourceCanvas.width = 800;
    sourceCanvas.height = 600;
    document.body.append(sourceCanvas);

    const drawImage = vi.fn();
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        drawImage,
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
        roundRect: vi.fn(),
        save: vi.fn(),
      } as unknown as CanvasRenderingContext2D);

    try {
      const { unmount } = render(
        <RecordingCanvas isRecording onCanvasReady={vi.fn()} />,
      );

      expect(drawImage).toHaveBeenCalledWith(sourceCanvas, 160, 0, 960, 720);

      unmount();
    } finally {
      sourceCanvas.remove();
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });

  it('crops the Excalidraw canvas by the confirmed recording frame before drawing to the recording canvas', () => {
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.className = 'excalidraw__canvas interactive';
    sourceCanvas.width = 2000;
    sourceCanvas.height = 1000;
    document.body.append(sourceCanvas);

    const whiteboard = document.createElement('section');
    whiteboard.className = 'whiteboard-canvas';
    document.body.append(whiteboard);

    vi.spyOn(whiteboard, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 50,
      width: 1000,
      height: 500,
      right: 1100,
      bottom: 550,
      x: 100,
      y: 50,
      toJSON: vi.fn(),
    } as DOMRect);

    const drawImage = vi.fn();
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        drawImage,
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
        roundRect: vi.fn(),
        save: vi.fn(),
      } as unknown as CanvasRenderingContext2D);

    try {
      const { unmount } = render(
        <RecordingCanvas
          isRecording
          recordingFrameState={{
            position: { x: 350, y: 175 },
            scale: 0.5,
          }}
          canvasSize={{ width: 1000, height: 500 }}
          onCanvasReady={vi.fn()}
        />,
      );

      expect(drawImage).toHaveBeenCalledWith(
        sourceCanvas,
        500,
        250,
        1000,
        500,
        0,
        0,
        1000,
        500,
      );

      unmount();
    } finally {
      sourceCanvas.remove();
      whiteboard.remove();
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });

  it('draws active Excalidraw text editor content into the confirmed recording frame', () => {
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.className = 'excalidraw__canvas interactive';
    sourceCanvas.width = 2000;
    sourceCanvas.height = 1000;
    document.body.append(sourceCanvas);

    const whiteboard = document.createElement('section');
    whiteboard.className = 'whiteboard-canvas';
    document.body.append(whiteboard);

    vi.spyOn(whiteboard, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 50,
      width: 1000,
      height: 500,
      right: 1100,
      bottom: 550,
      x: 100,
      y: 50,
      toJSON: vi.fn(),
    } as DOMRect);

    const textEditor = document.createElement('textarea');
    textEditor.className = 'excalidraw-wysiwyg';
    textEditor.dataset.type = 'wysiwyg';
    textEditor.value = '测试文字';
    textEditor.style.color = 'rgb(30, 30, 30)';
    textEditor.style.font = '24px Virgil';
    document.body.append(textEditor);

    vi.spyOn(textEditor, 'getBoundingClientRect').mockReturnValue({
      left: 450,
      top: 200,
      width: 160,
      height: 40,
      right: 610,
      bottom: 240,
      x: 450,
      y: 200,
      toJSON: vi.fn(),
    } as DOMRect);

    const fillText = vi.fn();
    const scale = vi.fn();
    const translate = vi.fn();
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        fillText,
        restore: vi.fn(),
        roundRect: vi.fn(),
        save: vi.fn(),
        scale,
        translate,
      } as unknown as CanvasRenderingContext2D);

    try {
      const { unmount } = render(
        <RecordingCanvas
          isRecording
          recordingFrameState={{
            position: { x: 350, y: 175 },
            scale: 0.5,
          }}
          canvasSize={{ width: 1000, height: 500 }}
          onCanvasReady={vi.fn()}
        />,
      );

      expect(fillText).toHaveBeenCalledWith('测试文字', 0, 0);
      expect(translate).toHaveBeenCalledWith(200, 50);
      expect(scale).toHaveBeenCalledWith(2, 2);

      unmount();
    } finally {
      sourceCanvas.remove();
      whiteboard.remove();
      textEditor.remove();
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });

  it('draws the camera avatar using the product-sized recording layout', () => {
    const roundRect = vi.fn();
    const drawImage = vi.fn();
    const translate = vi.fn();
    const scale = vi.fn();
    const stream = {
      getTracks: vi.fn(() => []),
    } as unknown as MediaStream;
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        clip: vi.fn(),
        drawImage,
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
        roundRect,
        save: vi.fn(),
        scale,
        translate,
      } as unknown as CanvasRenderingContext2D);

    // Mock video element properties for object-fit: cover calculation
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(
      1920,
    );
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(
      1080,
    );

    try {
      const { unmount } = render(
        <RecordingCanvas
          isRecording
          cameraStream={stream}
          canvasSize={{ width: 1280, height: 720 }}
          onCanvasReady={vi.fn()}
        />,
      );

      // White border background (outer rounded rect)
      expect(roundRect).toHaveBeenCalledWith(26, 26, 156, 156, 18);
      // Inner clip rounded rect
      expect(roundRect).toHaveBeenCalledWith(32, 32, 144, 144, 12);
      expect(translate).toHaveBeenCalledWith(208, 0);
      expect(scale).toHaveBeenCalledWith(-1, 1);
      // 9-parameter drawImage with center crop (1920x1080 -> 1080x1080 crop)
      expect(drawImage).toHaveBeenCalledWith(
        expect.any(HTMLVideoElement),
        420, // sx = (1920 - 1080) / 2
        0, // sy = (1080 - 1080) / 2
        1080, // cropSize = min(1920, 1080)
        1080,
        32, // target x
        32, // target y
        144, // target width
        144, // target height
      );

      unmount();
    } finally {
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
      vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockRestore();
      vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockRestore();
    }
  });

  it('draws the camera avatar at the confirmed recording range position', () => {
    const drawImage = vi.fn();
    const translate = vi.fn();
    const scale = vi.fn();
    const stream = {
      getTracks: vi.fn(() => []),
    } as unknown as MediaStream;
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        clip: vi.fn(),
        drawImage,
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
        roundRect: vi.fn(),
        save: vi.fn(),
        scale,
        translate,
      } as unknown as CanvasRenderingContext2D);

    // Mock video element properties for object-fit: cover calculation
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(
      1920,
    );
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(
      1080,
    );

    try {
      const { unmount } = render(
        <RecordingCanvas
          isRecording
          cameraStream={stream}
          cameraOverlayPosition={{ x: 1, y: 1 }}
          canvasSize={{ width: 1280, height: 720 }}
          onCanvasReady={vi.fn()}
        />,
      );

      expect(translate).toHaveBeenCalledWith(2352, 0);
      expect(scale).toHaveBeenCalledWith(-1, 1);
      // 9-parameter drawImage with center crop (1920x1080 -> 1080x1080 crop)
      expect(drawImage).toHaveBeenCalledWith(
        expect.any(HTMLVideoElement),
        420, // sx = (1920 - 1080) / 2
        0, // sy = (1080 - 1080) / 2
        1080, // cropSize = min(1920, 1080)
        1080,
        1104, // target x
        544, // target y
        144, // target width
        144, // target height
      );

      unmount();
    } finally {
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
      vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockRestore();
      vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockRestore();
    }
  });

  it('draws the cursor highlight at the latest pointer position inside the whiteboard', () => {
    const arc = vi.fn();
    const whiteboard = document.createElement('section');
    whiteboard.className = 'whiteboard-canvas';
    Object.defineProperty(whiteboard, 'getBoundingClientRect', {
      value: () => ({
        left: 10,
        top: 20,
        width: 640,
        height: 360,
      }),
    });
    document.body.append(whiteboard);

    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        arc,
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
        roundRect: vi.fn(),
        save: vi.fn(),
      } as unknown as CanvasRenderingContext2D);

    try {
      const { rerender, unmount } = render(
        <RecordingCanvas isRecording onCanvasReady={vi.fn()} />,
      );

      const pointerMoveEvent =
        typeof PointerEvent === 'undefined'
          ? new MouseEvent('pointermove', {
              clientX: 170,
              clientY: 110,
            })
          : new PointerEvent('pointermove', {
              clientX: 170,
              clientY: 110,
            });
      whiteboard.dispatchEvent(pointerMoveEvent);
      rerender(<RecordingCanvas isRecording={false} onCanvasReady={vi.fn()} />);
      rerender(
        <RecordingCanvas
          isRecording
          onCanvasReady={vi.fn()}
          cameraStream={undefined}
        />,
      );

      unmount();

      expect(arc).toHaveBeenLastCalledWith(320, 180, 26, 0, Math.PI * 2);
    } finally {
      whiteboard.remove();
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });
});
