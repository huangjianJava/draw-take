// src/features/recording/VideoEncoder.ts
import type { VideoEncoderInterface, EncoderOptions, EncoderCapabilities, EncoderType } from './encoders/types';
import { WebCodecsEncoder } from './encoders/WebCodecsEncoder';
import { FFmpegEncoder } from './encoders/FFmpegEncoder';

/**
 * 检测浏览器编码器能力
 */
export async function detectEncoderCapabilities(): Promise<EncoderCapabilities> {
  // 检测 WebCodecs API 是否存在
  const hasWebCodecs = typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined';

  if (!hasWebCodecs) {
    return {
      primary: 'ffmpeg',
      fallback: 'ffmpeg',
      reason: 'WebCodecs API 不存在',
    };
  }

  // 检测 H.264 编码支持
  try {
    const config = {
      codec: 'avc1.42001E', // H.264 Baseline Profile
      width: 1920,
      height: 1080,
      bitrate: 5_000_000,
      framerate: 30,
    };

    const supportResult = await VideoEncoder.isConfigSupported(config);

    if (supportResult.supported) {
      return {
        primary: 'webcodecs',
        fallback: 'ffmpeg',
        reason: '硬件加速可用',
      };
    }
  } catch {
    // isConfigSupported 可能抛出异常
  }

  return {
    primary: 'ffmpeg',
    fallback: 'ffmpeg',
    reason: 'WebCodecs 不支持 H.264 编码',
  };
}

/**
 * 创建视频编码器（根据浏览器能力自动选择策略）
 */
export async function createVideoEncoder(
  options?: EncoderOptions,
): Promise<VideoEncoderInterface> {
  const capabilities = await detectEncoderCapabilities();

  let encoder: VideoEncoderInterface;

  if (capabilities.primary === 'webcodecs') {
    encoder = new WebCodecsEncoder();
  } else {
    encoder = new FFmpegEncoder();
  }

  if (options) {
    await encoder.init(options);
  }

  return encoder;
}

/**
 * 获取当前推荐的编码器类型（用于 UI 提示）
 */
export async function getRecommendedEncoderType(): Promise<EncoderType> {
  const capabilities = await detectEncoderCapabilities();
  return capabilities.primary;
}