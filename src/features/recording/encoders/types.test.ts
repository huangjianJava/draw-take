// src/features/recording/encoders/types.test.ts
import { describe, it, expect } from 'vitest';
import type { EncoderOptions, VideoEncoderInterface } from './types';

describe('EncoderOptions type', () => {
  it('should accept valid encoder options', () => {
    const options: EncoderOptions = {
      width: 1920,
      height: 1080,
      frameRate: 30,
      videoBitrate: 5_000_000,
      audioBitrate: 128_000,
    };

    expect(options.width).toBe(1920);
    expect(options.height).toBe(1080);
    expect(options.frameRate).toBe(30);
    expect(options.videoBitrate).toBe(5_000_000);
    expect(options.audioBitrate).toBe(128_000);
  });
});