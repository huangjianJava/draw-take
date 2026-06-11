// src/features/recording/encoders/WebCodecsEncoder.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WebCodecsEncoder } from './WebCodecsEncoder';
import type { EncoderOptions } from './types';

// Mock WebCodecs API
const mockVideoEncoder = {
  encode: vi.fn(),
  flush: vi.fn().mockResolvedValue(undefined),
  close: vi.fn(),
  configure: vi.fn(),
  isConfigSupported: vi.fn().mockResolvedValue({ supported: true }),
};

const mockAudioEncoder = {
  encode: vi.fn(),
  flush: vi.fn().mockResolvedValue(undefined),
  close: vi.fn(),
  configure: vi.fn(),
  isConfigSupported: vi.fn().mockResolvedValue({ supported: true }),
};

vi.stubGlobal('VideoEncoder', vi.fn(() => mockVideoEncoder));
vi.stubGlobal('AudioEncoder', vi.fn(() => mockAudioEncoder));
vi.stubGlobal('VideoFrame', vi.fn((_canvas: HTMLCanvasElement) => ({
  close: vi.fn(),
})));
vi.stubGlobal('AudioData', vi.fn());

describe('WebCodecsEncoder', () => {
  let encoder: WebCodecsEncoder;
  const options: EncoderOptions = {
    width: 1920,
    height: 1080,
    frameRate: 30,
    videoBitrate: 5_000_000,
    audioBitrate: 128_000,
  };

  beforeEach(() => {
    encoder = new WebCodecsEncoder();
    vi.clearAllMocks();
  });

  afterEach(() => {
    encoder.dispose();
  });

  it('should initialize successfully', async () => {
    await encoder.init(options);
    expect(mockVideoEncoder.configure).toHaveBeenCalled();
  });

  it('should add frames', async () => {
    await encoder.init(options);

    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;

    encoder.addFrame(canvas);
    expect(mockVideoEncoder.encode).toHaveBeenCalled();
  });

  it('should dispose resources', async () => {
    await encoder.init(options);
    encoder.dispose();
    expect(mockVideoEncoder.close).toHaveBeenCalled();
  });
});