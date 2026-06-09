# 录制范围框可拖动和等比例缩放实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现录制范围框的拖动和等比例缩放功能，摄像头预览始终保持在框内并跟随框移动。

**Architecture:** 创建 useRecordingFrame hook 管理框的位置和缩放状态，RecordingRangePreview 组件负责渲染和交互，样式调整为支持动态定位。

**Tech Stack:** React 18, TypeScript, Vitest, Testing Library

---

## 文件结构

**新增文件：**

- `src/hooks/useRecordingFrame.ts` — 管理框的位置和缩放状态
- `src/hooks/useRecordingFrame.test.ts` — hook 单元测试

**修改文件：**

- `src/components/RecordingRangePreview.tsx` — 使用 hook，添加框拖动和角标缩放交互
- `src/components/RecordingRangePreview.test.tsx` — 新增组件测试
- `src/styles/global.css` — 调整框和角标样式
- `src/App.tsx` — 添加 onFrameStateChange prop

---

### Task 1: 创建 useRecordingFrame hook

**Files:**

- Create: `src/hooks/useRecordingFrame.ts`

- [ ] **Step 1: 创建 useRecordingFrame hook 文件**

创建 `src/hooks/useRecordingFrame.ts`，实现框的位置和缩放状态管理：

```typescript
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RecordingCanvasSize } from '../features/settings/recordingSettings';

type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export type RecordingFrameState = {
  position: { x: number; y: number };
  scale: number;
};

interface UseRecordingFrameOptions {
  canvasSize: RecordingCanvasSize;
  initialScale?: number;
  minScale?: number;
  maxScale?: number;
  boundaryPadding?: number;
}

const DEFAULT_MIN_SCALE = 0.5;
const DEFAULT_MAX_SCALE = 2.0;
const DEFAULT_BOUNDARY_PADDING = 24;

function calculateInitialScale(
  canvasSize: RecordingCanvasSize,
  boundaryPadding: number,
): number {
  const maxWidth = window.innerWidth - boundaryPadding * 2;
  const maxHeight = window.innerHeight - boundaryPadding * 2;
  const scaleX = maxWidth / canvasSize.width;
  const scaleY = maxHeight / canvasSize.height;
  return Math.min(scaleX, scaleY, 1.0);
}

function calculateInitialPosition(
  canvasSize: RecordingCanvasSize,
  scale: number,
): { x: number; y: number } {
  const frameWidth = canvasSize.width * scale;
  const frameHeight = canvasSize.height * scale;
  return {
    x: (window.innerWidth - frameWidth) / 2,
    y: (window.innerHeight - frameHeight) / 2,
  };
}

export function useRecordingFrame({
  canvasSize,
  initialScale,
  minScale = DEFAULT_MIN_SCALE,
  maxScale = DEFAULT_MAX_SCALE,
  boundaryPadding = DEFAULT_BOUNDARY_PADDING,
}: UseRecordingFrameOptions) {
  const computedInitialScale =
    initialScale ?? calculateInitialScale(canvasSize, boundaryPadding);
  const clampedInitialScale = Math.max(
    minScale,
    Math.min(maxScale, computedInitialScale),
  );

  const [frameState, setFrameState] = useState<RecordingFrameState>(() => ({
    position: calculateInitialPosition(canvasSize, clampedInitialScale),
    scale: clampedInitialScale,
  }));

  const [isDraggingFrame, setIsDraggingFrame] = useState(false);
  const [isResizingFrame, setIsResizingFrame] = useState(false);
  const [activeCorner, setActiveCorner] = useState<Corner | null>(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const startScaleRef = useRef(0);
  const startPositionRef = useRef({ x: 0, y: 0 });
  const startMouseRef = useRef({ x: 0, y: 0 });

  const clampPosition = useCallback(
    (
      position: { x: number; y: number },
      scale: number,
    ): { x: number; y: number } => {
      const frameWidth = canvasSize.width * scale;
      const frameHeight = canvasSize.height * scale;
      const maxX = window.innerWidth - frameWidth - boundaryPadding;
      const maxY = window.innerHeight - frameHeight - boundaryPadding;
      return {
        x: Math.max(boundaryPadding, Math.min(position.x, maxX)),
        y: Math.max(boundaryPadding, Math.min(position.y, maxY)),
      };
    },
    [canvasSize, boundaryPadding],
  );

  const handleFrameDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    dragOffsetRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    setIsDraggingFrame(true);
  }, []);

  const handleCornerDragStart = useCallback(
    (corner: Corner, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      startScaleRef.current = frameState.scale;
      startPositionRef.current = frameState.position;
      startMouseRef.current = { x: e.clientX, y: e.clientY };
      setActiveCorner(corner);
      setIsResizingFrame(true);
    },
    [frameState],
  );

  // 框拖动逻辑
  useEffect(() => {
    if (!isDraggingFrame) return undefined;

    const handleMouseMove = (e: MouseEvent) => {
      const newPosition = {
        x: e.clientX - dragOffsetRef.current.x,
        y: e.clientY - dragOffsetRef.current.y,
      };
      setFrameState((prev) => ({
        ...prev,
        position: clampPosition(newPosition, prev.scale),
      }));
    };

    const handleMouseUp = () => {
      setIsDraggingFrame(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [isDraggingFrame, clampPosition]);

  // 角标缩放逻辑
  useEffect(() => {
    if (!isResizingFrame || !activeCorner) return undefined;

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - startMouseRef.current.x;
      const deltaY = e.clientY - startMouseRef.current.y;

      // 根据角标位置计算缩放方向
      const scaleDirectionX = activeCorner.includes('right') ? 1 : -1;
      const scaleDirectionY = activeCorner.includes('bottom') ? 1 : -1;

      // 使用较大的变化方向作为缩放依据（等比例）
      const frameWidth = canvasSize.width * startScaleRef.current;
      const frameHeight = canvasSize.height * startScaleRef.current;
      const deltaScaleX = (deltaX * scaleDirectionX) / frameWidth;
      const deltaScaleY = (deltaY * scaleDirectionY) / frameHeight;
      const deltaScale = Math.max(deltaScaleX, deltaScaleY);

      const newScale = Math.max(
        minScale,
        Math.min(maxScale, startScaleRef.current + deltaScale),
      );

      // 计算新位置（保持角标不动）
      let newX = startPositionRef.current.x;
      let newY = startPositionRef.current.y;

      if (activeCorner.includes('left')) {
        newX =
          startPositionRef.current.x + frameWidth - canvasSize.width * newScale;
      }
      if (activeCorner.includes('top')) {
        newY =
          startPositionRef.current.y +
          frameHeight -
          canvasSize.height * newScale;
      }

      setFrameState({
        position: clampPosition({ x: newX, y: newY }, newScale),
        scale: newScale,
      });
    };

    const handleMouseUp = () => {
      setIsResizingFrame(false);
      setActiveCorner(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.userSelect = 'none';

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
    };
  }, [
    isResizingFrame,
    activeCorner,
    canvasSize,
    minScale,
    maxScale,
    clampPosition,
  ]);

  const resetFrame = useCallback(() => {
    const scale = Math.max(
      minScale,
      Math.min(maxScale, calculateInitialScale(canvasSize, boundaryPadding)),
    );
    setFrameState({
      position: calculateInitialPosition(canvasSize, scale),
      scale,
    });
  }, [canvasSize, minScale, maxScale, boundaryPadding]);

  return {
    frameState,
    isDraggingFrame,
    isResizingFrame,
    handleFrameDragStart,
    handleCornerDragStart,
    resetFrame,
  };
}
```

