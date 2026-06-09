import { fireEvent, render, screen } from '@testing-library/react';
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
  it('does not render a standalone enable camera button before camera is ready', () => {
    render(<CameraBubble session={null} />);

    expect(
      screen.queryByRole('button', { name: '开启摄像头' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('DrawTake 摄像头控件'),
    ).not.toBeInTheDocument();
  });

  it('shows a circular video preview when camera is ready', () => {
    const stream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;

    render(<CameraBubble session={createReadySession(stream)} />);

    expect(screen.getByLabelText('摄像头真人预览')).toBeInTheDocument();
    expect(screen.getByLabelText('摄像头真人预览').parentElement).toHaveClass(
      'camera-bubble',
      'camera-bubble-preview',
    );
    expect(screen.getByLabelText('DrawTake 摄像头控件')).toHaveClass(
      'camera-bubble-stack',
      'camera-bubble-stack-preview',
    );
  });

  it('lets the ready camera preview be dragged around the canvas', () => {
    const stream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;

    render(<CameraBubble session={createReadySession(stream)} />);

    const stack = screen.getByLabelText('DrawTake 摄像头控件');

    vi.spyOn(stack, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 120,
      width: 144,
      height: 144,
      right: 244,
      bottom: 264,
      x: 100,
      y: 120,
      toJSON: vi.fn(),
    });

    fireEvent.mouseDown(stack, { clientX: 110, clientY: 130 });
    fireEvent.mouseMove(document, { clientX: 260, clientY: 310 });
    fireEvent.mouseUp(document);

    expect(stack).toHaveStyle({ left: '250px', top: '300px' });
  });

  it('shows a lightweight warning when camera permission fails', () => {
    const stop = vi.fn();

    render(
      <CameraBubble
        session={{
          camera: {
            status: 'unavailable',
            error: new Error('camera denied'),
          },
          microphone: { status: 'ready' },
          audioStream: {
            getTracks: vi.fn(() => [{ stop }]),
          } as unknown as MediaStream,
        }}
      />,
    );

    const warning = screen.getByRole('status');

    expect(warning).toHaveTextContent(
      '摄像头不可用，仍可继续录制白板和麦克风。',
    );
    expect(warning).toHaveClass('camera-bubble-warning');
    expect(warning.parentElement).toHaveClass(
      'camera-bubble-stack',
      'camera-bubble-stack-warning-only',
    );
    expect(
      screen.queryByRole('button', { name: '开启摄像头' }),
    ).not.toBeInTheDocument();
  });

  it('marks microphone as silent without blocking the camera preview', () => {
    const stream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;

    render(
      <CameraBubble
        session={{
          stream,
          cameraStream: stream,
          camera: { status: 'ready' },
          microphone: {
            status: 'silent',
            error: new Error('microphone denied'),
          },
        }}
      />,
    );

    expect(screen.getByLabelText('摄像头真人预览')).toBeInTheDocument();
    expect(screen.getByLabelText('DrawTake 摄像头控件')).toHaveClass(
      'camera-bubble-stack-preview',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      '麦克风不可用，本次将以无声模式继续。',
    );
  });
});
