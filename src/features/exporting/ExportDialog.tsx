import { Check, Copy, Download, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  createCoverPng,
  createPublishText,
  getDefaultPublishSummary,
  getDefaultPublishTitle,
} from './exportAssets';

type ExportDialogProps = {
  videoUrl: string;
  videoType?: string;
  onClose?: () => void;
};

function getRecordingDownloadFormat(videoType?: string) {
  if (videoType?.includes('mp4')) {
    return {
      label: 'MP4',
      filename: 'drawtake-recording.mp4',
    };
  }

  return {
    label: 'WebM',
    filename: 'drawtake-recording.webm',
  };
}

function ExportDialog({ videoUrl, videoType, onClose }: ExportDialogProps) {
  const [title, setTitle] = useState(getDefaultPublishTitle);
  const [summary, setSummary] = useState(getDefaultPublishSummary);
  const [copied, setCopied] = useState(false);
  const coverPngUrl = useMemo(() => createCoverPng(title), [title]);
  const downloadFormat = getRecordingDownloadFormat(videoType);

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

  // 复制后显示"已复制"状态，2秒后恢复
  function copyPublishText() {
    void navigator.clipboard?.writeText(createPublishText({ title, summary }));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
          {onClose ? (
            <button
              className="export-close-button"
              type="button"
              aria-label="关闭"
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* 桌面端双列布局：左侧视频预览，右侧发布信息 */}
        <div className="export-content">
          <div className="export-video-column">
            <video
              className="export-video-preview"
              src={videoUrl}
              controls
              aria-label="录制视频预览"
            />
          </div>

          <div className="export-info-column">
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

            {/* 主操作：下载录制文件 */}
            <div className="export-primary-actions">
              <a
                className="export-action export-action-primary"
                href={videoUrl}
                download={downloadFormat.filename}
              >
                <Download size={16} aria-hidden="true" />
                下载 {downloadFormat.label}
              </a>
            </div>

            {/* 次级操作：下载封面、复制文案 */}
            <div className="export-secondary-actions">
              <a
                className="export-action export-action-secondary"
                href={coverPngUrl}
                download="drawtake-cover.png"
              >
                下载封面 PNG
              </a>
              <button
                className={`export-action export-action-secondary ${copied ? 'export-action-copied' : ''}`}
                type="button"
                onClick={copyPublishText}
              >
                {copied ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy size={14} aria-hidden="true" />
                    复制发布文案
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ExportDialog;