- [ ] **Step 2: 提交 hook 文件**

```bash
git add src/hooks/useRecordingFrame.ts
git commit -m "feat: add useRecordingFrame hook for frame position and scale management"
```

---

### Task 2: 创建 useRecordingFrame hook 测试

**Files:**

- Create: `src/hooks/useRecordingFrame.test.ts`

- [ ] **Step 1: 创建 hook 测试文件**

创建 `src/hooks/useRecordingFrame.test.ts`：

```typescript
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRecordingFrame } from './useRecordingFrame';

const DEFAULT_CANVAS_SIZE = { width: 1280, height: 720 };

describe('useRecordingFrame', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      innerWidth: 1920,
      innerHeight: 1080,
    });
  });

  it('initializes with centered position and scale that fits the screen', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    expect(result.current.frameState.scale).toBe(1);
    expect(result.current.frameState.position.x).toBe(
      (1920 - DEFAULT_CANVAS_SIZE.width) / 2,
    );
    expect(result.current.frameState.position.y).toBe(
      (1080 - DEFAULT_CANVAS_SIZE.height) / 2,
    );
  });

  it('calculates initial scale to fit screen when canvas is larger than screen', () => {
    vi.stubGlobal('window', {
      innerWidth: 800,
      innerHeight: 600,
    });

    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    // Scale should fit within screen
    const frameWidth =
      DEFAULT_CANVAS_SIZE.width * result.current.frameState.scale;
    const frameHeight =
      DEFAULT_CANVAS_SIZE.height * result.current.frameState.scale;
    expect(frameWidth).toBeLessThanOrEqual(800 - 48);
    expect(frameHeight).toBeLessThanOrEqual(600 - 48);
  });

  it('updates position when dragging the frame', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    const mockEvent = {
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      clientX: 320,
      clientY: 180,
      currentTarget: {
        getBoundingClientRect: () => ({
          left: 320,
          top: 180,
          width: 1280,
          height: 720,
        }),
      },
    } as unknown as React.MouseEvent;

    act(() => {
      result.current.handleFrameDragStart(mockEvent);
    });

    expect(result.current.isDraggingFrame).toBe(true);

    act(() => {
      document.dispatchEvent(
        new MouseEvent('mousemove', { clientX: 400, clientY: 200 }),
      );
    });

    // Position should have changed
    expect(result.current.frameState.position.x).not.toBe(320);

    act(() => {
      document.dispatchEvent(new MouseEvent('mouseup'));
    });

    expect(result.current.isDraggingFrame).toBe(false);
  });

  it('constrains frame position within screen boundaries', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({
        canvasSize: DEFAULT_CANVAS_SIZE,
        boundaryPadding: 24,
      }),
    );

    const mockEvent = {
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      clientX: 320,
      clientY: 180,
      currentTarget: {
        getBoundingClientRect: () => ({
          left: 320,
          top: 180,
          width: 1280,
          height: 720,
        }),
      },
    } as unknown as React.MouseEvent;

    act(() => {
      result.current.handleFrameDragStart(mockEvent);
    });

    // Try to drag beyond left boundary
    act(() => {
      document.dispatchEvent(
        new MouseEvent('mousemove', { clientX: -100, clientY: 180 }),
      );
    });

    expect(result.current.frameState.position.x).toBeGreaterThanOrEqual(24);
  });

  it('updates scale when dragging corner handles', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    const mockEvent = {
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      clientX: 320 + 1280,
      clientY: 180 + 720,
    } as unknown as React.MouseEvent;

    act(() => {
      result.current.handleCornerDragStart('bottom-right', mockEvent);
    });

    expect(result.current.isResizingFrame).toBe(true);

    act(() => {
      document.dispatchEvent(
        new MouseEvent('mousemove', {
          clientX: 320 + 1280 + 100,
          clientY: 180 + 720 + 100,
        }),
      );
    });

    expect(result.current.frameState.scale).toBeGreaterThan(1);

    act(() => {
      document.dispatchEvent(new MouseEvent('mouseup'));
    });

    expect(result.current.isResizingFrame).toBe(false);
  });

  it('constrains scale within min and max bounds', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({
        canvasSize: DEFAULT_CANVAS_SIZE,
        minScale: 0.5,
        maxScale: 1.5,
      }),
    );

    // Start from a small scale and try to shrink further
    const mockEvent = {
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      clientX: 320,
      clientY: 180,
    } as unknown as React.MouseEvent;

    act(() => {
      result.current.handleCornerDragStart('top-left', mockEvent);
    });

    // Drag to shrink significantly
    act(() => {
      document.dispatchEvent(
        new MouseEvent('mousemove', { clientX: 320 + 500, clientY: 180 + 500 }),
      );
    });

    expect(result.current.frameState.scale).toBeGreaterThanOrEqual(0.5);

    act(() => {
      document.dispatchEvent(new MouseEvent('mouseup'));
    });
  });

  it('resetFrame restores initial centered position and scale', () => {
    const { result } = renderHook(() =>
      useRecordingFrame({ canvasSize: DEFAULT_CANVAS_SIZE }),
    );

    // First, modify the state by dragging
    const mockEvent = {
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      clientX: 320,
      clientY: 180,
      currentTarget: {
        getBoundingClientRect: () => ({
          left: 320,
          top: 180,
          width: 1280,
          height: 720,
        }),
      },
    } as unknown as React.MouseEvent;

    act(() => {
      result.current.handleFrameDragStart(mockEvent);
      document.dispatchEvent(
        new MouseEvent('mousemove', { clientX: 500, clientY: 300 }),
      );
      document.dispatchEvent(new MouseEvent('mouseup'));
    });

    const modifiedPosition = result.current.frameState.position;

    act(() => {
      result.current.resetFrame();
    });

    expect(result.current.frameState.position.x).not.toBe(modifiedPosition.x);
    expect(result.current.frameState.position.x).toBe(
      (1920 - DEFAULT_CANVAS_SIZE.width) / 2,
    );
  });
});
```

