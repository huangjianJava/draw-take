import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RecordingDock from './RecordingDock';

describe('RecordingDock', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the default Excalicord-style recording actions', () => {
    render(<RecordingDock />);

    expect(screen.getByText('麦克风待授权')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '录制设置' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '发布素材' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '开始录制' }),
    ).toBeInTheDocument();
  });

  it('runs a 3 second countdown before showing the recording timer and stop button', () => {
    vi.useFakeTimers();

    render(<RecordingDock />);

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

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

  it('asks the parent to confirm the recording range before countdown', () => {
    const onRecordingIntent = vi.fn();

    render(<RecordingDock onRecordingIntent={onRecordingIntent} />);

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

    expect(onRecordingIntent).toHaveBeenCalledTimes(1);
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

  it('moves to the preview generation flow after stopping a recording', () => {
    vi.useFakeTimers();

    render(<RecordingDock />);

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });

    fireEvent.click(screen.getByRole('button', { name: '停止录制' }));

    expect(screen.getByRole('status')).toHaveTextContent('正在生成预览...');
  });

  it('returns to idle controls once a recording preview is ready', () => {
    vi.useFakeTimers();

    const { rerender } = render(<RecordingDock isPreviewReady={false} />);

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });

    fireEvent.click(screen.getByRole('button', { name: '停止录制' }));

    rerender(<RecordingDock isPreviewReady />);

    expect(
      screen.getByRole('button', { name: '开始录制' }),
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

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

    expect(onRecordingStart).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(onRecordingStart).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '停止录制' }));

    expect(onRecordingStop).toHaveBeenCalledTimes(1);
  });

  it('shows a lightweight failure state with a retry entry', () => {
    const onRetry = vi.fn();

    render(<RecordingDock recordingError="录制启动失败" onRetry={onRetry} />);

    expect(screen.getByRole('status')).toHaveTextContent('录制启动失败');

    fireEvent.click(screen.getByRole('button', { name: '重试录制' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('resets active recording flow when an external recording error appears', () => {
    vi.useFakeTimers();
    const { rerender } = render(<RecordingDock />);

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

    rerender(<RecordingDock recordingError="录制启动失败" />);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    rerender(<RecordingDock />);

    expect(
      screen.getByRole('button', { name: '开始录制' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '停止录制' }),
    ).not.toBeInTheDocument();
  });
});
