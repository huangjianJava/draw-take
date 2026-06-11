import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ExportDialog from './ExportDialog';

vi.mock('./exportAssets', () => ({
  createCoverPng: vi.fn(() => 'data:image/png;base64,cover'),
  getDefaultPublishSummary: vi.fn(() => '默认摘要'),
  getDefaultPublishTitle: vi.fn(() => '默认标题'),
  createPublishText: vi.fn(
    ({ title, summary }: { title: string; summary: string }) =>
      `${title}\n\n${summary}`,
  ),
}));

describe('ExportDialog', () => {
  it('shows video preview, downloads, editable copy fields, and copies publish text', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText },
    });

    render(<ExportDialog videoUrl="blob:drawtake-video" />);

    expect(
      screen.getByRole('dialog', { name: '导出录制' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('录制视频预览')).toHaveAttribute(
      'src',
      'blob:drawtake-video',
    );
    // 主下载按钮存在
    expect(screen.getByRole('link', { name: '下载 WebM' })).toHaveAttribute(
      'download',
      'drawtake-recording.webm',
    );
    // 次级下载封面按钮存在
    expect(screen.getByRole('link', { name: '下载封面 PNG' })).toHaveAttribute(
      'href',
      'data:image/png;base64,cover',
    );

    fireEvent.change(screen.getByLabelText('发布标题'), {
      target: { value: 'DrawTake 白板演示' },
    });
    fireEvent.change(screen.getByLabelText('发布摘要'), {
      target: { value: '用一段白板录制讲清楚核心思路。' },
    });
    fireEvent.click(screen.getByRole('button', { name: '复制发布文案' }));

    expect(writeText).toHaveBeenCalledWith(
      'DrawTake 白板演示\n\n用一段白板录制讲清楚核心思路。',
    );

    // 复制后显示"已复制"反馈
    expect(screen.getByText('已复制')).toBeInTheDocument();
  });

  it('shows copied status briefly after copying', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText },
    });

    render(<ExportDialog videoUrl="blob:drawtake-video" />);

    // 点击复制按钮
    fireEvent.click(screen.getByRole('button', { name: '复制发布文案' }));

    // 复制后显示"已复制"反馈
    expect(screen.getByText('已复制')).toBeInTheDocument();

    // 按钮变为已复制状态
    const button = screen.getByRole('button');
    expect(button).toHaveClass('export-action-copied');
  });

  it('uses MP4 copy and filename when the recording blob is MP4', () => {
    render(<ExportDialog videoUrl="blob:drawtake-video" videoType="video/mp4" />);

    expect(screen.getByRole('link', { name: '下载 MP4' })).toHaveAttribute(
      'download',
      'drawtake-recording.mp4',
    );
  });

  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn();

    render(<ExportDialog videoUrl="blob:video" onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: '关闭' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when Escape is pressed', () => {
    const onClose = vi.fn();

    render(<ExportDialog videoUrl="blob:video" onClose={onClose} />);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not listen for Escape when onClose is not provided', () => {
    render(<ExportDialog videoUrl="blob:video" />);

    fireEvent.keyDown(document, { key: 'Escape' });
  });

  it('does not show close button when onClose is not provided', () => {
    render(<ExportDialog videoUrl="blob:video" />);

    expect(
      screen.queryByRole('button', { name: '关闭' }),
    ).not.toBeInTheDocument();
  });
});