- [ ] **Step 2: 运行测试验证**

Run: `npm test -- src/hooks/useRecordingFrame.test.ts`

Expected: 所有测试通过

- [ ] **Step 3: 提交测试文件**

```bash
git add src/hooks/useRecordingFrame.test.ts
git commit -m "test: add unit tests for useRecordingFrame hook"
```

---

### Task 3: 更 RecordingRangePreview 组件

**Files:**

- Modify: `src/components/RecordingRangePreview.tsx`

- [ ] **Step 1: 更新 RecordingRangePreview 组件使用 useRecordingFrame hook**

修改 `src/components/RecordingRangePreview.tsx`，完整替换为：

```typescript
import {
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  useRecordingFrame,
  type RecordingFrameState,
} from '../hooks/useRecordingFrame';
import type { RecordingCameraOverlayPosition } from '../features/recording/recordingCameraOverlay';
import type { RecordingCanvasSize } from '../features/settings/recordingSettings';

type RecordingRangePreviewProps = {
  canvasSize: RecordingCanvasSize;
  cameraStream?: MediaStream;
  cameraPosition?: RecordingCameraOverlayPosition;
  onCameraPositionChange?: (position: RecordingCameraOverlayPosition) => void;
  onFrameStateChange?: (state: RecordingFrameState) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

const RECORDING_RANGE_CAMERA_SIZE = 144;
const RECORDING_RANGE_CAMERA_MARGIN = 32;

function RecordingRangePreview({
  canvasSize,
  cameraStream,
  cameraPosition,
  onCameraPositionChange,
  onFrameStateChange,
  onCancel,
  onConfirm,
}: RecordingRangePreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const {
    frameState,
    isDraggingFrame,
    isResizingFrame,
    handleFrameDragStart,
    handleCornerDragStart,
  } = useRecordingFrame({ canvasSize });

  // 摄像头拖动状态
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDraggingCamera, setIsDraggingCamera] = useState(false);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = cameraStream ?? null;
    }
  }, [cameraStream]);

  // 通知 App 层框状态变化
  useEffect(() => {
    onFrameStateChange?.(frameState);
  }, [frameState, onFrameStateChange]);

  const handleCameraMouseDown = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setDragOffset({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    setIsDraggingCamera(true);
  };

  const handleCornerMouseDown = (corner: Corner, event: ReactMouseEvent) => {
    handleCornerDragStart(corner, event);
  };

  const handleFrameMouseDown = (event: ReactMouseEvent) => {
    // 如果点击的是角标或摄像头，不处理框拖动
    const target = event.target as HTMLElement;
    if (
      target.classList.contains('recording-range-corner') ||
      target.classList.contains('recording-range-camera') ||
      target.closest('.recording-range-camera')
    ) {
      return;
    }
    handleFrameDragStart(event);
  };

  // 摄像头拖动逻辑
  useEffect(() => {
    if (!isDraggingCamera) return undefined;

    const handleMouseMove = (event: MouseEvent) => {
      const frameRect = frameRef.current?.getBoundingClientRect();
      if (!frameRect) return;

      const frameWidth = frameRect.width;
      const frameHeight = frameRect.height;

      const minLeft = RECORDING_RANGE_CAMERA_MARGIN;
      const minTop = RECORDING_RANGE_CAMERA_MARGIN;
      const maxLeft = frameWidth - RECORDING_RANGE_CAMERA_SIZE - RECORDING_RANGE_CAMERA_MARGIN;
      const maxTop = frameHeight - RECORDING_RANGE_CAMERA_SIZE - RECORDING_RANGE_CAMERA_MARGIN;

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
  }, [dragOffset, isDraggingCamera, onCameraPositionChange]);

  const frameWidth = canvasSize.width * frameState.scale;
  const frameHeight = canvasSize.height * frameState.scale;

  const corners: Corner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

  return (
    <section
      className="recording-range-preview"
      role="dialog"
      aria-modal="true"
      aria-label="确认录制范围"
    >
      <div
        ref={frameRef}
        className="recording-range-frame"
        aria-label="录制内容范围"
        style={
          {
            position: 'absolute',
            left: frameState.position.x,
            top: frameState.position.y,
            width: frameWidth,
            height: frameHeight,
            cursor: isDraggingFrame ? 'grabbing' : 'grab',
          } as CSSProperties
        }
        onMouseDown={handleFrameMouseDown}
      >
        {corners.map((corner) => (
          <span
            key={corner}
            className={`recording-range-corner recording-range-corner-${corner}`}
            onMouseDown={(e) => handleCornerMouseDown(corner, e)}
          />
        ))}
        <span className="recording-range-label">最终视频内容范围</span>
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
      </div>
      <div className="recording-range-actions">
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
    </section>
  );
}

export default RecordingRangePreview;
```

