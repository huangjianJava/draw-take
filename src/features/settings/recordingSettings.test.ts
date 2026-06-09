import { describe, expect, it, vi } from 'vitest';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_RECORDING_SETTINGS,
  getRecordingCanvasSize,
  loadRecordingSettings,
  saveRecordingSettings,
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
});
