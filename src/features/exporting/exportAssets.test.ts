import { describe, expect, it, vi } from 'vitest';
import { createCoverPng, createPublishText } from './exportAssets';

describe('exportAssets', () => {
  it('creates trimmed publish text from title and summary', () => {
    expect(
      createPublishText({
        title: '  DrawTake 演示  ',
        summary: '  一段白板录制。  ',
      }),
    ).toBe('DrawTake 演示\n\n一段白板录制。');
  });

  it('creates a PNG cover from whiteboard canvases with title and DrawTake brand', () => {
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.className = 'excalidraw__canvas static';
    document.body.append(sourceCanvas);

    const drawImage = vi.fn();
    const fillText = vi.fn();
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        drawImage,
        fillRect: vi.fn(),
        fillText,
      } as unknown as CanvasRenderingContext2D);
    const toDataUrlSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/png;base64,cover');

    try {
      expect(createCoverPng('DrawTake 白板演示')).toBe(
        'data:image/png;base64,cover',
      );
      expect(drawImage).toHaveBeenCalledWith(sourceCanvas, 0, 0, 1280, 720);
      expect(fillText).toHaveBeenCalledWith('DrawTake 白板演示', 104, 585, 680);
      expect(fillText).toHaveBeenCalledWith('DrawTake', 104, 620);
    } finally {
      sourceCanvas.remove();
      getContextSpy.mockRestore();
      toDataUrlSpy.mockRestore();
    }
  });
});