注意：需要在顶部添加 `useState` 导入。

- [ ] **Step 2: 修复导入**

在文件顶部添加缺少的 `useState` 导入：

```typescript
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react';
```

- [ ] **Step 3: 运行测试验证现有功能**

Run: `npm test -- src/components/RecordingRangePreview.test.tsx`

Expected: 测试可能需要更新以适应新结构

- [ ] **Step 4: 提交组件更新**

```bash
git add src/components/RecordingRangePreview.tsx
git commit -m "feat: integrate useRecordingFrame hook into RecordingRangePreview"
```

---

### Task 4: 更 RecordingRangePreview 测试

**Files:**

- Modify: `src/components/RecordingRangePreview.test.tsx`

- [ ] **Step 1: 更新测试文件适配新组件结构**

修改 `src/components/RecordingRangePreview.test.tsx`，添加框拖动和缩放测试：

```typescript
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecordingRangePreview from './RecordingRangePreview';
import type { RecordingCanvasSize } from '../features/settings/recordingSettings';

const DEFAULT_CANVAS_SIZE: RecordingCanvasSize = { width: 1280, height: 720 };

vi.stubGlobal('window', {
  innerWidth: 1920,
  innerHeight: 1080,
});

describe('RecordingRangePreview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the recording range frame with correct dimensions', () => {
    render(
      <RecordingRangePreview
        canvasSize={DEFAULT_CANVAS_SIZE}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    const frame = screen.getByRole('region', { name: '录制内容范围' });
    expect(frame).toBeInTheDocument();
    expect(frame).toHaveStyle({ width: 1280, height: 720 });
  });

  it('positions the frame centered on screen', () => {
    render(
      <RecordingRangePreview
        canvasSize={DEFAULT_CANVAS_SIZE}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    const frame = screen.getByRole('region', { name: '录制内容范围' });
    expect(frame).toHaveStyle({
      left: (1920 - 1280) / 2,
      top: (1080 - 720) / 2,
    });
  });

  it('moves the frame when dragging', () => {
    render(
      <RecordingRangePreview
        canvasSize={DEFAULT_CANVAS_SIZE}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    const frame = screen.getByRole('region', { name: '录制内容范围' });

    fireEvent.mouseDown(frame, { clientX: 320, clientY: 180 });
    fireEvent.mouseMove(document, { clientX: 400, clientY: 250 });
    fireEvent.mouseUp(document);

    expect(frame).not.toHaveStyle({ left: 320, top: 180 });
  });

  it('does not drag frame when clicking on camera preview', async () => {
    const cameraStream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;

    const onCameraPositionChange = vi.fn();

    render(
      <RecordingRangePreview
        canvasSize={DEFAULT_CANVAS_SIZE}
        cameraStream={cameraStream}
        cameraPosition={{ x: 0.5, y: 0.5 }}
        onCameraPositionChange={onCameraPositionChange}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    const cameraPreview = screen.getByLabelText('录制范围内摄像头预览');
    const initialFramePosition = screen.getByRole('region', { name: '录制内容范围' }).style.left;

    fireEvent.mouseDown(cameraPreview, { clientX: 640, clientY: 360 });
    fireEvent.mouseMove(document, { clientX: 700, clientY: 400 });
    fireEvent.mouseUp(document);

    // Frame position should not have changed
    expect(screen.getByRole('region', { name: '录制内容范围' }).style.left).toBe(initialFramePosition);
    // Camera position should have changed
    expect(onCameraPositionChange).toHaveBeenCalled();
  });

  it('scales the frame when dragging corner handles', () => {
    const onFrameStateChange = vi.fn();

    render(
      <RecordingRangePreview
        canvasSize={DEFAULT_CANVAS_SIZE}
        onFrameStateChange={onFrameStateChange}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    const bottomRightCorner = screen.getByRole('region', { name: '录制内容范围' }).querySelector(
      '.recording-range-corner-bottom-right',
    );

    expect(bottomRightCorner).toBeInTheDocument();

    fireEvent.mouseDown(bottomRightCorner!, { clientX: 1600, clientY: 900 });
    fireEvent.mouseMove(document, { clientX: 1700, clientY: 1000 });
    fireEvent.mouseUp(document);

    // Frame should be larger
    const frame = screen.getByRole('region', { name: '录制内容范围' });
    const newWidth = parseFloat(frame.style.width);
    expect(newWidth).toBeGreaterThan(1280);
  });

  it('keeps camera relative position unchanged when frame moves', async () => {
    const cameraStream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;

    const onCameraPositionChange = vi.fn();

    render(
      <RecordingRangePreview
        canvasSize={DEFAULT_CANVAS_SIZE}
        cameraStream={cameraStream}
        cameraPosition={{ x: 0.5, y: 0.5 }}
        onCameraPositionChange={onCameraPositionChange}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    const frame = screen.getByRole('region', { name: '录制内容范围' });

    // Drag frame
    fireEvent.mouseDown(frame, { clientX: 320, clientY: 180 });
    fireEvent.mouseMove(document, { clientX: 400, clientY: 250 });
    fireEvent.mouseUp(document);

    // Camera position should not have changed (relative position stays same)
    expect(onCameraPositionChange).not.toHaveBeenCalled();
  });

  it('calls onCancel when cancel button is clicked', () => {
    const onCancel = vi.fn();

    render(
      <RecordingRangePreview
        canvasSize={DEFAULT_CANVAS_SIZE}
        onCancel={onCancel}
        onConfirm={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '取消' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('calls onConfirm when confirm button is clicked', () => {
    const onConfirm = vi.fn();

    render(
      <RecordingRangePreview
        canvasSize={DEFAULT_CANVAS_SIZE}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: 运行测试验证**

Run: `npm test -- src/components/RecordingRangePreview.test.tsx`

Expected: 所有测试通过

- [ ] **Step 3: 提交测试更新**

```bash
git add src/components/RecordingRangePreview.test.tsx
git commit -m "test: update RecordingRangePreview tests for frame drag and scale"
```

---

### Task 5: 更样式文件

**Files:**

- Modify: `src/styles/global.css`

- [ ] **Step 1: 调整录制范围框样式**

修改 `src/styles/global.css` 中的 `.recording-range-frame` 和 `.recording-range-corner` 样式。

找到 `.recording-range-frame`（约第 526 行），修改为：

```css
.recording-range-frame {
  position: absolute;
  border: 2px solid #22c55e;
  background: rgba(255, 255, 255, 0.82);
  box-shadow:
    0 0 0 9999px rgba(17, 24, 39, 0.24),
    0 18px 60px rgba(15, 23, 42, 0.16);
  cursor: grab;
}
```

找到 `.recording-range-corner`（约第 542 行），添加 cursor 样式：

```css
.recording-range-corner {
  position: absolute;
  width: 14px;
  height: 14px;
  border: 2px solid #22c55e;
  border-radius: 4px;
  background: #ffffff;
  cursor: nwse-resize;
  pointer-events: auto;
}
```

为不同角标设置不同的 cursor：

```css
.recording-range-corner-top-left {
  top: -8px;
  left: -8px;
  cursor: nwse-resize;
}

