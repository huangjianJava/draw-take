// src/features/recording/ffmpeg/ffmpegLoader.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getFFmpegLoader, resetFFmpegLoader } from './ffmpegLoader';

// Mock ffmpeg.wasm
vi.mock('@ffmpeg/ffmpeg', () => ({
  FFmpeg: class MockFFmpeg {
    loaded = false;
    on = vi.fn();
    off = vi.fn();
    load = vi.fn().mockImplementation(async () => {
      this.loaded = true;
    });
  },
}));

vi.mock('@ffmpeg/core', () => ({
  default: {},
}));

describe('ffmpegLoader', () => {
  beforeEach(() => {
    resetFFmpegLoader();
  });

  it('should return loader instance', () => {
    const loader = getFFmpegLoader();
    expect(loader).toBeDefined();
  });

  it('should track loading state', () => {
    const loader = getFFmpegLoader();
    expect(loader.isLoading()).toBe(false);
  });

  it('should track loaded state', () => {
    const loader = getFFmpegLoader();
    expect(loader.isLoaded()).toBe(false);
  });

  it('should load ffmpeg successfully', async () => {
    const loader = getFFmpegLoader();
    const result = await loader.load();
    expect(result.success).toBe(true);
    expect(loader.isLoaded()).toBe(true);
  });
});