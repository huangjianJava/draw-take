import { describe, expect, it, vi } from 'vitest';
import { createVideoEncoder } from './VideoEncoder';
import { createRecordingSession } from './recordingSession';

// Mock the VideoEncoder module
vi.mock('./VideoEncoder', () => ({
  createVideoEncoder: vi.fn().mockRejectedValue(new Error('Encoder not available in test')),
}));

class FakeMediaRecorder extends EventTarget {
  static created: FakeMediaRecorder[] = [];

  readonly mimeType: string;
  readonly stream: MediaStream;
  state: RecordingState = 'inactive';
  ondataavailable: ((event: BlobEvent) => unknown) | null = null;
  onerror: ((event: Event) => unknown) | null = null;
  onstop: ((event: Event) => unknown) | null = null;
  startTimeslice: number | undefined;

  constructor(stream: MediaStream, options?: MediaRecorderOptions) {
    super();
    this.stream = stream;
    this.mimeType = options?.mimeType ?? '';
    FakeMediaRecorder.created.push(this);
  }

  start(timeslice?: number) {
    this.startTimeslice = timeslice;
    this.state = 'recording';
  }

  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({
      data: new Blob(['webm-data'], { type: this.mimeType }),
    } as BlobEvent);
    this.onstop?.(new Event('stop'));
  }

  static isTypeSupported(type: string) {
    return type === 'video/webm;codecs=vp9,opus';
  }
}

describe('createRecordingSession', () => {
  it('records a captured canvas stream with optional microphone tracks into a webm blob', async () => {
    const originalMediaRecorder = globalThis.MediaRecorder;
    globalThis.MediaRecorder =
      FakeMediaRecorder as unknown as typeof MediaRecorder;
    FakeMediaRecorder.created = [];

    const stopCanvasTrack = vi.fn();
    const stopMicrophoneTrack = vi.fn();
    const canvasTrack = {
      kind: 'video',
      stop: stopCanvasTrack,
    } as unknown as MediaStreamTrack;
    const microphoneTrack = {
      kind: 'audio',
      stop: stopMicrophoneTrack,
    } as unknown as MediaStreamTrack;
    const canvasStream = {
      getTracks: vi.fn(() => [canvasTrack]),
      addTrack: vi.fn(),
    } as unknown as MediaStream;
    const microphoneStream = {
      getAudioTracks: vi.fn(() => [microphoneTrack]),
    } as unknown as MediaStream;
    const canvas = {
      captureStream: vi.fn(() => canvasStream),
    } as unknown as HTMLCanvasElement;

    try {
      const session = createRecordingSession({
        canvas,
        microphoneStream,
      });

      await session.start();
      const blob = await session.stop();

      expect(canvas.captureStream).toHaveBeenCalledWith(30);
      expect(canvasStream.addTrack).toHaveBeenCalledWith(microphoneTrack);
      expect(FakeMediaRecorder.created[0].stream).toBe(canvasStream);
      expect(FakeMediaRecorder.created[0].mimeType).toBe(
        'video/webm;codecs=vp9,opus',
      );
      expect(FakeMediaRecorder.created[0].startTimeslice).toBe(1000);
      expect(blob.type).toBe('video/webm;codecs=vp9,opus');
      expect(blob.size).toBeGreaterThan(0);
      expect(stopCanvasTrack).toHaveBeenCalledTimes(1);
      expect(stopMicrophoneTrack).not.toHaveBeenCalled();
    } finally {
      globalThis.MediaRecorder = originalMediaRecorder;
    }
  });

  it('starts browser recording without waiting for the advanced encoder path', async () => {
    vi.mocked(createVideoEncoder).mockReturnValueOnce(
      new Promise(() => {}) as ReturnType<typeof createVideoEncoder>,
    );
    const originalMediaRecorder = globalThis.MediaRecorder;
    globalThis.MediaRecorder =
      FakeMediaRecorder as unknown as typeof MediaRecorder;
    FakeMediaRecorder.created = [];

    const canvas = {
      captureStream: vi.fn(() => ({
        getTracks: vi.fn(() => [{ kind: 'video', stop: vi.fn() }]),
        addTrack: vi.fn(),
      })),
    } as unknown as HTMLCanvasElement;

    try {
      const session = createRecordingSession({ canvas });

      await session.start();

      expect(FakeMediaRecorder.created[0].state).toBe('recording');
      expect(FakeMediaRecorder.created[0].startTimeslice).toBe(1000);
      expect(createVideoEncoder).not.toHaveBeenCalled();
    } finally {
      globalThis.MediaRecorder = originalMediaRecorder;
    }
  });

  it('throws a browser guidance error when MediaRecorder is unavailable', () => {
    const originalMediaRecorder = globalThis.MediaRecorder;
    globalThis.MediaRecorder = undefined as unknown as typeof MediaRecorder;

    try {
      expect(() =>
        createRecordingSession({
          canvas: document.createElement('canvas'),
        }),
      ).toThrow('当前浏览器不支持录制，请使用 Chrome 或 Edge 桌面版。');
    } finally {
      globalThis.MediaRecorder = originalMediaRecorder;
    }
  });

  it('rejects empty recordings so the app can ask the user to retry', async () => {
    class EmptyMediaRecorder extends FakeMediaRecorder {
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({
          data: new Blob([], { type: this.mimeType }),
        } as BlobEvent);
        this.onstop?.(new Event('stop'));
      }
    }

    const originalMediaRecorder = globalThis.MediaRecorder;
    globalThis.MediaRecorder =
      EmptyMediaRecorder as unknown as typeof MediaRecorder;

    const canvas = {
      captureStream: vi.fn(() => ({
        getTracks: vi.fn(() => [{ stop: vi.fn() }]),
        addTrack: vi.fn(),
      })),
    } as unknown as HTMLCanvasElement;

    try {
      const session = createRecordingSession({ canvas });

      await session.start();

      await expect(session.stop()).rejects.toThrow(
        '录制结果为空，请重新录制。',
      );
    } finally {
      globalThis.MediaRecorder = originalMediaRecorder;
    }
  });
});