.recording-range-corner-top-right {
  top: -8px;
  right: -8px;
  cursor: nesw-resize;
}

.recording-range-corner-bottom-left {
  bottom: -8px;
  left: -8px;
  cursor: nesw-resize;
}

.recording-range-corner-bottom-right {
  bottom: -8px;
  right: -8px;
  cursor: nwse-resize;
}
```

- [ ] **Step 2: 提交样式更新**

```bash
git add src/styles/global.css
git commit -m "style: update recording range frame styles for dynamic positioning"
```

---

### Task 6: 更 App.tsx 集成

**Files:**

- Modify: `src/App.tsx`

- [ ] **Step 1: 在 RecordingRangePreview 调用中添加 onFrameStateChange prop**

在 `src/App.tsx` 中找到 RecordingRangePreview 的渲染部分（约第 236-249 行），添加 `onFrameStateChange` prop：

首先添加 frameState 状态：

```typescript
const [recordingFrameState, setRecordingFrameState] = useState<
  RecordingFrameState | undefined
>();
```

需要导入 `RecordingFrameState` 类型：

```typescript
import type { RecordingFrameState } from './hooks/useRecordingFrame';
```

然后更新 RecordingRangePreview 渲染：

```tsx
{
  isRangePreviewOpen ? (
    <RecordingRangePreview
      canvasSize={recordingCanvasSize}
      cameraStream={
        recordingSettings.cameraEnabled &&
        mediaSession?.camera.status === 'ready'
          ? mediaSession.cameraStream
          : undefined
      }
      cameraPosition={recordingCameraOverlayPosition}
      onCameraPositionChange={setRecordingCameraOverlayPosition}
      onFrameStateChange={setRecordingFrameState}
      onCancel={handleCancelRangePreview}
      onConfirm={handleConfirmRangePreview}
    />
  ) : null;
}
```

- [ ] **Step 2: 运行测试验证**

Run: `npm test`

Expected: 所有测试通过

- [ ] **Step 3: 提交 App.tsx 更新**

```bash
git add src/App.tsx
git commit -m "feat: integrate RecordingFrameState into App for future recording use"
```

---

### Task 7: 最终验证

- [ ] **Step 1: 运行全量测试**

Run: `npm test`

Expected: 所有测试通过

- [ ] **Step 2: 运行 lint 检查**

Run: `npm run lint`

Expected: 无错误（可能有已存在的 warning）

- [ ] **Step 3: 运行格式检查**

Run: `npm run format:check`

Expected: 无错误

- [ ] **Step 4: 运行构建**

Run: `npm run build`

Expected: 构建成功

---

## 自检清单

**Spec 覆盖检查：**

- [x] 框可以拖动 → Task 3, Task 4
- [x] 框可通过角标等比例缩放 → Task 1, Task 3, Task 4
- [x] 摄像头始终在框内，相对位置不变 → Task 3, Task 4
- [x] 边界限制 → Task 1, Task 2
- [x] scale 限制 → Task 1, Task 2

**Placeholder 检查：**

- 无 TBD、TODO、fill in details 等占位符
- 所有代码步骤包含完整代码
- 所有命令包含预期输出说明

**类型一致性检查：**

- `RecordingFrameState` 在 Task 1 定义，Task 3/6 使用一致
- `Corner` 类型在 Task 1 和 Task 3 使用一致
- `RecordingCanvasSize` 类型与现有定义一致
