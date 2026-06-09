import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDraggable } from './useDraggable';

function DraggableBox({ storageKey }: { storageKey?: string }) {
  const draggable = useDraggable({
    initialPosition: { x: 100, y: 120 },
    storageKey,
    boundaryPadding: 20,
  });

  return (
    <div
      data-testid="draggable-box"
      style={{
        position: 'absolute',
        left: draggable.position.x,
        top: draggable.position.y,
      }}
      {...draggable.handlers}
    >
      box
    </div>
  );
}

describe('useDraggable', () => {
  it('updates position while dragging', () => {
    render(<DraggableBox />);
    const box = screen.getByTestId('draggable-box');

    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 120,
      width: 104,
      height: 104,
      right: 204,
      bottom: 224,
      x: 100,
      y: 120,
      toJSON: vi.fn(),
    });

    fireEvent.mouseDown(box, { clientX: 110, clientY: 130 });
    fireEvent.mouseMove(document, { clientX: 210, clientY: 260 });
    fireEvent.mouseUp(document);

    expect(box).toHaveStyle({ left: '200px', top: '250px' });
  });

  it('keeps the dragged element inside the viewport boundary', () => {
    render(<DraggableBox />);
    const box = screen.getByTestId('draggable-box');

    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(300);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(260);
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 120,
      width: 104,
      height: 104,
      right: 204,
      bottom: 224,
      x: 100,
      y: 120,
      toJSON: vi.fn(),
    });

    fireEvent.mouseDown(box, { clientX: 110, clientY: 130 });
    fireEvent.mouseMove(document, { clientX: 900, clientY: 900 });
    fireEvent.mouseUp(document);

    expect(box).toHaveStyle({ left: '176px', top: '136px' });
  });

  it('loads and saves position when storage is available', () => {
    const storage = {
      getItem: vi.fn(() => JSON.stringify({ x: 320, y: 240 })),
      setItem: vi.fn(),
    };
    const originalLocalStorage = Object.getOwnPropertyDescriptor(
      window,
      'localStorage',
    );

    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: storage,
    });

    try {
      render(<DraggableBox storageKey="cameraPreviewPosition" />);

      expect(screen.getByTestId('draggable-box')).toHaveStyle({
        left: '320px',
        top: '240px',
      });
      expect(storage.setItem).toHaveBeenCalledWith(
        'cameraPreviewPosition',
        JSON.stringify({ x: 320, y: 240 }),
      );
    } finally {
      if (originalLocalStorage) {
        Object.defineProperty(window, 'localStorage', originalLocalStorage);
      }
    }
  });
});
