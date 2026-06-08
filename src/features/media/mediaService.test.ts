import { describe, expect, it, vi } from 'vitest';
import { requestMediaSession } from './mediaService';

function createMockStream(trackLabel: string): MediaStream {
  return {
    getTracks: vi.fn(() => [
      {
        label: trackLabel,
        stop: vi.fn(),
      },
    ]),
  } as unknown as MediaStream;
}

describe('requestMediaSession', () => {
  it('requests camera and microphone together when permission succeeds', async () => {
    const mediaDevices = {
      getUserMedia: vi.fn().mockResolvedValue(createMockStream('full-media')),
    } as unknown as MediaDevices;

    const session = await requestMediaSession(mediaDevices);

    expect(mediaDevices.getUserMedia).toHaveBeenCalledWith({
      video: true,
      audio: true,
    });
    expect(session.camera.status).toBe('ready');
    expect(session.microphone.status).toBe('ready');
    expect(session.stream).toBeDefined();
  });

  it('falls back to microphone-only when camera permission fails', async () => {
    const audioStream = createMockStream('audio-only');
    const mediaDevices = {
      getUserMedia: vi
        .fn()
        .mockRejectedValueOnce(new Error('camera denied'))
        .mockResolvedValueOnce(audioStream),
    } as unknown as MediaDevices;

    const session = await requestMediaSession(mediaDevices);

    expect(mediaDevices.getUserMedia).toHaveBeenNthCalledWith(1, {
      video: true,
      audio: true,
    });
    expect(mediaDevices.getUserMedia).toHaveBeenNthCalledWith(2, {
      audio: true,
      video: false,
    });
    expect(session.camera.status).toBe('unavailable');
    expect(session.camera.error).toBeInstanceOf(Error);
    expect(session.microphone.status).toBe('ready');
    expect(session.audioStream).toBe(audioStream);
  });

  it('keeps camera available and marks recording silent when microphone permission fails', async () => {
    const cameraStream = createMockStream('video-only');
    const mediaDevices = {
      getUserMedia: vi
        .fn()
        .mockRejectedValueOnce(new Error('microphone denied'))
        .mockRejectedValueOnce(new Error('microphone still denied'))
        .mockResolvedValueOnce(cameraStream),
    } as unknown as MediaDevices;

    const session = await requestMediaSession(mediaDevices);

    expect(mediaDevices.getUserMedia).toHaveBeenNthCalledWith(2, {
      audio: true,
      video: false,
    });
    expect(mediaDevices.getUserMedia).toHaveBeenNthCalledWith(3, {
      audio: false,
      video: true,
    });
    expect(session.camera.status).toBe('ready');
    expect(session.cameraStream).toBe(cameraStream);
    expect(session.microphone.status).toBe('silent');
    expect(session.microphone.error).toBeInstanceOf(Error);
  });
});
