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
};

type RecordingSession = {
  start: () => void;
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
}: RecordingSessionOptions): RecordingSession {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持录制，请使用 Chrome 或 Edge 桌面版。');
  }

  const stream = canvas.captureStream(frameRate);
  const captureTracks = stream.getTracks();

  microphoneStream?.getAudioTracks().forEach((track) => {
    stream.addTrack(track);
  });

  const mimeType = getSupportedWebmMimeType();
  const recorder = new MediaRecorder(
    stream,
    mimeType ? { mimeType } : undefined,
  );
  const recordingResult = createBlobEventPromise(recorder, mimeType);

  return {
    start() {
      recorder.start(TIMESLICE_MS);
    },
    stop() {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }

      return recordingResult.finally(() => {
        captureTracks.forEach((track) => {
          track.stop();
        });
      });
    },
  };
}
