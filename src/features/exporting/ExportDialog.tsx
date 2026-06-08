import { Copy, Download, ImageDown, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  createCoverPng,
  createPublishText,
  getDefaultPublishSummary,
  getDefaultPublishTitle,
} from './exportAssets';

type ExportDialogProps = {
  videoUrl: string;
  onClose?: () => void;
};

function ExportDialog({ videoUrl, onClose }: ExportDialogProps) {
  const [title, setTitle] = useState(getDefaultPublishTitle);
  const [summary, setSummary] = useState(getDefaultPublishSummary);
  const coverPngUrl = useMemo(() => createCoverPng(title), [title]);

  useEffect(() => {
    if (!onClose) {
      return undefined;
    }

    const handleClose = onClose;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        handleClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  function copyPublishText() {
    void navigator.clipboard?.writeText(createPublishText({ title, summary }));
  }

  function handleBackdropClick(event: React.MouseEvent) {
    if (event.target === event.currentTarget) {
      onClose?.();
    }
  }

  return (
    <section
      className="export-dialog-backdrop"
      aria-label="导出录制"
      onClick={handleBackdropClick}
    >
      <div className="export-dialog" role="dialog" aria-label="导出录制">
        <div className="export-dialog-header">
          <h2 className="export-dialog-title">导出录制</h2>
          <button
            className="export-close-button"
            type="button"
            aria-label="关闭"
            title="关闭"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <video
          className="export-video-preview"
          src={videoUrl}
          controls
          aria-label="录制视频预览"
        />
        <p className="export-playback-note">
          WebM 若无法在 QuickTime 打开，可用浏览器、VLC 或 IINA 播放。
        </p>
        <div className="export-fields">
          <label className="export-field">
            <span>发布标题</span>
            <input
              value={title}
              aria-label="发布标题"
              onChange={(event) => {
                setTitle(event.target.value);
              }}
            />
          </label>
          <label className="export-field">
            <span>发布摘要</span>
            <textarea
              value={summary}
              aria-label="发布摘要"
              rows={3}
              onChange={(event) => {
                setSummary(event.target.value);
              }}
            />
          </label>
        </div>
        <div className="export-actions">
          <a
            className="export-action"
            href={videoUrl}
            download="drawtake-recording.webm"
          >
            <Download size={16} aria-hidden="true" />
            下载 WebM
          </a>
          <a
            className="export-action"
            href={coverPngUrl}
            download="drawtake-cover.png"
          >
            <ImageDown size={16} aria-hidden="true" />
            下载封面 PNG
          </a>
          <button
            className="export-action"
            type="button"
            onClick={copyPublishText}
          >
            <Copy size={16} aria-hidden="true" />
            复制发布文案
          </button>
        </div>
      </div>
    </section>
  );
}

export default ExportDialog;
