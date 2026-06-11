type Size = {
  width: number;
  height: number;
};

type SourceTargetSize = {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
};

type Rect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type DrawRect = {
  dx: number;
  dy: number;
  dWidth: number;
  dHeight: number;
};

export type CropRect = {
  sx: number;
  sy: number;
  sWidth: number;
  sHeight: number;
};

function roundRectValues<T extends Record<string, number>>(rect: T): T {
  return Object.fromEntries(
    Object.entries(rect).map(([key, value]) => [key, Math.round(value)]),
  ) as T;
}

export function getContainDrawRect({
  sourceWidth,
  sourceHeight,
  targetWidth,
  targetHeight,
}: SourceTargetSize): DrawRect {
  const scale = Math.min(
    targetWidth / sourceWidth,
    targetHeight / sourceHeight,
  );
  const dWidth = sourceWidth * scale;
  const dHeight = sourceHeight * scale;

  return roundRectValues({
    dx: (targetWidth - dWidth) / 2,
    dy: (targetHeight - dHeight) / 2,
    dWidth,
    dHeight,
  });
}

export function getCoverCropRect({
  sourceWidth,
  sourceHeight,
  targetWidth,
  targetHeight,
}: SourceTargetSize): CropRect {
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = targetWidth / targetHeight;

  if (sourceRatio > targetRatio) {
    const sWidth = sourceHeight * targetRatio;
    return roundRectValues({
      sx: (sourceWidth - sWidth) / 2,
      sy: 0,
      sWidth,
      sHeight: sourceHeight,
    });
  }

  const sHeight = sourceWidth / targetRatio;
  return roundRectValues({
    sx: 0,
    sy: (sourceHeight - sHeight) / 2,
    sWidth: sourceWidth,
    sHeight,
  });
}

export function mapViewportFrameToCanvasCrop({
  sourceCanvasWidth,
  sourceCanvasHeight,
  sourceViewportRect,
  frameRect,
}: {
  sourceCanvasWidth: number;
  sourceCanvasHeight: number;
  sourceViewportRect: Rect;
  frameRect: Rect;
}): CropRect {
  const scaleX = sourceCanvasWidth / sourceViewportRect.width;
  const scaleY = sourceCanvasHeight / sourceViewportRect.height;
  const sx = (frameRect.left - sourceViewportRect.left) * scaleX;
  const sy = (frameRect.top - sourceViewportRect.top) * scaleY;

  return roundRectValues({
    sx: Math.max(0, sx),
    sy: Math.max(0, sy),
    sWidth: Math.min(frameRect.width * scaleX, sourceCanvasWidth - sx),
    sHeight: Math.min(frameRect.height * scaleY, sourceCanvasHeight - sy),
  });
}

export function getCanvasSize(canvas: HTMLCanvasElement): Size {
  return {
    width: canvas.width,
    height: canvas.height,
  };
}
