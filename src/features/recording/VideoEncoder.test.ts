// src/features/recording/VideoEncoder.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createVideoEncoder, detectEncoderCapabilities } from './VideoEncoder';
import { resetFFmpegLoader } from './ffmpeg/ffmpegLoader';

// Mock WebCodecs API detection
vi.stubGlobal('VideoEncoder', undefined);
vi.stubGlobal('AudioEncoder', undefined);

vi.mock('@ffmpeg/ffmpeg', () => ({
  FFmpeg: vi.fn(),
}));

vi.mock('@ffmpeg/core', () => ({
  default: {},
}));

describe('VideoEncoder strategy selector', () => {
  beforeEach(() => {
    resetFFmpegLoader();
    vi.clearAllMocks();
  });

  describe('detectEncoderCapabilities', () => {
    it('should detect WebCodecs unavailable', async () => {
      vi.stubGlobal('VideoEncoder', undefined);
      vi.stubGlobal('AudioEncoder', undefined);

      const capabilities = await detectEncoderCapabilities();
      expect(capabilities.primary).toBe('ffmpeg');
      expect(capabilities.fallback).toBe('ffmpeg');
    });

    it('should detect WebCodecs available', async () => {
      vi.stubGlobal('VideoEncoder', vi.fn());
      vi.stubGlobal('AudioEncoder', vi.fn());
      vi.stubGlobal('VideoEncoder', {
        isConfigSupported: vi.fn().mockResolvedValue({ supported: true }),
      });

      const capabilities = await detectEncoderCapabilities();
      expect(capabilities.primary).toBe('webcodecs');
    });
  });

  describe('createVideoEncoder', () => {
    it('should create FFmpegEncoder when WebCodecs unavailable', async () => {
      vi.stubGlobal('VideoEncoder', undefined);

      const encoder = await createVideoEncoder();
      expect(encoder.constructor.name).toBe('FFmpegEncoder');
    });
  });
});