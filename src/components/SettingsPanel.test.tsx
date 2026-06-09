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
  it('shows platform aspect ratio presets and marks the selected preset', () => {
    renderSettingsPanel({
      ...DEFAULT_RECORDING_SETTINGS,
      aspectRatioPresetId: 'xiaohongshu-3-4',
    });

    expect(
      screen.getByRole('heading', { name: '画面比例' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '16:9 YouTube' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3:4 小红书' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '9:16 抖音' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('updates settings when a platform preset or visible switch is clicked', () => {
    const { onSettingsChange } = renderSettingsPanel();

    fireEvent.click(screen.getByRole('button', { name: '3:4 小红书' }));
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
