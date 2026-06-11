// src/features/recording/encoders/WebCodecsEncoder.ts
import type { VideoEncoderInterface, EncoderOptions } from './types';
import { Mp4Muxer } from '../muxers/Mp4Muxer';

type EncodedChunk = {
  data: Uint8Array;
  timestamp: number;
  duration: number;
  type: 'key' | 'delta';
};

export class WebCodecsEncoder implements VideoEncoderInterface {
  private options: EncoderOptions | null = null;
  private videoEncoder: VideoEncoder | null = null;
  private audioEncoder: AudioEncoder | null = null;
  private muxer: Mp4Muxer | null = null;
  private frameCount = 0;
  private videoChunks: EncodedChunk[] = [];
  private audioChunks: EncodedChunk[] = [];
  private initialized = false;

  async init(options: EncoderOptions): Promise<void> {
    this.options = options;

    // Initialize MP4 muxer
    this.muxer = new Mp4Muxer();
    this.muxer.initialize(options);

    // Add video track
    this.muxer.addVideoTrack({
      codec: 'avc1.42001E', // H.264 Baseline Profile
      width: options.width,
      height: options.height,
    });

    // Add audio track
    this.muxer.addAudioTrack({
      codec: 'mp4a.40.2', // AAC LC
      samplerate: 48000,
      channelCount: 1,
    });

    // Initialize video encoder
    this.videoEncoder = new VideoEncoder({
      output: (chunk: EncodedVideoChunk, _metadata: EncodedVideoChunkMetadata) => {
        this.handleEncodedVideoChunk(chunk);
      },
      error: (error: DOMException) => {
        console.error('VideoEncoder error:', error);
      },
    });

    this.videoEncoder.configure({
      codec: 'avc1.42001E',
      width: options.width,
      height: options.height,
      bitrate: options.videoBitrate,
      framerate: options.frameRate,
      hardwareAcceleration: 'prefer-hardware',
    });

    // Initialize audio encoder
    this.audioEncoder = new AudioEncoder({
      output: (chunk: EncodedAudioChunk) => {
        this.handleEncodedAudioChunk(chunk);
      },
      error: (error: DOMException) => {
        console.error('AudioEncoder error:', error);
      },
    });

    this.audioEncoder.configure({
      codec: 'mp4a.40.2',
      sampleRate: 48000,
      numberOfChannels: 1,
      bitrate: options.audioBitrate,
    });

    this.initialized = true;
  }

  private handleEncodedVideoChunk(chunk: EncodedVideoChunk): void {
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);

    this.videoChunks.push({
      data,
      timestamp: chunk.timestamp,
      duration: chunk.duration ?? 0,
      type: chunk.type,
    });
  }

  private handleEncodedAudioChunk(chunk: EncodedAudioChunk): void {
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);

    this.audioChunks.push({
      data,
      timestamp: chunk.timestamp,
      duration: chunk.duration ?? 0,
      type: 'key',
    });
  }

  addFrame(canvas: HTMLCanvasElement): void {
    if (!this.videoEncoder || !this.options) {
      throw new Error('Encoder not initialized');
    }

    const timestamp = this.frameCount * (1_000_000 / this.options.frameRate);
    const duration = 1_000_000 / this.options.frameRate;

    const videoFrame = new VideoFrame(canvas, {
      timestamp,
      duration,
    });

    const keyFrameEvery = this.options.frameRate * 2; // Key frame every 2 seconds
    const options = this.frameCount % keyFrameEvery === 0
      ? { keyFrame: true }
      : undefined;

    this.videoEncoder.encode(videoFrame, options);
    videoFrame.close();

    this.frameCount++;
  }

  addAudioData(audioData: AudioData): void {
    if (!this.audioEncoder) {
      throw new Error('Encoder not initialized');
    }

    this.audioEncoder.encode(audioData);
    audioData.close();
  }

  async finalize(): Promise<Blob> {
    if (!this.videoEncoder || !this.audioEncoder || !this.muxer) {
      throw new Error('Encoder not initialized');
    }

    // Flush encoders
    await this.videoEncoder.flush();
    await this.audioEncoder.flush();

    // Add video samples to muxer
    for (const chunk of this.videoChunks) {
      this.muxer.addSample(1, chunk.data, {
        duration: chunk.duration,
        cts: chunk.timestamp,
        dts: chunk.timestamp,
        is_sync: chunk.type === 'key',
      });
    }

    // Add audio samples to muxer
    for (const chunk of this.audioChunks) {
      this.muxer.addSample(2, chunk.data, {
        duration: chunk.duration,
        cts: chunk.timestamp,
        dts: chunk.timestamp,
        is_sync: true,
      });
    }

    // Finalize MP4
    const blob = this.muxer.finalize();

    return blob;
  }

  dispose(): void {
    this.videoEncoder?.close();
    this.audioEncoder?.close();
    this.muxer?.dispose();

    this.videoEncoder = null;
    this.audioEncoder = null;
    this.muxer = null;
    this.options = null;
    this.frameCount = 0;
    this.videoChunks = [];
    this.audioChunks = [];
    this.initialized = false;
  }
}