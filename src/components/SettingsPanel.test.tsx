import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RecordingSettings } from '../features/settings/recordingSettings';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_RECORDING_SETTINGS,
} from '../features/settings/recordingSettings';
import SettingsPanel from './SettingsPanel';

function renderSettingsPanel(
  settings: RecordingSettings = DEFAULT_RECORDING_SETTINGS,
) {
  const onClose = vi.fn();
  const onSettingsChange = vi.fn();

  render(
    <SettingsPanel
      isOpen
      onClose={onClose}
      settings={settings}
      aspectRatioPresets={ASPECT_RATIO_PRESETS}
      onSettingsChange={onSettingsChange}
    />,
  );

  return {
    onClose,
    onSettingsChange,
  };
}

describe('SettingsPanel', () => {
  it('shows aspect ratio presets with dimensions and marks the selected preset', () => {
    renderSettingsPanel({
      ...DEFAULT_RECORDING_SETTINGS,
      aspectRatioPresetId: 'xiaohongshu-3-4',
    });

    // 标题为"录制规格"
    expect(
      screen.getByRole('heading', { name: '录制规格' }),
    ).toBeInTheDocument();

    // 输出比例分组标题
    expect(
      screen.getByRole('heading', { name: '输出比例' }),
    ).toBeInTheDocument();

    // 比例选项显示平台、比例、尺寸
    expect(
      screen.getByRole('button', { name: 'YouTube 16:9 1280 x 720' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '小红书 3:4 1080 x 1440' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: '抖音 9:16 720 x 1280' }),
    ).toHaveAttribute('aria-pressed', 'false');

    // 尺寸文本存在（多个预设可能使用相同尺寸）
    expect(screen.getAllByText('1280 x 720').length).toBeGreaterThanOrEqual(1);
  });

  it('shows grouped settings sections', () => {
    renderSettingsPanel();

    // 输出比例
    expect(
      screen.getByRole('heading', { name: '输出比例' }),
    ).toBeInTheDocument();

    // 画面元素
    expect(
      screen.getByRole('heading', { name: '画面元素' }),
    ).toBeInTheDocument();

    // 辅助效果
    expect(
      screen.getByRole('heading', { name: '辅助效果' }),
    ).toBeInTheDocument();
  });

  it('updates settings when a preset or switch is clicked', () => {
    const { onSettingsChange } = renderSettingsPanel();

    fireEvent.click(
      screen.getByRole('button', { name: '小红书 3:4 1080 x 1440' }),
    );
    fireEvent.click(screen.getByLabelText('切换摄像头'));
    fireEvent.click(screen.getByLabelText('切换光标高亮'));

    expect(onSettingsChange).toHaveBeenCalledWith({
      ...DEFAULT_RECORDING_SETTINGS,
      aspectRatioPresetId: 'xiaohongshu-3-4',
    });
    expect(onSettingsChange).toHaveBeenCalledWith({
      ...DEFAULT_RECORDING_SETTINGS,
      cameraEnabled: true,
    });
    expect(onSettingsChange).toHaveBeenCalledWith({
      ...DEFAULT_RECORDING_SETTINGS,
      cursorHighlightEnabled: false,
    });
  });

  it('closes when the close button is clicked', () => {
    const { onClose } = renderSettingsPanel();

    fireEvent.click(screen.getByRole('button', { name: '关闭设置面板' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
