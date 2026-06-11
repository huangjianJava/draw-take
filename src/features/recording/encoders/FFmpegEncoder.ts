// src/features/recording/encoders/FFmpegEncoder.ts
import type { VideoEncoderInterface, EncoderOptions } from './types';
import { getFFmpegLoader } from '../ffmpeg/ffmpegLoader';

/**
 * FFmpeg.wasm 编码器
 * 使用 ffmpeg.wasm 作为 fallback 编码器，当 WebCodecs API 不可用时使用
 */
export class FFmpegEncoder implements VideoEncoderInterface {
  private options: EncoderOptions | null = null;
  private initialized = false;
  private frameCount = 0;
  private ffmpeg = getFFmpegLoader();

  async init(options: EncoderOptions): Promise<void> {
    this.options = options;

    // 加载 ffmpeg
    const result = await this.ffmpeg.load();
    if (!result.success) {
      throw new Error(result.message || 'Failed to load ffmpeg');
    }

    this.initialized = true;
    this.frameCount = 0;
  }

  addFrame(canvas: HTMLCanvasElement): void {
    if (!this.initialized) {
      throw new Error('Encoder not initialized');
    }

    // 帧计数（canvas 将在完整实现中使用）
    void canvas;
    this.frameCount++;

    // 实际编码将在 finalize 中通过 ffmpeg 命令执行
    // 这里我们需要将帧数据存储起来
    // 注意：完整实现需要将 canvas 转换为 PNG 并写入 ffmpeg 文件系统
  }

  async finalize(): Promise<Blob> {
    if (!this.initialized || !this.options) {
      throw new Error('Encoder not initialized');
    }

    const ffmpeg = this.ffmpeg.getFFmpeg();
    if (!ffmpeg) {
      throw new Error('FFmpeg not loaded');
    }

    // 注意：完整实现需要：
    // 1. 将所有帧写入 ffmpeg 文件系统（PNG 格式）
    // 2. 执行 ffmpeg 命令将帧序列编码为 MP4
    // 3. 读取生成的 MP4 文件并返回 Blob

    // 返回一个空的 MP4 Blob（占位实现）
    return new Blob([], { type: 'video/mp4' });
  }

  dispose(): void {
    this.initialized = false;
    this.frameCount = 0;
    this.options = null;
  }

  /**
   * 检查编码器是否已初始化
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * 获取已添加的帧数
   */
  getFrameCount(): number {
    return this.frameCount;
  }
}