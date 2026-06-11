import { describe, expect, it, vi } from 'vitest';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_RECORDING_SETTINGS,
  getRecordingCanvasSize,
  loadRecordingSettings,
  saveRecordingSettings,
  RESOLUTION_LEVELS,
  QUALITY_LEVELS,
  RESOLUTION_MAP,
  BITRATE_MAP,
  getEncoderOptions,
  type ResolutionLevel,
  type QualityLevel,
} from './recordingSettings';

describe('recordingSettings', () => {
  it('defines platform aspect ratio presets for common publishing channels', () => {
    expect(ASPECT_RATIO_PRESETS.map((preset) => preset.id)).toEqual([
      'youtube-16-9',
      'classic-4-3',
      'xiaohongshu-3-4',
      'douyin-9-16',
      'square-1-1',
      'custom',
    ]);
    expect(getRecordingCanvasSize('douyin-9-16')).toEqual({
      width: 720,
      height: 1280,
    });
    expect(getRecordingCanvasSize('xiaohongshu-3-4')).toEqual({
      width: 1080,
      height: 1440,
    });
    expect(getRecordingCanvasSize('square-1-1')).toEqual({
      width: 1080,
      height: 1080,
    });
  });

  it('loads defaults when storage is empty or unavailable', () => {
    expect(loadRecordingSettings(undefined)).toEqual(
      DEFAULT_RECORDING_SETTINGS,
    );
  });

  it('merges saved settings with defaults and ignores invalid JSON', () => {
    const storage = {
      getItem: vi
        .fn()
        .mockReturnValueOnce(
          JSON.stringify({
            aspectRatioPresetId: 'xiaohongshu-3-4',
            cursorHighlightEnabled: false,
          }),
        )
        .mockReturnValueOnce('{bad json'),
      setItem: vi.fn(),
    } as unknown as Storage;

    expect(loadRecordingSettings(storage)).toEqual({
      ...DEFAULT_RECORDING_SETTINGS,
      aspectRatioPresetId: 'xiaohongshu-3-4',
      cursorHighlightEnabled: false,
    });
    expect(loadRecordingSettings(storage)).toEqual(DEFAULT_RECORDING_SETTINGS);
  });

  it('saves settings as JSON', () => {
    const storage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
    } as unknown as Storage;

    saveRecordingSettings(
      {
        ...DEFAULT_RECORDING_SETTINGS,
        aspectRatioPresetId: 'douyin-9-16',
      },
      storage,
    );

    expect(storage.setItem).toHaveBeenCalledWith(
      'drawtake.recordingSettings',
      JSON.stringify({
        ...DEFAULT_RECORDING_SETTINGS,
        aspectRatioPresetId: 'douyin-9-16',
      }),
    );
  });

  describe('resolution and quality types', () => {
    it('should have valid resolution levels', () => {
      expect(RESOLUTION_LEVELS).toContain('1080p');
      expect(RESOLUTION_LEVELS).toContain('720p');
      expect(RESOLUTION_LEVELS).toContain('480p');
    });

    it('should have valid quality levels', () => {
      expect(QUALITY_LEVELS).toContain('high');
      expect(QUALITY_LEVELS).toContain('balanced');
      expect(QUALITY_LEVELS).toContain('low');
    });
  });

  describe('RESOLUTION_MAP', () => {
    it('should map 1080p to correct dimensions', () => {
      expect(RESOLUTION_MAP['1080p']).toEqual({ width: 1920, height: 1080 });
    });

    it('should map 720p to correct dimensions', () => {
      expect(RESOLUTION_MAP['720p']).toEqual({ width: 1280, height: 720 });
    });
  });

  describe('BITRATE_MAP', () => {
    it('should return correct bitrate for 1080p balanced', () => {
      expect(BITRATE_MAP['1080p'].balanced).toBe(5_000_000);
    });

    it('should return correct bitrate for 720p high', () => {
      expect(BITRATE_MAP['720p'].high).toBe(6_000_000);
    });
  });

  describe('getEncoderOptions', () => {
    it('should return encoder options for resolution and quality', () => {
      const options = getEncoderOptions('1080p', 'balanced');
      expect(options.width).toBe(1920);
      expect(options.height).toBe(1080);
      expect(options.videoBitrate).toBe(5_000_000);
      expect(options.frameRate).toBe(30);
      expect(options.audioBitrate).toBe(128_000);
    });
  });
});
