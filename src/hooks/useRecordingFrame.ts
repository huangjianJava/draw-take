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
