import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WhiteboardCanvas from './WhiteboardCanvas';
import type { StoredWhiteboardScene } from './sceneStorage';

type ExcalidrawProps = {
  initialData?: StoredWhiteboardScene | Promise<StoredWhiteboardScene | null>;
  onChange?: (
    elements: readonly unknown[],
    appState: Record<string, unknown>,
    files: Record<string, unknown>,
  ) => void;
};

let latestExcalidrawProps: ExcalidrawProps | undefined;

vi.mock('@excalidraw/excalidraw', () => ({
  Excalidraw: (props: ExcalidrawProps) => {
    latestExcalidrawProps = props;
    return <div data-testid="excalidraw-canvas">Excalidraw 原生白板</div>;
  },
}));

describe('WhiteboardCanvas', () => {
  beforeEach(() => {
    latestExcalidrawProps = undefined;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads a saved scene and passes it to Excalidraw initialData', async () => {
    const savedScene: StoredWhiteboardScene = {
      elements: [
        { id: 'diamond-1', type: 'diamond' },
      ] as unknown as StoredWhiteboardScene['elements'],
      appState: { viewBackgroundColor: '#f8fafc' },
      files: {},
      updatedAt: 100,
    };
    const storage = {
      load: vi.fn().mockResolvedValue(savedScene),
      save: vi.fn(),
    };

    render(<WhiteboardCanvas storage={storage} />);

    await waitFor(() => expect(storage.load).toHaveBeenCalledTimes(1));

    expect(latestExcalidrawProps?.initialData).toEqual(savedScene);
  });

  it('saves scene changes after a throttle delay', async () => {
    const storage = {
      load: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockResolvedValue(undefined),
    };

    render(<WhiteboardCanvas storage={storage} saveDelayMs={500} />);

    await waitFor(() => {
      expect(latestExcalidrawProps?.onChange).toBeDefined();
    });

    vi.useFakeTimers();

    act(() => {
      latestExcalidrawProps?.onChange?.(
        [{ id: 'rect-1', type: 'rectangle' }],
        {
          viewBackgroundColor: '#ffffff',
          theme: 'light',
          zoom: { value: 1 },
          scrollX: 8,
          scrollY: 13,
          collaborators: new Map(),
          selectedElementIds: { 'rect-1': true },
        },
        {},
      );
      vi.advanceTimersByTime(499);
    });

    expect(storage.save).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });

    expect(storage.save).toHaveBeenCalledWith(
      expect.objectContaining({
        elements: [{ id: 'rect-1', type: 'rectangle' }],
        appState: {
          viewBackgroundColor: '#ffffff',
          theme: 'light',
          zoom: { value: 1 },
          scrollX: 8,
          scrollY: 13,
        },
        files: {},
      }),
    );
  });

  it('flushes the latest pending scene when the canvas unmounts', async () => {
    const storage = {
      load: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockResolvedValue(undefined),
    };

    const { unmount } = render(
      <WhiteboardCanvas storage={storage} saveDelayMs={500} />,
    );

    await waitFor(() => {
      expect(latestExcalidrawProps?.onChange).toBeDefined();
    });

    vi.useFakeTimers();

    act(() => {
      latestExcalidrawProps?.onChange?.(
        [{ id: 'ellipse-1', type: 'ellipse' }],
        { viewBackgroundColor: '#ffffff' },
        {},
      );
      vi.advanceTimersByTime(100);
    });

    unmount();

    expect(storage.save).toHaveBeenCalledWith(
      expect.objectContaining({
        elements: [{ id: 'ellipse-1', type: 'ellipse' }],
        appState: {
          viewBackgroundColor: '#ffffff',
        },
        files: {},
      }),
    );
  });

  it('shows a lightweight warning when saving fails without crashing', async () => {
    const storage = {
      load: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockRejectedValue(new Error('quota exceeded')),
    };

    render(<WhiteboardCanvas storage={storage} saveDelayMs={10} />);

    await waitFor(() => {
      expect(latestExcalidrawProps?.onChange).toBeDefined();
    });

    vi.useFakeTimers();

    await act(async () => {
      latestExcalidrawProps?.onChange?.([], {}, {});
      vi.advanceTimersByTime(10);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      '白板自动保存失败，本次绘图仍可继续。',
    );
    expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument();
  });
});
