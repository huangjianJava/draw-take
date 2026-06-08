import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { requestMediaSession } from './features/media/mediaService';
import { createRecordingSession } from './features/recording/recordingSession';

vi.mock('@excalidraw/excalidraw', () => ({
  Excalidraw: () => (
    <div data-testid="excalidraw-canvas">Excalidraw 原生白板</div>
  ),
}));

vi.mock('./features/media/mediaService', async () => {
  const actual = await vi.importActual<
    typeof import('./features/media/mediaService')
  >('./features/media/mediaService');

  return {
    ...actual,
    requestMediaSession: vi.fn().mockResolvedValue({
      camera: {
        status: 'unavailable',
        error: new Error('camera denied'),
      },
      microphone: { status: 'ready' },
      audioStream: {
        getTracks: vi.fn(() => [{ stop: vi.fn() }]),
      } as unknown as MediaStream,
    }),
  };
});

vi.mock('./features/recording/recordingSession', () => ({
  createRecordingSession: vi.fn(() => ({
    start: vi.fn(),
    stop: vi.fn().mockResolvedValue(new Blob(['webm'], { type: 'video/webm' })),
  })),
}));

describe('App', () => {
  it('renders the whiteboard canvas and recording overlay controls', async () => {
    render(<App />);

    expect(
      screen.getByRole('region', { name: 'DrawTake 白板画布' }),
    ).toBeInTheDocument();
    expect(await screen.findByTestId('excalidraw-canvas')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'DrawTake 录制控件' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '开始录制' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '发布素材' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '录制设置' }),
    ).toBeInTheDocument();
  });

  it('keeps the whiteboard and recording dock available when camera permission is denied', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '开启摄像头' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      '摄像头不可用，仍可继续录制白板和麦克风。',
    );
    expect(
      screen.getByRole('region', { name: 'DrawTake 白板画布' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'DrawTake 录制控件' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('麦克风已就绪')).toBeInTheDocument();
  });

  it('shares microphone silent status with the recording dock', async () => {
    vi.mocked(requestMediaSession).mockResolvedValueOnce({
      stream: {
        getTracks: vi.fn(() => [{ stop: vi.fn() }]),
      } as unknown as MediaStream,
      cameraStream: {
        getTracks: vi.fn(() => [{ stop: vi.fn() }]),
      } as unknown as MediaStream,
      camera: { status: 'ready' },
      microphone: {
        status: 'silent',
        error: new Error('microphone denied'),
      },
    });

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '开启摄像头' }));

    expect(await screen.findByText('无麦克风')).toBeInTheDocument();
  });

  it('starts and stops a browser recording session from the recording dock', async () => {
    vi.useFakeTimers();
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:drawtake-preview');
    URL.revokeObjectURL = vi.fn();
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        arc: vi.fn(),
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        clip: vi.fn(),
        drawImage: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        fillText: vi.fn(),
        restore: vi.fn(),
        save: vi.fn(),
      } as unknown as CanvasRenderingContext2D);
    const toDataUrlSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/png;base64,cover');

    let unmountApp: (() => void) | undefined;

    try {
      unmountApp = render(<App />).unmount;

      fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
      act(() => {
        vi.advanceTimersByTime(3000);
      });

      expect(createRecordingSession).toHaveBeenCalledWith(
        expect.objectContaining({
          canvas: expect.any(HTMLCanvasElement),
        }),
      );

      const session = vi.mocked(createRecordingSession).mock.results[0].value;

      expect(session.start).toHaveBeenCalledTimes(1);

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '停止录制' }));
        await Promise.resolve();
      });

      expect(screen.getByLabelText('录制视频预览')).toHaveAttribute(
        'src',
        'blob:drawtake-preview',
      );
      expect(screen.getByRole('link', { name: '下载 WebM' })).toHaveAttribute(
        'href',
        'blob:drawtake-preview',
      );
      expect(screen.getByRole('link', { name: '下载 WebM' })).toHaveAttribute(
        'download',
        'drawtake-recording.webm',
      );

      fireEvent.click(screen.getByRole('button', { name: '关闭' }));

      expect(
        screen.queryByRole('dialog', { name: '导出录制' }),
      ).not.toBeInTheDocument();
    } finally {
      unmountApp?.();
      vi.useRealTimers();
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
      toDataUrlSpy.mockRestore();
    }
  });

  it('shows a retryable error when recording preview generation fails', async () => {
    vi.useFakeTimers();
    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1);
    const cancelAnimationFrameSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        arc: vi.fn(),
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        clip: vi.fn(),
        drawImage: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        fillText: vi.fn(),
        restore: vi.fn(),
        save: vi.fn(),
      } as unknown as CanvasRenderingContext2D);

    vi.mocked(createRecordingSession).mockReturnValueOnce({
      start: vi.fn(),
      stop: vi.fn().mockRejectedValue(new Error('录制结果为空，请重新录制。')),
    });

    let unmountApp: (() => void) | undefined;

    try {
      unmountApp = render(<App />).unmount;

      fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
      act(() => {
        vi.advanceTimersByTime(3000);
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '停止录制' }));
        await Promise.resolve();
      });

      expect(screen.getByRole('status')).toHaveTextContent(
        '录制结果为空，请重新录制。',
      );
      expect(
        screen.queryByRole('link', { name: '下载 WebM' }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '重试录制' }),
      ).toBeInTheDocument();
    } finally {
      unmountApp?.();
      vi.useRealTimers();
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });
});
