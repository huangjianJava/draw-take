import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION,
  getRecordingCameraOverlayCanvasLayout,
} from './recordingCameraOverlay';

describe('recordingCameraOverlay', () => {
  it('places the default camera overlay in the bottom-right of the recording canvas', () => {
    expect(
      getRecordingCameraOverlayCanvasLayout({
        canvasSize: { width: 1280, height: 720 },
        position: DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION,
      }),
    ).toEqual({
      centerX: 1176,
      centerY: 616,
      width: 144,
      height: 144,
      borderRadius: 12,
      borderWidth: 6,
    });
  });

  it('maps a top-left position into the recording canvas with a safe margin', () => {
    expect(
      getRecordingCameraOverlayCanvasLayout({
        canvasSize: { width: 1280, height: 720 },
        position: { x: 0, y: 0 },
      }),
    ).toEqual({
      centerX: 104,
      centerY: 104,
      width: 144,
      height: 144,
      borderRadius: 12,
      borderWidth: 6,
    });
  });

  it('clamps out-of-range positions into the recording canvas', () => {
    expect(
      getRecordingCameraOverlayCanvasLayout({
        canvasSize: { width: 720, height: 1280 },
        position: { x: 2, y: -1 },
      }),
    ).toEqual({
      centerX: 616,
      centerY: 104,
      width: 144,
      height: 144,
      borderRadius: 12,
      borderWidth: 6,
    });
  });
});
