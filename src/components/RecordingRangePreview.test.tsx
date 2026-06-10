import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RecordingRangePreview from './RecordingRangePreview';
import type { AspectRatioPreset } from '../features/settings/recordingSettings';

describe('RecordingRangePreview', () => {
  const defaultPreset: AspectRatioPreset = {
    id: 'youtube-16-9',
    ratioLabel: '16:9',
    platformLabel: 'YouTube',
    width: 1280,
    height: 720,
  };

  it('shows the recording content frame with spec label', () => {
    render(
      <RecordingRangePreview
        canvasSize={{ width: 1280, height: 720 }}
        aspectRatioPreset={defaultPreset}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('dialog', { name: '确认录制范围' }),
    ).toBeInTheDocument();
    // 显示规格标签：平台 · 比例 · 尺寸
    expect(screen.getByText('YouTube · 16:9 · 1280 x 720')).toBeInTheDocument();
    const frame = screen.getByLabelText('录制内容范围');
    expect(frame).toBeInTheDocument();
    expect(frame).toHaveStyle({
      position: 'absolute',
    });
  });

  it('shows only dimensions when no preset is provided', () => {
    render(
      <RecordingRangePreview
        canvasSize={{ width: 1080, height: 1440 }}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByText('1080 x 1440')).toBeInTheDocument();
  });

  it('notifies when the user confirms or cancels the range preview', () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    render(
      <RecordingRangePreview
        canvasSize={{ width: 720, height: 1280 }}
        aspectRatioPreset={defaultPreset}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('shows a camera preview inside the recording frame when the camera is ready', () => {
    const stream = {
      getTracks: vi.fn(() => []),
    } as unknown as MediaStream;

    render(
      <RecordingRangePreview
        canvasSize={{ width: 1280, height: 720 }}
        aspectRatioPreset={defaultPreset}
        cameraStream={stream}
        cameraPosition={{ x: 1, y: 1 }}
        onCameraPositionChange={vi.fn()}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('录制范围内摄像头预览')).toBeInTheDocument();
    expect(screen.getByLabelText('录制范围内摄像头预览')).toHaveStyle({
      left: 'calc(100% - 176px)',
      top: 'calc(100% - 176px)',
    });
  });

  it('updates the temporary camera position while dragging inside the recording frame', () => {
    const onCameraPositionChange = vi.fn();
    const stream = {
      getTracks: vi.fn(() => []),
    } as unknown as MediaStream;

    render(
      <RecordingRangePreview
        canvasSize={{ width: 1280, height: 720 }}
        aspectRatioPreset={defaultPreset}
        cameraStream={stream}
        cameraPosition={{ x: 1, y: 1 }}
        onCameraPositionChange={onCameraPositionChange}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    const frame = screen.getByLabelText('录制内容范围');
    const camera = screen.getByLabelText('录制范围内摄像头预览');

    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 100,
      width: 1000,
      height: 600,
      right: 1100,
      bottom: 700,
      x: 100,
      y: 100,
      toJSON: vi.fn(),
    });
    vi.spyOn(camera, 'getBoundingClientRect').mockReturnValue({
      left: 924,
      top: 424,
      width: 144,
      height: 144,
      right: 1068,
      bottom: 568,
      x: 924,
      y: 424,
      toJSON: vi.fn(),
    });

    fireEvent.mouseDown(camera, { clientX: 940, clientY: 440 });
    fireEvent.mouseMove(document, { clientX: 300, clientY: 260 });
    fireEvent.mouseUp(document);

    expect(onCameraPositionChange).toHaveBeenLastCalledWith({
      x: expect.any(Number),
      y: expect.any(Number),
    });
  });
});
