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
  encoderOptions: _encoderOptions,
}: RecordingSessionOptions): RecordingSession {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持录制，请使用 Chrome 或 Edge 桌面版。');
  }

  void _encoderOptions;

  let recorder: MediaRecorder | null = null;
  let mimeType = '';
  let captureTracks: MediaStreamTrack[] = [];
  let recordingPromise: Promise<Blob> | null = null;
  let hasStarted = false;

  const createBrowserRecorder = () => {
    mimeType = getSupportedWebmMimeType();
    const stream = canvas.captureStream(frameRate);
    captureTracks = stream.getTracks();
    microphoneStream?.getAudioTracks().forEach((track) => {
      stream.addTrack(track);
    });
    recorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType } : undefined,
    );
    recordingPromise = createBlobEventPromise(recorder, mimeType);
  };

  return {
    async start() {
      if (hasStarted) {
        return;
      }

      createBrowserRecorder();
      recorder?.start(TIMESLICE_MS);
      hasStarted = true;
    },

    async stop() {
      if (!recorder || !recordingPromise) {
        throw new Error('没有正在进行的录制。');
      }

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }

      try {
        return await recordingPromise;
      } finally {
        captureTracks.forEach((track) => {
          track.stop();
        });
        recorder = null;
        recordingPromise = null;
        captureTracks = [];
        hasStarted = false;
      }
    },
  };
}
