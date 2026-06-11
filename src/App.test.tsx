import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

vi.mock('./features/recording/ffmpeg/ffmpegLoader', () => ({
  getFFmpegLoader: vi.fn(() => ({
    load: vi.fn().mockResolvedValue({ success: true }),
    isLoading: vi.fn(() => false),
    isLoaded: vi.fn(() => false),
    getFFmpeg: vi.fn(() => null),
  })),
}));

vi.mock('./features/recording/VideoEncoder', () => ({
  createVideoEncoder: vi.fn(),
  getRecommendedEncoderType: vi.fn().mockResolvedValue('ffmpeg'),
}));

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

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
      screen.getByRole('button', { name: '录制' }),
    ).toBeInTheDocument();
    // 发布素材按钮不再显示（无预览时）
    expect(
      screen.queryByRole('button', { name: '发布素材' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '录制规格' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '开启摄像头' }),
    ).not.toBeInTheDocument();
  });

  it('requests camera from the recording settings panel', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '录制规格' }));
    fireEvent.click(screen.getByLabelText('切换摄像头'));

    expect(requestMediaSession).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent(
      '摄像头不可用，仍可继续录制白板和麦克风。',
    );
    expect(
      screen.getByRole('region', { name: 'DrawTake 白板画布' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'DrawTake 录制控件' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('已就绪')).toBeInTheDocument();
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

    fireEvent.click(screen.getByRole('button', { name: '录制规格' }));
    fireEvent.click(screen.getByLabelText('切换摄像头'));

    expect(await screen.findByText('无麦克风')).toBeInTheDocument();
  });

  it('shows the draggable camera preview after enabling camera from settings', async () => {
    const cameraStream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;

    vi.mocked(requestMediaSession).mockResolvedValueOnce({
      stream: cameraStream,
      cameraStream,
      camera: { status: 'ready' },
      microphone: { status: 'ready' },
    });

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '录制规格' }));
    fireEvent.click(screen.getByLabelText('切换摄像头'));

    expect(await screen.findByLabelText('摄像头真人预览')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '开启摄像头' }),
    ).not.toBeInTheDocument();
  });

  it('shows the recording range preview before starting the countdown', () => {
    vi.useFakeTimers();

    try {
      render(<App />);

      // 点击"录制"按钮打开录制范围框
      fireEvent.click(screen.getByRole('button', { name: '录制' }));

      expect(
        screen.getByRole('dialog', { name: '确认录制范围' }),
      ).toBeInTheDocument();
      expect(createRecordingSession).not.toHaveBeenCalled();

      // 点击"开始录制"按钮触发倒计时
      fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

      act(() => {
        vi.advanceTimersByTime(3000);
      });

      expect(createRecordingSession).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels the recording range preview without starting a recording', () => {
    render(<App />);

    // 点击"录制"按钮打开录制范围框
    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    // 点击"取消"按钮关闭录制范围框
    fireEvent.click(screen.getByRole('button', { name: '取消' }));

    expect(
      screen.queryByRole('dialog', { name: '确认录制范围' }),
    ).not.toBeInTheDocument();
    expect(createRecordingSession).not.toHaveBeenCalled();
  });

  it('shows the camera preview inside the recording range while confirming', async () => {
    const cameraStream = {
      getTracks: vi.fn(() => [{ stop: vi.fn() }]),
    } as unknown as MediaStream;

    vi.mocked(requestMediaSession).mockResolvedValueOnce({
      stream: cameraStream,
      cameraStream,
      camera: { status: 'ready' },
      microphone: { status: 'ready' },
    });

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '录制规格' }));
    fireEvent.click(screen.getByLabelText('切换摄像头'));
    expect(await screen.findByLabelText('摄像头真人预览')).toBeInTheDocument();

    // 点击"录制"按钮打开录制范围框
    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    expect(screen.queryByLabelText('摄像头真人预览')).not.toBeInTheDocument();
    expect(screen.getByLabelText('录制范围内摄像头预览')).toBeInTheDocument();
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

      // 点击"录制"按钮打开录制范围框
      fireEvent.click(screen.getByRole('button', { name: '录制' }));

      // 点击 RecordingDock 中的"开始录制"按钮触发倒计时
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
        await Promise.resolve();
      });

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

  it('does not expose the stop action until the recording session has started', async () => {
    vi.useFakeTimers();
    let resolveSessionStart: (() => void) | undefined;
    const start = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSessionStart = resolve;
        }),
    );
    const stop = vi
      .fn()
      .mockResolvedValue(new Blob(['webm'], { type: 'video/webm' }));

    vi.mocked(createRecordingSession).mockReturnValueOnce({
      start,
      stop,
    });

    try {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: '录制' }));
      fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

      act(() => {
        vi.advanceTimersByTime(3000);
      });

      expect(start).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status')).toHaveTextContent(
        '正在准备录制...',
      );
      expect(
        screen.queryByRole('button', { name: '停止录制' }),
      ).not.toBeInTheDocument();

      await act(async () => {
        resolveSessionStart?.();
        await Promise.resolve();
      });

      expect(
        screen.getByRole('button', { name: '停止录制' }),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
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

      // 点击"录制"按钮打开录制范围框
      fireEvent.click(screen.getByRole('button', { name: '录制' }));

      // 点击 RecordingDock 中的"开始录制"按钮触发倒计时
      fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

      act(() => {
        vi.advanceTimersByTime(3000);
      });

      await act(async () => {
        await Promise.resolve();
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
      expect(screen.getByRole('button', { name: '重试' })).toBeInTheDocument();
    } finally {
      unmountApp?.();
      vi.useRealTimers();
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });

  it('persists recording settings from the settings panel and uses them in recording', async () => {
    vi.useFakeTimers();
    const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'localStorage',
    );
    const storage = {
      clear: vi.fn(),
      getItem: vi.fn(() => null),
      key: vi.fn(() => null),
      length: 0,
      removeItem: vi.fn(),
      setItem: vi.fn(),
    } as unknown as Storage;
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: storage,
    });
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

    let unmountApp: (() => void) | undefined;

    try {
      unmountApp = render(<App />).unmount;

      fireEvent.click(screen.getByRole('button', { name: '录制规格' }));
      fireEvent.click(
        screen.getByRole('button', { name: '小红书 3:4 1080 x 1440' }),
      );
      fireEvent.click(screen.getByLabelText('切换光标高亮'));

      expect(storage.setItem).toHaveBeenCalledWith(
        'drawtake.recordingSettings',
        expect.stringContaining('"aspectRatioPresetId":"xiaohongshu-3-4"'),
      );
      expect(storage.setItem).toHaveBeenCalledWith(
        'drawtake.recordingSettings',
        expect.stringContaining('"cursorHighlightEnabled":false'),
      );

      // 点击"录制"按钮打开录制范围框
      fireEvent.click(screen.getByRole('button', { name: '录制' }));

      // 点击 RecordingDock 中的"开始录制"按钮触发倒计时
      fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

      act(() => {
        vi.advanceTimersByTime(3000);
      });

      const canvas = screen.getByLabelText('DrawTake 录制合成画布');

      expect(canvas).toHaveAttribute('width', '1080');
      expect(canvas).toHaveAttribute('height', '1440');
    } finally {
      unmountApp?.();
      vi.useRealTimers();
      if (originalLocalStorageDescriptor) {
        Object.defineProperty(
          window,
          'localStorage',
          originalLocalStorageDescriptor,
        );
      }
      requestAnimationFrameSpy.mockRestore();
      cancelAnimationFrameSpy.mockRestore();
      getContextSpy.mockRestore();
    }
  });

  it('stops media session on app unmount', async () => {
    const cameraStop = vi.fn();
    const audioStop = vi.fn();
    const cameraStream = {
      getTracks: vi.fn(() => [{ stop: cameraStop }]),
    } as unknown as MediaStream;
    const audioStream = {
      getTracks: vi.fn(() => [{ stop: audioStop }]),
    } as unknown as MediaStream;

    vi.mocked(requestMediaSession).mockResolvedValueOnce({
      stream: cameraStream,
      cameraStream,
      audioStream,
      camera: { status: 'ready' },
      microphone: { status: 'ready' },
    });

    const { unmount } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '录制规格' }));
    fireEvent.click(screen.getByLabelText('切换摄像头'));
    await screen.findByLabelText('摄像头真人预览');

    unmount();

    expect(cameraStop).toHaveBeenCalled();
    expect(audioStop).toHaveBeenCalled();
  });

  it('stops camera tracks when user disables camera from settings', async () => {
    const cameraStop = vi.fn();
    const cameraStream = {
      getTracks: vi.fn(() => [{ stop: cameraStop }]),
    } as unknown as MediaStream;

    vi.mocked(requestMediaSession).mockResolvedValueOnce({
      stream: cameraStream,
      cameraStream,
      camera: { status: 'ready' },
      microphone: { status: 'ready' },
    });

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '录制规格' }));
    fireEvent.click(screen.getByLabelText('切换摄像头'));
    await screen.findByLabelText('摄像头真人预览');

    fireEvent.click(screen.getByLabelText('切换摄像头'));

    expect(cameraStop).toHaveBeenCalled();
    expect(screen.queryByLabelText('摄像头真人预览')).not.toBeInTheDocument();
  });

  it('does not stop camera stream when showing recording range preview', async () => {
    const cameraStop = vi.fn();
    const cameraStream = {
      getTracks: vi.fn(() => [{ stop: cameraStop }]),
    } as unknown as MediaStream;

    vi.mocked(requestMediaSession).mockResolvedValueOnce({
      stream: cameraStream,
      cameraStream,
      camera: { status: 'ready' },
      microphone: { status: 'ready' },
    });

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '录制规格' }));
    fireEvent.click(screen.getByLabelText('切换摄像头'));
    await screen.findByLabelText('摄像头真人预览');

    // 点击"录制"按钮打开录制范围框
    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    // CameraBubble 卸载，但媒体流不应停止
    expect(cameraStop).not.toHaveBeenCalled();
    expect(screen.getByLabelText('录制范围内摄像头预览')).toBeInTheDocument();
  });
});
