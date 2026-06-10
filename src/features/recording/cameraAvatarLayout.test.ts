import { describe, expect, it } from 'vitest';
import { getCameraAvatarLayout } from './cameraAvatarLayout';

describe('cameraAvatarLayout', () => {
  it('uses a 144px avatar for a 1280x720 YouTube canvas', () => {
    expect(getCameraAvatarLayout({ width: 1280, height: 720 })).toEqual({
      centerX: 104,
      centerY: 104,
      width: 144,
      height: 144,
      borderRadius: 12,
      borderWidth: 6,
    });
  });

  it('uses a 144px avatar for a 720x1280 vertical canvas', () => {
    expect(getCameraAvatarLayout({ width: 720, height: 1280 })).toEqual({
      centerX: 104,
      centerY: 104,
      width: 144,
      height: 144,
      borderRadius: 12,
      borderWidth: 6,
    });
  });

  it('caps the avatar at 160px for square and taller social canvases', () => {
    expect(getCameraAvatarLayout({ width: 1080, height: 1080 })).toEqual({
      centerX: 112,
      centerY: 112,
      width: 160,
      height: 160,
      borderRadius: 12,
      borderWidth: 6,
    });

    expect(getCameraAvatarLayout({ width: 1080, height: 1440 })).toEqual({
      centerX: 112,
      centerY: 112,
      width: 160,
      height: 160,
      borderRadius: 12,
      borderWidth: 6,
    });
  });

  it('keeps very small custom canvases usable with the minimum avatar size', () => {
    expect(getCameraAvatarLayout({ width: 480, height: 270 })).toEqual({
      centerX: 88,
      centerY: 88,
      width: 128,
      height: 128,
      borderRadius: 12,
      borderWidth: 5,
    });
  });
});
