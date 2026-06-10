import {
  type CameraAvatarLayout,
  getCameraAvatarLayout,
} from './cameraAvatarLayout';

type RecordingCanvasSize = {
  width: number;
  height: number;
};

export type RecordingCameraOverlayPosition = {
  x: number;
  y: number;
};

export const DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION: RecordingCameraOverlayPosition =
  {
    x: 1,
    y: 1,
  };

const RECORDING_CAMERA_OVERLAY_MARGIN = 32;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function getRecordingCameraOverlayCanvasLayout({
  canvasSize,
  position,
}: {
  canvasSize: RecordingCanvasSize;
  position: RecordingCameraOverlayPosition;
}): CameraAvatarLayout {
  const baseLayout = getCameraAvatarLayout(canvasSize);
  const maxLeft =
    canvasSize.width - baseLayout.width - RECORDING_CAMERA_OVERLAY_MARGIN;
  const maxTop =
    canvasSize.height - baseLayout.height - RECORDING_CAMERA_OVERLAY_MARGIN;
  const minLeft = RECORDING_CAMERA_OVERLAY_MARGIN;
  const minTop = RECORDING_CAMERA_OVERLAY_MARGIN;
  const normalizedX = clamp(position.x, 0, 1);
  const normalizedY = clamp(position.y, 0, 1);
  const left = minLeft + (maxLeft - minLeft) * normalizedX;
  const top = minTop + (maxTop - minTop) * normalizedY;

  return {
    ...baseLayout,
    centerX: Math.round(left + baseLayout.width / 2),
    centerY: Math.round(top + baseLayout.height / 2),
  };
}
