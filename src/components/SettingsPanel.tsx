import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MediaSessionState } from '../features/media/mediaService';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  mediaSession: MediaSessionState | null | undefined;
  onToggleCamera: () => void;
  onToggleCursorHighlight: () => void;
  isCursorHighlightEnabled: boolean;
}

export default function SettingsPanel({
  isOpen,
  onClose,
  mediaSession,
  onToggleCamera,
  onToggleCursorHighlight,
  isCursorHighlightEnabled,
}: SettingsPanelProps) {
  const [isCameraEnabled, setIsCameraEnabled] = useState(
    mediaSession?.camera.status === 'ready',
  );

  // 当mediaSession变化时，同步摄像头状态
  useEffect(() => {
    setIsCameraEnabled(mediaSession?.camera.status === 'ready');
  }, [mediaSession]);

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
          <div className="settings-option">
            <label htmlFor="camera-toggle" className="settings-option-label">
              摄像头
            </label>
            <label className="settings-toggle-wrapper" aria-label="切换摄像头">
              <input
                type="checkbox"
                id="camera-toggle"
                checked={isCameraEnabled}
                onChange={onToggleCamera} // 调用父组件的处理函数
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
                checked={isCursorHighlightEnabled}
                onChange={onToggleCursorHighlight} // 调用父组件的处理函数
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
