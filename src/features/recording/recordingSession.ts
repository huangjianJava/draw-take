import { createVideoEncoder } from './VideoEncoder';
import type { EncoderOptions } from './encoders/types';

const PREFERRED_MIME_TYPES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

const TIMESLICE_MS = 1000;

type RecordingSessionOptions = {
  canvas: HTMLCanvasElement;
  microphoneStream?: MediaStream;
  frameRate?: number;
  encoderOptions?: EncoderOptions;
};

type RecordingSession = {
  start: () => Promise<void>;
  stop: () => Promise<Blob>;
};

function getSupportedWebmMimeType() {
  return (
    PREFERRED_MIME_TYPES.find((mimeType) =>
      MediaRecorder.isTypeSupported(mimeType),
    ) ?? ''
  );
}

function createBlobEventPromise(recorder: MediaRecorder, mimeType: string) {
  const chunks: Blob[] = [];

  return new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onerror = (event) => {
      reject(event);
    };

    recorder.onstop = () => {
      const blobType = mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: blobType });

      if (blob.size === 0) {
        reject(new Error('录制结果为空，请重新录制。'));
        return;
      }

      resolve(blob);
    };
  });
}

export function createRecordingSession({
  canvas,
  microphoneStream,
  frameRate = 30,
  encoderOptions,
}: RecordingSessionOptions): RecordingSession {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持录制，请使用 Chrome 或 Edge 桌面版。');
  }

  // 状态追踪
  let encoder: Awaited<ReturnType<typeof createVideoEncoder>> | null = null;
  let useFallback = false;
  let fallbackRecorder: MediaRecorder | null = null;
  let fallbackMimeType = '';
  let captureTracks: MediaStreamTrack[] = [];
  let recordingPromise: Promise<Blob> | null = null;
  let frameIntervalId: number | null = null;

  const initEncoder = async () => {
    try {
      encoder = await createVideoEncoder(encoderOptions);
    } catch {
      // Fallback to WebM
      useFallback = true;
      fallbackMimeType = getSupportedWebmMimeType();
      const stream = canvas.captureStream(frameRate);
      captureTracks = stream.getTracks();
      microphoneStream?.getAudioTracks().forEach((track) => {
        stream.addTrack(track);
      });
      fallbackRecorder = new MediaRecorder(
        stream,
        fallbackMimeType ? { mimeType: fallbackMimeType } : undefined,
      );
      recordingPromise = createBlobEventPromise(
        fallbackRecorder,
        fallbackMimeType,
      );
    }
  };

  return {
    async start() {
      await initEncoder();

      if (useFallback && fallbackRecorder) {
        fallbackRecorder.start(TIMESLICE_MS);
      } else if (encoder) {
        // 使用 requestAnimationFrame 定期抓取画面
        const drawFrame = () => {
          if (encoder) {
            encoder.addFrame(canvas);
          }
          frameIntervalId = window.requestAnimationFrame(drawFrame);
        };
        drawFrame();
      }
    },

    async stop() {
      // 停止帧捕获循环
      if (frameIntervalId !== null) {
        window.cancelAnimationFrame(frameIntervalId);
        frameIntervalId = null;
      }

      if (useFallback && fallbackRecorder && recordingPromise) {
        if (fallbackRecorder.state !== 'inactive') {
          fallbackRecorder.stop();
        }

        const result = await recordingPromise;

        // 清理资源
        captureTracks.forEach((track) => {
          track.stop();
        });

        return result;
      }

      if (encoder) {
        const blob = await encoder.finalize();
        encoder.dispose();
        encoder = null;
        return blob;
      }

      throw new Error('没有可用的编码器');
    },
  };
}