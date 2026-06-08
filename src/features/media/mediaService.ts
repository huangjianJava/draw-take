export type MediaTrackStatus = 'ready' | 'unavailable' | 'silent';

export type MediaPermissionState = {
  status: MediaTrackStatus;
  error?: unknown;
};

export type MediaSessionState = {
  stream?: MediaStream;
  cameraStream?: MediaStream;
  audioStream?: MediaStream;
  camera: MediaPermissionState;
  microphone: MediaPermissionState;
};

function getDefaultMediaDevices(): MediaDevices {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('当前浏览器不支持摄像头和麦克风授权。');
  }

  return navigator.mediaDevices;
}

export async function requestMediaSession(
  mediaDevices = getDefaultMediaDevices(),
): Promise<MediaSessionState> {
  try {
    const stream = await mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });

    return {
      stream,
      cameraStream: stream,
      audioStream: stream,
      camera: { status: 'ready' },
      microphone: { status: 'ready' },
    };
  } catch (combinedError) {
    try {
      const audioStream = await mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      return {
        audioStream,
        camera: {
          status: 'unavailable',
          error: combinedError,
        },
        microphone: { status: 'ready' },
      };
    } catch (microphoneError) {
      try {
        const cameraStream = await mediaDevices.getUserMedia({
          audio: false,
          video: true,
        });

        return {
          stream: cameraStream,
          cameraStream,
          camera: { status: 'ready' },
          microphone: {
            status: 'silent',
            error: microphoneError,
          },
        };
      } catch (cameraError) {
        return {
          camera: {
            status: 'unavailable',
            error: cameraError,
          },
          microphone: {
            status: 'silent',
            error: microphoneError,
          },
        };
      }
    }
  }
}

export function stopMediaSession(session: MediaSessionState | null): void {
  const tracks = new Set<MediaStreamTrack>();

  session?.stream?.getTracks().forEach((track) => tracks.add(track));
  session?.cameraStream?.getTracks().forEach((track) => tracks.add(track));
  session?.audioStream?.getTracks().forEach((track) => tracks.add(track));

  tracks.forEach((track) => {
    track.stop();
  });
}
