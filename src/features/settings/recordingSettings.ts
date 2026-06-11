export type AspectRatioPresetId =
  | 'youtube-16-9'
  | 'classic-4-3'
  | 'xiaohongshu-3-4'
  | 'douyin-9-16'
  | 'square-1-1'
  | 'custom';

export type AspectRatioPreset = {
  id: AspectRatioPresetId;
  ratioLabel: string;
  platformLabel: string;
  width: number;
  height: number;
};

export type ResolutionLevel = '1080p' | '720p' | '480p';
export type QualityLevel = 'high' | 'balanced' | 'low';

export type RecordingSettings = {
  aspectRatioPresetId: AspectRatioPresetId;
  customWidth: number;
  customHeight: number;
  cameraEnabled: boolean;
  cursorHighlightEnabled: boolean;
  resolution: ResolutionLevel;
  quality: QualityLevel;
};

export type RecordingCanvasSize = {
  width: number;
  height: number;
};

export type EncoderOptions = {
  width: number;
  height: number;
  frameRate: number;
  videoBitrate: number;
  audioBitrate: number;
};

export const RECORDING_SETTINGS_STORAGE_KEY = 'drawtake.recordingSettings';

export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  {
    id: 'youtube-16-9',
    ratioLabel: '16:9',
    platformLabel: 'YouTube',
    width: 1280,
    height: 720,
  },
  {
    id: 'classic-4-3',
    ratioLabel: '4:3',
    platformLabel: '经典',
    width: 1024,
    height: 768,
  },
  {
    id: 'xiaohongshu-3-4',
    ratioLabel: '3:4',
    platformLabel: '小红书',
    width: 1080,
    height: 1440,
  },
  {
    id: 'douyin-9-16',
    ratioLabel: '9:16',
    platformLabel: '抖音',
    width: 720,
    height: 1280,
  },
  {
    id: 'square-1-1',
    ratioLabel: '1:1',
    platformLabel: '正方形',
    width: 1080,
    height: 1080,
  },
  {
    id: 'custom',
    ratioLabel: 'Custom',
    platformLabel: '自定义',
    width: 1280,
    height: 720,
  },
];

export const RESOLUTION_LEVELS: ResolutionLevel[] = ['1080p', '720p', '480p'];
export const QUALITY_LEVELS: QualityLevel[] = ['high', 'balanced', 'low'];

export const RESOLUTION_MAP: Record<ResolutionLevel, { width: number; height: number }> = {
  '1080p': { width: 1920, height: 1080 },
  '720p': { width: 1280, height: 720 },
  '480p': { width: 854, height: 480 },
};

export const BITRATE_MAP: Record<ResolutionLevel, Record<QualityLevel, number>> = {
  '1080p': { high: 12_000_000, balanced: 5_000_000, low: 2_500_000 },
  '720p': { high: 6_000_000, balanced: 3_000_000, low: 1_500_000 },
  '480p': { high: 3_000_000, balanced: 1_500_000, low: 750_000 },
};

export const DEFAULT_RECORDING_SETTINGS: RecordingSettings = {
  aspectRatioPresetId: 'youtube-16-9',
  customWidth: 1280,
  customHeight: 720,
  cameraEnabled: false,
  cursorHighlightEnabled: true,
  resolution: '1080p',
  quality: 'balanced',
};

function isAspectRatioPresetId(value: unknown): value is AspectRatioPresetId {
  return ASPECT_RATIO_PRESETS.some((preset) => preset.id === value);
}

function isResolutionLevel(value: unknown): value is ResolutionLevel {
  return RESOLUTION_LEVELS.includes(value as ResolutionLevel);
}

function isQualityLevel(value: unknown): value is QualityLevel {
  return QUALITY_LEVELS.includes(value as QualityLevel);
}

function getBrowserStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

export function getRecordingCanvasSize(
  presetId: AspectRatioPresetId,
  settings: RecordingSettings = DEFAULT_RECORDING_SETTINGS,
): RecordingCanvasSize {
  if (presetId === 'custom') {
    return {
      width: settings.customWidth,
      height: settings.customHeight,
    };
  }

  const preset =
    ASPECT_RATIO_PRESETS.find((candidate) => candidate.id === presetId) ??
    ASPECT_RATIO_PRESETS[0];

  return {
    width: preset.width,
    height: preset.height,
  };
}

export function getEncoderOptions(
  resolution: ResolutionLevel,
  quality: QualityLevel,
): EncoderOptions {
  const dims = RESOLUTION_MAP[resolution];
  const bitrate = BITRATE_MAP[resolution][quality];

  return {
    width: dims.width,
    height: dims.height,
    frameRate: 30,
    videoBitrate: bitrate,
    audioBitrate: 128_000,
  };
}

export function loadRecordingSettings(
  storage: Storage | undefined = getBrowserStorage(),
): RecordingSettings {
  if (!storage) {
    return DEFAULT_RECORDING_SETTINGS;
  }

  try {
    const rawSettings = storage.getItem(RECORDING_SETTINGS_STORAGE_KEY);

    if (!rawSettings) {
      return DEFAULT_RECORDING_SETTINGS;
    }

    const parsed = JSON.parse(rawSettings) as Partial<RecordingSettings>;

    return {
      ...DEFAULT_RECORDING_SETTINGS,
      ...parsed,
      aspectRatioPresetId: isAspectRatioPresetId(parsed.aspectRatioPresetId)
        ? parsed.aspectRatioPresetId
        : DEFAULT_RECORDING_SETTINGS.aspectRatioPresetId,
      resolution: isResolutionLevel(parsed.resolution)
        ? parsed.resolution
        : DEFAULT_RECORDING_SETTINGS.resolution,
      quality: isQualityLevel(parsed.quality)
        ? parsed.quality
        : DEFAULT_RECORDING_SETTINGS.quality,
    };
  } catch {
    return DEFAULT_RECORDING_SETTINGS;
  }
}

export function saveRecordingSettings(
  settings: RecordingSettings,
  storage: Storage | undefined = getBrowserStorage(),
): void {
  storage?.setItem(RECORDING_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}
