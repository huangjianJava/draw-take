import { createFile, type ISOFile, type ArrayBufferLike } from 'mp4box';
import type { EncoderOptions } from '../encoders/types';

type VideoTrackConfig = {
  codec: string;
  width: number;
  height: number;
};

type AudioTrackConfig = {
  codec: string;
  samplerate: number;
  channelCount: number;
};

export class Mp4Muxer {
  private mp4boxfile: ISOFile | null = null;
  private options: EncoderOptions | null = null;
  private videoTrackId: number | null = null;
  private audioTrackId: number | null = null;
  private initialized = false;

  initialize(options: EncoderOptions): void {
    this.options = options;
    this.mp4boxfile = createFile();
    this.initialized = true;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  addVideoTrack(config: VideoTrackConfig): number {
    if (!this.mp4boxfile) {
      throw new Error('Mp4Muxer not initialized');
    }

    const track = this.mp4boxfile.addTrack({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      type: config.codec as any, // Video codec fourcc
      width: config.width,
      height: config.height,
      timescale: this.options!.frameRate,
      duration: 0, // Will be updated during finalization
    });

    this.videoTrackId = track;
    return track;
  }

  addAudioTrack(config: AudioTrackConfig): number {
    if (!this.mp4boxfile) {
      throw new Error('Mp4Muxer not initialized');
    }

    const track = this.mp4boxfile.addTrack({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      type: config.codec as any, // Audio codec fourcc
      samplerate: config.samplerate,
      channel_count: config.channelCount,
      timescale: config.samplerate,
      duration: 0,
    });

    this.audioTrackId = track;
    return track;
  }

  addSample(trackId: number, data: Uint8Array, options: {
    duration: number;
    cts?: number;
    dts?: number;
    is_sync?: boolean;
  }): void {
    if (!this.mp4boxfile) {
      throw new Error('Mp4Muxer not initialized');
    }

    const arrayBuffer = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength
    ) as ArrayBufferLike;

    (arrayBuffer as ArrayBuffer & { fileStart: number }).fileStart = 0;

    this.mp4boxfile.addSample(trackId, arrayBuffer, {
      duration: options.duration,
      cts: options.cts ?? 0,
      dts: options.dts ?? 0,
      is_sync: options.is_sync ?? true,
    });
  }

  finalize(): Blob {
    if (!this.mp4boxfile) {
      throw new Error('Mp4Muxer not initialized');
    }

    const buffers: Uint8Array[] = [];

    this.mp4boxfile.onData = (buffer: ArrayBuffer) => {
      buffers.push(new Uint8Array(buffer));
    };

    this.mp4boxfile.stop();

    const totalLength = buffers.reduce((sum, buf) => sum + buf.length, 0);
    const result = new Uint8Array(totalLength);
    let offset = 0;
    for (const buf of buffers) {
      result.set(buf, offset);
      offset += buf.length;
    }

    return new Blob([result], { type: 'video/mp4' });
  }

  dispose(): void {
    this.mp4boxfile = null;
    this.options = null;
    this.videoTrackId = null;
    this.audioTrackId = null;
    this.initialized = false;
  }
}