import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SettingsPanel from './SettingsPanel';

describe('SettingsPanel', () => {
  it('toggles settings when the visible switch sliders are clicked', () => {
    const onToggleCamera = vi.fn();
    const onToggleCursorHighlight = vi.fn();

    render(
      <SettingsPanel
        isOpen
        onClose={vi.fn()}
        mediaSession={null}
        onToggleCamera={onToggleCamera}
        onToggleCursorHighlight={onToggleCursorHighlight}
        isCursorHighlightEnabled
      />,
    );

    fireEvent.click(screen.getByLabelText('切换摄像头'));
    fireEvent.click(screen.getByLabelText('切换光标高亮'));

    expect(onToggleCamera).toHaveBeenCalledTimes(1);
    expect(onToggleCursorHighlight).toHaveBeenCalledTimes(1);
  });
});
