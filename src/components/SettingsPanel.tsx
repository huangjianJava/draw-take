import { X } from 'lucide-react';
import type {
  AspectRatioPreset,
  RecordingSettings,
} from '../features/settings/recordingSettings';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: RecordingSettings;
  aspectRatioPresets: AspectRatioPreset[];
  onSettingsChange: (settings: RecordingSettings) => void;
}

export default function SettingsPanel({
  isOpen,
  onClose,
  settings,
  aspectRatioPresets,
  onSettingsChange,
}: SettingsPanelProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="settings-panel-backdrop" onClick={onClose}>
      <div
        className="settings-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-panel-title"
      >
        <div className="settings-panel-header">
          <h2 id="settings-panel-title" className="settings-panel-title">
            录制设置
          </h2>
          <button
            className="settings-close-button"
            type="button"
            aria-label="关闭设置面板"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="settings-panel-content">
          <section
            className="settings-section"
            aria-labelledby="aspect-ratio-title"
          >
            <h3 id="aspect-ratio-title" className="settings-section-title">
              画面比例
            </h3>
            <div className="aspect-ratio-grid">
              {aspectRatioPresets.map((preset) => (
                <button
                  key={preset.id}
                  className="aspect-ratio-option"
                  type="button"
                  aria-pressed={settings.aspectRatioPresetId === preset.id}
                  onClick={() => {
                    onSettingsChange({
                      ...settings,
                      aspectRatioPresetId: preset.id,
                    });
                  }}
                >
                  <span className="aspect-ratio-value">
                    {preset.ratioLabel}
                  </span>
                  <span className="aspect-ratio-label">
                    {preset.platformLabel}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <div className="settings-option">
            <label htmlFor="camera-toggle" className="settings-option-label">
              摄像头
            </label>
            <label className="settings-toggle-wrapper" aria-label="切换摄像头">
              <input
                type="checkbox"
                id="camera-toggle"
                checked={settings.cameraEnabled}
                onChange={() => {
                  onSettingsChange({
                    ...settings,
                    cameraEnabled: !settings.cameraEnabled,
                  });
                }}
                className="settings-checkbox"
              />
              <span className="settings-toggle-slider"></span>
            </label>
          </div>

          <div className="settings-option">
            <label
              htmlFor="cursor-highlight-toggle"
              className="settings-option-label"
            >
              光标高亮
            </label>
            <label
              className="settings-toggle-wrapper"
              aria-label="切换光标高亮"
            >
              <input
                type="checkbox"
                id="cursor-highlight-toggle"
                checked={settings.cursorHighlightEnabled}
                onChange={() => {
                  onSettingsChange({
                    ...settings,
                    cursorHighlightEnabled: !settings.cursorHighlightEnabled,
                  });
                }}
                className="settings-checkbox"
              />
              <span className="settings-toggle-slider"></span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
