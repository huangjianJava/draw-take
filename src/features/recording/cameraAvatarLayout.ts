type RecordingCanvasSize = {
  width: number;
  height: number;
};

export type CameraAvatarLayout = {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  borderRadius: number;
  borderWidth: number;
};

const CAMERA_AVATAR_BORDER_RADIUS = 12;

const CAMERA_AVATAR_SIZE_RATIO = 0.2;
const CAMERA_AVATAR_MIN_DIAMETER = 128;
const CAMERA_AVATAR_MAX_DIAMETER = 160;
const CAMERA_AVATAR_MARGIN = 24;
const CAMERA_AVATAR_LARGE_MARGIN = 32;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function getCameraAvatarLayout(
  canvasSize: RecordingCanvasSize,
): CameraAvatarLayout {
  const shortSide = Math.min(canvasSize.width, canvasSize.height);
  const diameter = Math.round(
    clamp(
      shortSide * CAMERA_AVATAR_SIZE_RATIO,
      CAMERA_AVATAR_MIN_DIAMETER,
      CAMERA_AVATAR_MAX_DIAMETER,
    ),
  );
  const width = diameter;
  const height = diameter;
  const borderRadius = CAMERA_AVATAR_BORDER_RADIUS;
  const borderWidth = clamp(Math.round(diameter * 0.04), 5, 6);
  const margin =
    diameter > CAMERA_AVATAR_MIN_DIAMETER
      ? CAMERA_AVATAR_LARGE_MARGIN
      : CAMERA_AVATAR_MARGIN;
  const centerX = margin + width / 2;
  const centerY = margin + height / 2;

  return {
    centerX,
    centerY,
    width,
    height,
    borderRadius,
    borderWidth,
  };
}
