import { X } from 'lucide-react';
import type {
  AspectRatioPreset,
  RecordingSettings,
} from '../features/settings/recordingSettings';
import {
  RESOLUTION_LEVELS,
  QUALITY_LEVELS,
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
            录制规格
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
          {/* 输出比例 */}
          <section
            className="settings-section"
            aria-labelledby="aspect-ratio-title"
          >
            <h3 id="aspect-ratio-title" className="settings-section-title">
              输出比例
            </h3>
            <div className="aspect-ratio-grid">
              {aspectRatioPresets.map((preset) => (
                <button
                  key={preset.id}
                  className="aspect-ratio-option"
                  type="button"
                  aria-pressed={settings.aspectRatioPresetId === preset.id}
                  aria-label={`${preset.platformLabel} ${preset.ratioLabel} ${preset.width} x ${preset.height}`}
                  onClick={() => {
                    onSettingsChange({
                      ...settings,
                      aspectRatioPresetId: preset.id,
                    });
                  }}
                >
                  <span className="aspect-ratio-platform">
                    {preset.platformLabel}
                  </span>
                  <span className="aspect-ratio-value">
                    {preset.ratioLabel}
                  </span>
                  <span className="aspect-ratio-size">
                    {preset.width} x {preset.height}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 输出规格 */}
          <section
            className="settings-section"
            aria-labelledby="output-specs-title"
          >
            <h3 id="output-specs-title" className="settings-section-title">
              输出规格
            </h3>

            {/* 分辨率选择 */}
            <div className="settings-option-group">
              <span className="settings-option-group-label">分辨率</span>
              <div className="settings-option-buttons">
                {RESOLUTION_LEVELS.map((level) => (
                  <button
                    key={level}
                    className={`settings-option-button ${settings.resolution === level ? 'active' : ''}`}
                    type="button"
                    aria-pressed={settings.resolution === level}
                    onClick={() => {
                      onSettingsChange({
                        ...settings,
                        resolution: level,
                      });
                    }}
                  >
                    {level}
                    {level === '1080p' && '（推荐）'}
                  </button>
                ))}
              </div>
            </div>

            {/* 画质选择 */}
            <div className="settings-option-group">
              <span className="settings-option-group-label">画质</span>
              <div className="settings-option-buttons">
                {QUALITY_LEVELS.map((level) => {
                  const labels = {
                    high: '高',
                    balanced: '平衡',
                    low: '低',
                  };
                  return (
                    <button
                      key={level}
                      className={`settings-option-button ${settings.quality === level ? 'active' : ''}`}
                      type="button"
                      aria-pressed={settings.quality === level}
                      onClick={() => {
                        onSettingsChange({
                          ...settings,
                          quality: level,
                        });
                      }}
                    >
                      {labels[level]}
                      {level === 'balanced' && '（推荐）'}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 画面元素 */}
          <section
            className="settings-section"
            aria-labelledby="video-elements-title"
          >
            <h3 id="video-elements-title" className="settings-section-title">
              画面元素
            </h3>
            <div className="settings-option">
              <label htmlFor="camera-toggle" className="settings-option-label">
                摄像头
              </label>
              <label
                className="settings-toggle-wrapper"
                aria-label="切换摄像头"
              >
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
          </section>

          {/* 辅助效果 */}
          <section
            className="settings-section"
            aria-labelledby="assist-effects-title"
          >
            <h3 id="assist-effects-title" className="settings-section-title">
              辅助效果
            </h3>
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
          </section>
        </div>
      </div>
    </div>
  );
}
