import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RecordingDock from './RecordingDock';

describe('RecordingDock', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the idle recording dock with main start button', () => {
    render(<RecordingDock />);

    // 状态点存在
    expect(screen.getByText('待授权')).toBeInTheDocument();
    // 设置按钮存在
    expect(
      screen.getByRole('button', { name: '录制规格' }),
    ).toBeInTheDocument();
    // 默认显示"录制"按钮
    expect(
      screen.getByRole('button', { name: '录制' }),
    ).toBeInTheDocument();
    // 发布素材入口不再显示（无预览时）
    expect(
      screen.queryByRole('button', { name: '发布素材' }),
    ).not.toBeInTheDocument();
  });

  it('shows "开始录制" button when range preview is open', () => {
    render(<RecordingDock isRangePreviewOpen />);

    // 当录制范围框打开时,按钮显示"开始录制"
    expect(
      screen.getByRole('button', { name: '开始录制' }),
    ).toBeInTheDocument();
  });

  it('shows "取消" button when range preview is open', () => {
    const onCancelRangePreview = vi.fn();

    render(
      <RecordingDock
        isRangePreviewOpen
        onCancelRangePreview={onCancelRangePreview}
      />,
    );

    // 当录制范围框打开时,应该显示"取消"按钮
    expect(
      screen.getByRole('button', { name: '取消' }),
    ).toBeInTheDocument();

    // 点击取消按钮应该触发回调
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(onCancelRangePreview).toHaveBeenCalledTimes(1);
  });

  it('runs a 3 second countdown before showing the recording timer and stop button', () => {
    vi.useFakeTimers();

    render(<RecordingDock />);

    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    expect(screen.getByText('3')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('2')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('1')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('timer', { name: '录制计时' })).toHaveTextContent(
      '00:00',
    );
    expect(
      screen.getByRole('button', { name: '停止录制' }),
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('timer', { name: '录制计时' })).toHaveTextContent(
      '00:01',
    );
  });

  it('shows REC indicator and timer during recording', () => {
    vi.useFakeTimers();

    render(<RecordingDock />);

    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    // 录制中状态显示 REC 指示器
    expect(screen.getByLabelText('正在录制')).toHaveTextContent('REC');
    expect(screen.getByRole('timer', { name: '录制计时' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '停止录制' }),
    ).toBeInTheDocument();
  });

  it('asks the parent to confirm the recording range before countdown', () => {
    const onRecordingIntent = vi.fn();

    render(<RecordingDock onRecordingIntent={onRecordingIntent} />);

    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    expect(onRecordingIntent).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('3')).not.toBeInTheDocument();
  });

  it('calls onRecordingConfirm when clicking "开始录制" in range preview mode', () => {
    const onRecordingConfirm = vi.fn();

    render(
      <RecordingDock isRangePreviewOpen onRecordingConfirm={onRecordingConfirm} />,
    );

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

    expect(onRecordingConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('3')).not.toBeInTheDocument();
  });

  it('starts the countdown when the parent confirms the range preview', () => {
    vi.useFakeTimers();
    const onRecordingStart = vi.fn();
    const { rerender } = render(
      <RecordingDock
        shouldStartCountdown={false}
        onRecordingStart={onRecordingStart}
      />,
    );

    rerender(
      <RecordingDock
        shouldStartCountdown
        onRecordingStart={onRecordingStart}
      />,
    );

    expect(screen.getByText('3')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(onRecordingStart).toHaveBeenCalledTimes(1);
  });

  it('shows stable generating text after stopping a recording', () => {
    vi.useFakeTimers();

    render(<RecordingDock />);

    fireEvent.click(screen.getByRole('button', { name: '录制' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });

    fireEvent.click(screen.getByRole('button', { name: '停止录制' }));

    // 生成预览状态显示稳定文案
    expect(screen.getByRole('status')).toHaveTextContent('正在整理录制...');
  });

  it('returns to idle controls once a recording preview is ready', () => {
    vi.useFakeTimers();

    const { rerender } = render(<RecordingDock isPreviewReady={false} />);

    fireEvent.click(screen.getByRole('button', { name: '录制' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });

    fireEvent.click(screen.getByRole('button', { name: '停止录制' }));

    rerender(<RecordingDock isPreviewReady />);

    expect(
      screen.getByRole('button', { name: '录制' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('notifies the parent when recording starts after countdown and when it stops', () => {
    vi.useFakeTimers();
    const onRecordingStart = vi.fn();
    const onRecordingStop = vi.fn();

    render(
      <RecordingDock
        onRecordingStart={onRecordingStart}
        onRecordingStop={onRecordingStop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    expect(onRecordingStart).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(onRecordingStart).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '停止录制' }));

    expect(onRecordingStop).toHaveBeenCalledTimes(1);
  });

  it('waits for the recording session to be ready before showing the stop button', async () => {
    vi.useFakeTimers();
    let resolveRecordingStart: (() => void) | undefined;
    const onRecordingStart = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRecordingStart = resolve;
        }),
    );

    render(<RecordingDock onRecordingStart={onRecordingStart} />);

    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(onRecordingStart).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('正在准备录制...');
    expect(
      screen.queryByRole('button', { name: '停止录制' }),
    ).not.toBeInTheDocument();

    await act(async () => {
      resolveRecordingStart?.();
      await Promise.resolve();
    });

    expect(
      screen.getByRole('button', { name: '停止录制' }),
    ).toBeInTheDocument();
  });

  it('shows a lightweight failure state with a retry entry', () => {
    const onRetry = vi.fn();

    render(<RecordingDock recordingError="录制启动失败" onRetry={onRetry} />);

    expect(screen.getByRole('status')).toHaveTextContent('录制启动失败');

    fireEvent.click(screen.getByRole('button', { name: '重试' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('resets active recording flow when an external recording error appears', () => {
    vi.useFakeTimers();
    const { rerender } = render(<RecordingDock />);

    fireEvent.click(screen.getByRole('button', { name: '录制' }));

    rerender(<RecordingDock recordingError="录制启动失败" />);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    rerender(<RecordingDock />);

    expect(
      screen.getByRole('button', { name: '录制' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '停止录制' }),
    ).not.toBeInTheDocument();
  });
});
