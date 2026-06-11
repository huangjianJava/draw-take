import { describe, it, expect, beforeEach } from 'vitest';
import { Mp4Muxer } from './Mp4Muxer';

describe('Mp4Muxer', () => {
  let muxer: Mp4Muxer;

  beforeEach(() => {
    muxer = new Mp4Muxer();
  });

  it('should initialize with options', () => {
    muxer.initialize({
      width: 1920,
      height: 1080,
      frameRate: 30,
      videoBitrate: 5_000_000,
      audioBitrate: 128_000,
    });
    expect(muxer.isInitialized()).toBe(true);
  });

  it('should add video track', () => {
    muxer.initialize({
      width: 1920,
      height: 1080,
      frameRate: 30,
      videoBitrate: 5_000_000,
      audioBitrate: 128_000,
    });
    const trackId = muxer.addVideoTrack({
      codec: 'avc1',
      width: 1920,
      height: 1080,
    });
    expect(trackId).toBeDefined();
    expect(trackId).toBeGreaterThan(0);
  });

  it('should add audio track', () => {
    muxer.initialize({
      width: 1920,
      height: 1080,
      frameRate: 30,
      videoBitrate: 5_000_000,
      audioBitrate: 128_000,
    });
    const trackId = muxer.addAudioTrack({
      codec: 'mp4a',
      samplerate: 48000,
      channelCount: 1,
    });
    expect(trackId).toBeDefined();
    expect(trackId).toBeGreaterThan(0);
  });
});