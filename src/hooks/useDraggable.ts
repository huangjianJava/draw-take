import { useCallback, useEffect, useRef, useState } from 'react';

interface Position {
  x: number;
  y: number;
}

interface DraggableOptions {
  initialPosition?: Position;
  storageKey?: string;
  boundaryPadding?: number;
}

function getBrowserStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

export const useDraggable = ({
  initialPosition = { x: 0, y: 0 },
  storageKey,
  boundaryPadding = 20,
}: DraggableOptions = {}) => {
  const [position, setPosition] = useState<Position>(() => {
    const storage = getBrowserStorage();

    if (storageKey && storage) {
      const saved = storage.getItem(storageKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          return { ...initialPosition, ...parsed };
        } catch (e) {
          console.warn('Failed to parse stored position:', e);
        }
      }
    }
    return initialPosition;
  });

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<Position>({ x: 0, y: 0 });
  const draggingElementRef = useRef<HTMLElement | null>(null);

  // 保存位置到localStorage
  useEffect(() => {
    const storage = getBrowserStorage();

    if (storageKey && storage) {
      storage.setItem(storageKey, JSON.stringify(position));
    }
  }, [position, storageKey]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();

    // 获取元素的边界矩形
    const element = e.currentTarget as HTMLElement;
    const rect = element.getBoundingClientRect();
    draggingElementRef.current = element;

    // 计算鼠标相对于元素的位置偏移
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    setDragOffset({ x: offsetX, y: offsetY });
    setIsDragging(true);
  }, []);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;

      // 获取窗口尺寸
      const windowWidth = window.innerWidth;
      const windowHeight = window.innerHeight;
      const elementRect = draggingElementRef.current?.getBoundingClientRect();
      const elementWidth = elementRect?.width ?? 0;
      const elementHeight = elementRect?.height ?? 0;

      // 计算新位置，考虑边界限制
      let newX = e.clientX - dragOffset.x;
      let newY = e.clientY - dragOffset.y;

      // 应用边界限制
      newX = Math.max(
        boundaryPadding,
        Math.min(newX, windowWidth - elementWidth - boundaryPadding),
      );
      newY = Math.max(
        boundaryPadding,
        Math.min(newY, windowHeight - elementHeight - boundaryPadding),
      );

      setPosition({ x: newX, y: newY });
    },
    [isDragging, dragOffset.x, dragOffset.y, boundaryPadding],
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    draggingElementRef.current = null;
  }, []);

  // 监听全局鼠标事件
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);

      // 临时禁用文本选择
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';

      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);

        // 恢复文本选择
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  return {
    position,
    isDragging,
    handlers: {
      onMouseDown: handleMouseDown,
    },
    setPosition, // 允许外部设置位置
  };
};
