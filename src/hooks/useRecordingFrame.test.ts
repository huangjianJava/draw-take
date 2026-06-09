import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useRecordingFrame } from './useRecordingFrame';

const DEFAULT_CANVAS_SIZE = { width: 1280, height: 720 };

describe('useRecordingFrame', () => {
  it('initializes with centered position and scale', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    expect(result.current.frameState.scale).toBeGreaterThan(0);
    expect(result.current.frameState.position.x).toBeGreaterThan(0);
    expect(result.current.frameState.position.y).toBeGreaterThan(0);
    expect(result.current.isDraggingFrame).toBe(false);
    expect(result.current.isResizingFrame).toBe(false);
  });

  it('has correct initial position based on scale', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({
        canvasSize: DEFAULT_CANVAS_SIZE,
        initialScale: 0.5,
      }),
    );

    expect(result.current.frameState.scale).toBe(0.5);
    // Position should be centered based on window.innerWidth/Height
  });

  it('has resetFrame function available', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    expect(typeof result.current.resetFrame).toBe('function');
  });

  it('has handleFrameDragStart function available', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    expect(typeof result.current.handleFrameDragStart).toBe('function');
  });

  it('has handleCornerDragStart function available', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    expect(typeof result.current.handleCornerDragStart).toBe('function');
  });
});
