// src/features/recording/encoders/FFmpegEncoder.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FFmpegEncoder } from './FFmpegEncoder';
import type { EncoderOptions } from './types';
import { resetFFmpegLoader } from '../ffmpeg/ffmpegLoader';

// Mock ffmpeg.wasm
const mockFFmpeg = {
  loaded: true,
  on: vi.fn(),
  off: vi.fn(),
  load: vi.fn().mockResolvedValue(undefined),
  writeFile: vi.fn().mockResolvedValue(undefined),
  readFile: vi.fn().mockResolvedValue(new Uint8Array([0, 0, 0, 0])),
  exec: vi.fn().mockResolvedValue(undefined),
  deleteFile: vi.fn().mockResolvedValue(undefined),
};

vi.mock('@ffmpeg/ffmpeg', () => ({
  FFmpeg: vi.fn(() => mockFFmpeg),
}));

vi.mock('@ffmpeg/core', () => ({
  default: {},
}));

describe('FFmpegEncoder', () => {
  let encoder: FFmpegEncoder;
  const options: EncoderOptions = {
    width: 1920,
    height: 1080,
    frameRate: 30,
    videoBitrate: 5_000_000,
    audioBitrate: 128_000,
  };

  beforeEach(() => {
    resetFFmpegLoader();
    encoder = new FFmpegEncoder();
    vi.clearAllMocks();
  });

  afterEach(() => {
    encoder.dispose();
  });

  it('should initialize successfully', async () => {
    await encoder.init(options);
    expect(encoder.isInitialized()).toBe(true);
  });

  it('should track frame count', async () => {
    await encoder.init(options);

    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;

    encoder.addFrame(canvas);
    encoder.addFrame(canvas);
    encoder.addFrame(canvas);

    expect(encoder.getFrameCount()).toBe(3);
  });

  it('should dispose resources', async () => {
    await encoder.init(options);
    encoder.dispose();
    expect(encoder.isInitialized()).toBe(false);
  });
});