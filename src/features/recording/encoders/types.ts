// src/features/recording/encoders/types.ts
/**
 * 编码器配置选项
 */
export type EncoderOptions = {
  /** 视频宽度（像素） */
  width: number;
  /** 视频高度（像素） */
  height: number;
  /** 帧率（fps） */
  frameRate: number;
  /** 视频码率（bps） */
  videoBitrate: number;
  /** 音频码率（bps） */
  audioBitrate: number;
};

/**
 * 编码器接口
 * 所有编码器实现必须遵循此接口
 */
export type VideoEncoderInterface = {
  /** 初始化编码器 */
  init(options: EncoderOptions): Promise<void>;

  /** 添加一帧画面 */
  addFrame(canvas: HTMLCanvasElement): void;

  /** 添加音频数据 */
  addAudioData?(audioData: AudioData): void;

  /** 完成编码，返回 MP4 Blob */
  finalize(): Promise<Blob>;

  /** 清理资源 */
  dispose(): void;
};

/**
 * 编码器类型标识
 */
export type EncoderType = 'webcodecs' | 'ffmpeg' | 'webm';

/**
 * 编码器能力检测结果
 */
export type EncoderCapabilities = {
  primary: EncoderType;
  fallback: EncoderType;
  reason: string;
};

/**
 * 默认编码器选项（1080p 平衡画质）
 */
export const DEFAULT_ENCODER_OPTIONS: EncoderOptions = {
  width: 1920,
  height: 1080,
  frameRate: 30,
  videoBitrate: 5_000_000,
  audioBitrate: 128_000,
};