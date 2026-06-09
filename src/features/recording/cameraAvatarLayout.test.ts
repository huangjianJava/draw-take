import { describe, expect, it } from 'vitest';
import { getCameraAvatarLayout } from './cameraAvatarLayout';

describe('cameraAvatarLayout', () => {
  it('uses a 144px avatar for a 1280x720 YouTube canvas', () => {
    expect(getCameraAvatarLayout({ width: 1280, height: 720 })).toEqual({
      centerX: 104,
      centerY: 104,
      radius: 72,
      diameter: 144,
      borderWidth: 6,
    });
  });

  it('uses a 144px avatar for a 720x1280 vertical canvas', () => {
    expect(getCameraAvatarLayout({ width: 720, height: 1280 })).toEqual({
      centerX: 104,
      centerY: 104,
      radius: 72,
      diameter: 144,
      borderWidth: 6,
    });
  });

  it('caps the avatar at 160px for square and taller social canvases', () => {
    expect(getCameraAvatarLayout({ width: 1080, height: 1080 })).toEqual({
      centerX: 112,
      centerY: 112,
      radius: 80,
      diameter: 160,
      borderWidth: 6,
    });

    expect(getCameraAvatarLayout({ width: 1080, height: 1440 })).toEqual({
      centerX: 112,
      centerY: 112,
      radius: 80,
      diameter: 160,
      borderWidth: 6,
    });
  });

  it('keeps very small custom canvases usable with the minimum avatar size', () => {
    expect(getCameraAvatarLayout({ width: 480, height: 270 })).toEqual({
      centerX: 88,
      centerY: 88,
      radius: 64,
      diameter: 128,
      borderWidth: 5,
    });
  });
});
