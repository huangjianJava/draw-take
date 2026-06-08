import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RecordingCanvas from './RecordingCanvas';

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
        arc: vi.fn(),
        beginPath: vi.fn(),
        clip: vi.fn(),
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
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

  it('draws existing Excalidraw canvases into the recording canvas', async () => {
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.className = 'excalidraw__canvas static';
    sourceCanvas.width = 800;
    sourceCanvas.height = 450;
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
        arc: vi.fn(),
        beginPath: vi.fn(),
        clip: vi.fn(),
        clearRect: vi.fn(),
        drawImage,
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
        save: vi.fn(),
      } as unknown as CanvasRenderingContext2D);

    try {
      const { unmount } = render(
        <RecordingCanvas isRecording onCanvasReady={vi.fn()} />,
      );

      expect(drawImage).toHaveBeenCalledWith(sourceCanvas, 0, 0, 1280, 720);

      unmount();
    } finally {
      sourceCanvas.remove();
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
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
        clip: vi.fn(),
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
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
