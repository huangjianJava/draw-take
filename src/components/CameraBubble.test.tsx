import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CameraBubble from './CameraBubble';
import type { MediaSessionState } from '../features/media/mediaService';

function createReadySession(stream: MediaStream): MediaSessionState {
  return {
    stream,
    cameraStream: stream,
    camera: { status: 'ready' },
    microphone: { status: 'ready' },
  };
}

describe('CameraBubble', () => {
  it('starts as an enable button then shows a circular video preview and close button', async () => {
    const stream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;
    const requestMedia = vi.fn().mockResolvedValue(createReadySession(stream));

    render(<CameraBubble requestMedia={requestMedia} />);

    fireEvent.click(screen.getByRole('button', { name: '开启摄像头' }));

    expect(requestMedia).toHaveBeenCalledTimes(1);
    expect(await screen.findByLabelText('摄像头真人预览')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '关闭摄像头' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '关闭摄像头' }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: '开启摄像头' }),
      ).toBeInTheDocument();
    });
  });

  it('shows a lightweight warning when camera permission fails', async () => {
    const stop = vi.fn();
    const requestMedia = vi.fn().mockResolvedValue({
      camera: {
        status: 'unavailable',
        error: new Error('camera denied'),
      },
      microphone: { status: 'ready' },
      audioStream: {
        getTracks: vi.fn(() => [{ stop }]),
      } as unknown as MediaStream,
    } satisfies MediaSessionState);

    render(<CameraBubble requestMedia={requestMedia} />);

    fireEvent.click(screen.getByRole('button', { name: '开启摄像头' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      '摄像头不可用，仍可继续录制白板和麦克风。',
    );
    expect(
      screen.getByRole('button', { name: '开启摄像头' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '停止麦克风' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '停止麦克风' }));

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('marks microphone as silent without blocking the camera preview', async () => {
    const stream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;
    const requestMedia = vi.fn().mockResolvedValue({
      stream,
      cameraStream: stream,
      camera: { status: 'ready' },
      microphone: {
        status: 'silent',
        error: new Error('microphone denied'),
      },
    } satisfies MediaSessionState);

    render(<CameraBubble requestMedia={requestMedia} />);

    fireEvent.click(screen.getByRole('button', { name: '开启摄像头' }));

    expect(await screen.findByLabelText('摄像头真人预览')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      '麦克风不可用，本次将以无声模式继续。',
    );
  });
});
