# DrawTake 录制设置低成本高收益实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成 Excalicord 借鉴方向中的第一优先级：修完善录制设置面板、光标高亮开关、摄像头开关和平台比例预设。

**Architecture:** 新增一个独立的录制设置模型，集中定义平台比例预设、默认设置和 localStorage 持久化。`App` 持有设置状态并向 `SettingsPanel`、`RecordingCanvas` 和录制流程下发；设置面板只负责展示与回调，不直接访问浏览器录制 API。录制合成画布根据平台比例调整 `width`、`height`，光标高亮与摄像头开关继续沿用现有媒体和绘制流程，并为下一阶段“背景层 + 白板卡片层 + 叠加层 + 水印层”的成品视频版式预留设置边界。

**Tech Stack:** React、TypeScript、Vite、Vitest、Testing Library、浏览器 localStorage、canvas captureStream。

---

## 需求范围

本计划只覆盖 `docs/2026-06-08-excalicord-product-features.md` 中 MVP 优先级建议的第 1 项：

1. 修完善录制设置面板。
2. 光标高亮开关可用、可持久化、可影响录制画面。
3. 摄像头开关可用，并与现有摄像头权限/预览状态保持一致。
4. 平台比例预设可选择，并影响录制合成画布尺寸。

结合用户提供的 Excalicord 导出视频，本阶段还必须满足：

5. `3:4 小红书` 预设使用 `1080x1440`，对齐样例视频规格。
6. 比例预设不能只改变设置面板选中态，必须真实改变隐藏录制合成 canvas 的 `width` 和 `height`。
7. 光标高亮在本阶段仍保持红色圆点表现，为后续颜色设置和成品视频版式做准备。
8. 摄像头开关只控制是否参与录制合成和预览，不在本阶段实现摄像头大小、形状和位置设置。

暂不实现：

- 背景壁纸。
- 边距和圆角。
- 白板卡片阴影和成品视频背景包装。
- 水印层。
- 提词器。
- 幻灯片/分段。
- 登录、支付、去水印。

## 文件结构

- Create: `src/features/settings/recordingSettings.ts`
  - 负责平台比例预设、默认设置、localStorage 读写和设置合并。
- Test: `src/features/settings/recordingSettings.test.ts`
  - 覆盖默认值、预设列表、持久化读写、坏数据回退。
- Modify: `src/components/SettingsPanel.tsx`
  - 展示比例预设、摄像头开关、光标高亮开关。
  - 移除本地派生摄像头 state，直接从 props 读取，避免受控状态不同步。
- Modify: `src/components/SettingsPanel.test.tsx`
  - 覆盖比例选择、开关点击、关闭弹窗。
- Modify: `src/App.tsx`
  - 持有 `recordingSettings`。
  - 使用 settings 模块读写 localStorage。
  - 将 `aspectRatioPreset`、`isCursorHighlightEnabled` 和摄像头设置传给子组件。
- Modify: `src/App.test.tsx`
  - 覆盖从设置面板选择比例、切换光标高亮、启动录制时使用最新设置。
- Modify: `src/features/recording/RecordingCanvas.tsx`
  - 接收 `canvasSize`，用比例预设控制隐藏合成 canvas 尺寸。
- Modify: `src/features/recording/RecordingCanvas.test.tsx`
  - 覆盖 3:4、9:16、1:1 等比例下 canvas 尺寸变化。
- Modify: `src/styles/global.css`
  - 补齐设置面板的比例按钮布局、选中态、响应式样式。

## 关键类型和预设

后续任务统一使用这些名字，避免每个组件各自发明字段：

```ts
export type AspectRatioPresetId =
  | 'youtube-16-9'
  | 'classic-4-3'
  | 'xiaohongshu-3-4'
  | 'douyin-9-16'
  | 'square-1-1'
  | 'custom';

export type RecordingSettings = {
  aspectRatioPresetId: AspectRatioPresetId;
  customWidth: number;
  customHeight: number;
  cameraEnabled: boolean;
  cursorHighlightEnabled: boolean;
};

export type AspectRatioPreset = {
  id: AspectRatioPresetId;
  ratioLabel: string;
  platformLabel: string;
  width: number;
  height: number;
};
```

首版预设：

```ts
export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  {
    id: 'youtube-16-9',
    ratioLabel: '16:9',
    platformLabel: 'YouTube',
    width: 1280,
    height: 720,
  },
  {
    id: 'classic-4-3',
    ratioLabel: '4:3',
    platformLabel: '经典',
    width: 1024,
    height: 768,
  },
  {
    id: 'xiaohongshu-3-4',
    ratioLabel: '3:4',
    platformLabel: '小红书',
    width: 1080,
    height: 1440,
  },
  {
    id: 'douyin-9-16',
    ratioLabel: '9:16',
    platformLabel: '抖音',
    width: 720,
    height: 1280,
  },
  {
    id: 'square-1-1',
    ratioLabel: '1:1',
    platformLabel: '正方形',
    width: 1080,
    height: 1080,
  },
  {
    id: 'custom',
    ratioLabel: 'Custom',
    platformLabel: '自定义',
    width: 1280,
    height: 720,
  },
];
```

---

### Task 1: 录制设置模型和持久化

**Files:**

- Create: `src/features/settings/recordingSettings.ts`
- Create: `src/features/settings/recordingSettings.test.ts`

- [ ] **Step 1: 写失败测试**

创建 `src/features/settings/recordingSettings.test.ts`：

```ts
import { describe, expect, it, vi } from 'vitest';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_RECORDING_SETTINGS,
  getRecordingCanvasSize,
  loadRecordingSettings,
  saveRecordingSettings,
} from './recordingSettings';

describe('recordingSettings', () => {
  it('defines platform aspect ratio presets for common publishing channels', () => {
    expect(ASPECT_RATIO_PRESETS.map((preset) => preset.id)).toEqual([
      'youtube-16-9',
      'classic-4-3',
      'xiaohongshu-3-4',
      'douyin-9-16',
      'square-1-1',
      'custom',
    ]);
    expect(getRecordingCanvasSize('douyin-9-16')).toEqual({
      width: 720,
      height: 1280,
    });
    expect(getRecordingCanvasSize('xiaohongshu-3-4')).toEqual({
      width: 1080,
      height: 1440,
    });
    expect(getRecordingCanvasSize('square-1-1')).toEqual({
      width: 1080,
      height: 1080,
    });
  });

  it('loads defaults when storage is empty or unavailable', () => {
    expect(loadRecordingSettings(undefined)).toEqual(
      DEFAULT_RECORDING_SETTINGS,
    );
  });

  it('merges saved settings with defaults and ignores invalid JSON', () => {
    const storage = {
      getItem: vi
        .fn()
        .mockReturnValueOnce(
          JSON.stringify({
            aspectRatioPresetId: 'xiaohongshu-3-4',
            cursorHighlightEnabled: false,
          }),
        )
        .mockReturnValueOnce('{bad json'),
      setItem: vi.fn(),
    } as unknown as Storage;

    expect(loadRecordingSettings(storage)).toEqual({
      ...DEFAULT_RECORDING_SETTINGS,
      aspectRatioPresetId: 'xiaohongshu-3-4',
      cursorHighlightEnabled: false,
    });
    expect(loadRecordingSettings(storage)).toEqual(DEFAULT_RECORDING_SETTINGS);
  });

  it('saves settings as JSON', () => {
    const storage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
    } as unknown as Storage;

    saveRecordingSettings(
      {
        ...DEFAULT_RECORDING_SETTINGS,
        aspectRatioPresetId: 'douyin-9-16',
      },
      storage,
    );

    expect(storage.setItem).toHaveBeenCalledWith(
      'drawtake.recordingSettings',
      JSON.stringify({
        ...DEFAULT_RECORDING_SETTINGS,
        aspectRatioPresetId: 'douyin-9-16',
      }),
    );
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/features/settings/recordingSettings.test.ts
```

Expected: FAIL，提示找不到 `./recordingSettings` 或对应导出。

- [ ] **Step 3: 实现设置模型**

创建 `src/features/settings/recordingSettings.ts`：

```ts
export type AspectRatioPresetId =
  | 'youtube-16-9'
  | 'classic-4-3'
  | 'xiaohongshu-3-4'
  | 'douyin-9-16'
  | 'square-1-1'
  | 'custom';

export type AspectRatioPreset = {
  id: AspectRatioPresetId;
  ratioLabel: string;
  platformLabel: string;
  width: number;
  height: number;
};

export type RecordingSettings = {
  aspectRatioPresetId: AspectRatioPresetId;
  customWidth: number;
  customHeight: number;
  cameraEnabled: boolean;
  cursorHighlightEnabled: boolean;
};

export type RecordingCanvasSize = {
  width: number;
  height: number;
};

export const RECORDING_SETTINGS_STORAGE_KEY = 'drawtake.recordingSettings';

export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  {
    id: 'youtube-16-9',
    ratioLabel: '16:9',
    platformLabel: 'YouTube',
    width: 1280,
    height: 720,
  },
  {
    id: 'classic-4-3',
    ratioLabel: '4:3',
    platformLabel: '经典',
    width: 1024,
    height: 768,
  },
  {
    id: 'xiaohongshu-3-4',
    ratioLabel: '3:4',
    platformLabel: '小红书',
    width: 1080,
    height: 1440,
  },
  {
    id: 'douyin-9-16',
    ratioLabel: '9:16',
    platformLabel: '抖音',
    width: 720,
    height: 1280,
  },
  {
    id: 'square-1-1',
    ratioLabel: '1:1',
    platformLabel: '正方形',
    width: 1080,
    height: 1080,
  },
  {
    id: 'custom',
    ratioLabel: 'Custom',
    platformLabel: '自定义',
    width: 1280,
    height: 720,
  },
];

export const DEFAULT_RECORDING_SETTINGS: RecordingSettings = {
  aspectRatioPresetId: 'youtube-16-9',
  customWidth: 1280,
  customHeight: 720,
  cameraEnabled: true,
  cursorHighlightEnabled: true,
};

function isAspectRatioPresetId(value: unknown): value is AspectRatioPresetId {
  return ASPECT_RATIO_PRESETS.some((preset) => preset.id === value);
}

export function getRecordingCanvasSize(
  presetId: AspectRatioPresetId,
  settings: RecordingSettings = DEFAULT_RECORDING_SETTINGS,
): RecordingCanvasSize {
  if (presetId === 'custom') {
    return {
      width: settings.customWidth,
      height: settings.customHeight,
    };
  }

  const preset =
    ASPECT_RATIO_PRESETS.find((candidate) => candidate.id === presetId) ??
    ASPECT_RATIO_PRESETS[0];

  return {
    width: preset.width,
    height: preset.height,
  };
}

export function loadRecordingSettings(
  storage: Storage | undefined = globalThis.localStorage,
): RecordingSettings {
  if (!storage) {
    return DEFAULT_RECORDING_SETTINGS;
  }

  try {
    const rawSettings = storage.getItem(RECORDING_SETTINGS_STORAGE_KEY);

    if (!rawSettings) {
      return DEFAULT_RECORDING_SETTINGS;
    }

    const parsed = JSON.parse(rawSettings) as Partial<RecordingSettings>;

    return {
      ...DEFAULT_RECORDING_SETTINGS,
      ...parsed,
      aspectRatioPresetId: isAspectRatioPresetId(parsed.aspectRatioPresetId)
        ? parsed.aspectRatioPresetId
        : DEFAULT_RECORDING_SETTINGS.aspectRatioPresetId,
    };
  } catch {
    return DEFAULT_RECORDING_SETTINGS;
  }
}

export function saveRecordingSettings(
  settings: RecordingSettings,
  storage: Storage | undefined = globalThis.localStorage,
): void {
  storage?.setItem(RECORDING_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
npm test -- src/features/settings/recordingSettings.test.ts
```

Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/features/settings/recordingSettings.ts src/features/settings/recordingSettings.test.ts
git commit -m "feat: add recording settings model"
```

---

### Task 2: 设置面板支持比例预设和受控开关

**Files:**

- Modify: `src/components/SettingsPanel.tsx`
- Modify: `src/components/SettingsPanel.test.tsx`
- Modify: `src/styles/global.css`

- [ ] **Step 1: 写失败测试**

替换或扩展 `src/components/SettingsPanel.test.tsx`：

```ts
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
  return {
    onClose: vi.fn(),
    onSettingsChange: vi.fn(),
    ...render(
      <SettingsPanel
        isOpen
        onClose={vi.fn()}
        settings={settings}
        aspectRatioPresets={ASPECT_RATIO_PRESETS}
        onSettingsChange={vi.fn()}
      />,
    ),
  };
}

describe('SettingsPanel', () => {
  it('shows platform aspect ratio presets and marks the selected preset', () => {
    renderSettingsPanel({
      ...DEFAULT_RECORDING_SETTINGS,
      aspectRatioPresetId: 'xiaohongshu-3-4',
    });

    expect(screen.getByRole('heading', { name: '画面比例' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '16:9 YouTube' })).toBeInTheDocument();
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
    const onSettingsChange = vi.fn();

    render(
      <SettingsPanel
        isOpen
        onClose={vi.fn()}
        settings={DEFAULT_RECORDING_SETTINGS}
        aspectRatioPresets={ASPECT_RATIO_PRESETS}
        onSettingsChange={onSettingsChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '3:4 小红书' }));
    fireEvent.click(screen.getByLabelText('切换摄像头'));
    fireEvent.click(screen.getByLabelText('切换光标高亮'));

    expect(onSettingsChange).toHaveBeenCalledWith({
      ...DEFAULT_RECORDING_SETTINGS,
      aspectRatioPresetId: 'xiaohongshu-3-4',
    });
    expect(onSettingsChange).toHaveBeenCalledWith({
      ...DEFAULT_RECORDING_SETTINGS,
      cameraEnabled: false,
    });
    expect(onSettingsChange).toHaveBeenCalledWith({
      ...DEFAULT_RECORDING_SETTINGS,
      cursorHighlightEnabled: false,
    });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/components/SettingsPanel.test.tsx
```

Expected: FAIL，提示 `SettingsPanel` props 不匹配或找不到“画面比例”。

- [ ] **Step 3: 修改 `SettingsPanel.tsx`**

将 props 改为受控 settings：

```ts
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
```

在 JSX 中增加比例预设区，保留摄像头和光标高亮开关：

```tsx
<section className="settings-section" aria-labelledby="aspect-ratio-title">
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
        <span className="aspect-ratio-value">{preset.ratioLabel}</span>
        <span className="aspect-ratio-label">{preset.platformLabel}</span>
      </button>
    ))}
  </div>
</section>
```

开关改为直接写 settings：

```tsx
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
```

```tsx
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
```

- [ ] **Step 4: 补充样式**

在 `src/styles/global.css` 中追加：

```css
.settings-section {
  display: grid;
  gap: 10px;
}

.settings-section-title {
  margin: 0;
  color: #111827;
  font-size: 14px;
  font-weight: 600;
}

.aspect-ratio-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.aspect-ratio-option {
  display: grid;
  gap: 2px;
  min-height: 52px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  padding: 8px;
  color: #111827;
  background: #ffffff;
  cursor: pointer;
}

.aspect-ratio-option[aria-pressed='true'] {
  border-color: #dc2626;
  color: #991b1b;
  background: #fef2f2;
}

.aspect-ratio-value {
  font-size: 14px;
  font-weight: 700;
}

.aspect-ratio-label {
  font-size: 12px;
  color: #6b7280;
}
```

- [ ] **Step 5: 运行测试确认通过**

Run:

```bash
npm test -- src/components/SettingsPanel.test.tsx
```

Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add src/components/SettingsPanel.tsx src/components/SettingsPanel.test.tsx src/styles/global.css
git commit -m "feat: add recording settings controls"
```

---

### Task 3: App 接线和设置持久化

**Files:**

- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`

- [ ] **Step 1: 写失败测试**

在 `src/App.test.tsx` 中新增：

```ts
it('persists recording settings from the settings panel and uses them in recording', async () => {
  vi.useFakeTimers();
  const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
  const requestAnimationFrameSpy = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation(() => 1);
  const cancelAnimationFrameSpy = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation(() => undefined);
  const getContextSpy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({
      arc: vi.fn(),
      beginPath: vi.fn(),
      clearRect: vi.fn(),
      clip: vi.fn(),
      drawImage: vi.fn(),
      fill: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      restore: vi.fn(),
      save: vi.fn(),
    } as unknown as CanvasRenderingContext2D);

  let unmountApp: (() => void) | undefined;

  try {
    unmountApp = render(<App />).unmount;

    fireEvent.click(screen.getByRole('button', { name: '录制设置' }));
    fireEvent.click(screen.getByRole('button', { name: '3:4 小红书' }));
    fireEvent.click(screen.getByLabelText('切换光标高亮'));

    expect(setItemSpy).toHaveBeenCalledWith(
      'drawtake.recordingSettings',
      expect.stringContaining('"aspectRatioPresetId":"xiaohongshu-3-4"'),
    );
    expect(setItemSpy).toHaveBeenCalledWith(
      'drawtake.recordingSettings',
      expect.stringContaining('"cursorHighlightEnabled":false'),
    );

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });

    const canvas = screen.getByLabelText('DrawTake 录制合成画布');

    expect(canvas).toHaveAttribute('width', '1080');
    expect(canvas).toHaveAttribute('height', '1440');
  } finally {
    unmountApp?.();
    vi.useRealTimers();
    setItemSpy.mockRestore();
    requestAnimationFrameSpy.mockRestore();
    cancelAnimationFrameSpy.mockRestore();
    getContextSpy.mockRestore();
  }
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/App.test.tsx
```

Expected: FAIL，原因是 App 尚未传入新 settings props，比例不会影响 canvas。

- [ ] **Step 3: 修改 `App.tsx` 的 state 和持久化**

新增导入：

```ts
import {
  ASPECT_RATIO_PRESETS,
  type RecordingSettings,
  getRecordingCanvasSize,
  loadRecordingSettings,
  saveRecordingSettings,
} from './features/settings/recordingSettings';
```

替换现有 `isCursorHighlightEnabled` state：

```ts
const [recordingSettings, setRecordingSettings] = useState<RecordingSettings>(
  () => loadRecordingSettings(),
);
```

新增更新函数：

```ts
const updateRecordingSettings = useCallback((settings: RecordingSettings) => {
  setRecordingSettings(settings);
  saveRecordingSettings(settings);
}, []);
```

新增合成尺寸：

```ts
const recordingCanvasSize = getRecordingCanvasSize(
  recordingSettings.aspectRatioPresetId,
  recordingSettings,
);
```

- [ ] **Step 4: 摄像头开关和光标开关接线**

将 `handleToggleCamera` 改为由 settings 驱动：

```ts
const handleApplySettings = useCallback(
  (nextSettings: RecordingSettings) => {
    const shouldEnableCamera =
      nextSettings.cameraEnabled && mediaSession?.camera.status !== 'ready';
    const shouldDisableCamera =
      !nextSettings.cameraEnabled && mediaSession?.camera.status === 'ready';

    updateRecordingSettings(nextSettings);

    if (shouldDisableCamera) {
      setMediaSession((prev) => ({
        camera: { status: 'unavailable' },
        microphone: prev?.microphone || { status: 'silent' },
      }));
    }

    if (shouldEnableCamera) {
      void import('./features/media/mediaService')
        .then(({ requestMediaSession }) => requestMediaSession())
        .then(setMediaSession)
        .catch((error) => {
          setMediaSession((prev) => ({
            camera: {
              status: 'unavailable',
              error,
            },
            microphone: prev?.microphone || {
              status: 'silent',
              error,
            },
          }));
          updateRecordingSettings({
            ...nextSettings,
            cameraEnabled: false,
          });
        });
    }
  },
  [mediaSession?.camera.status, updateRecordingSettings],
);
```

更新 `RecordingCanvas`：

```tsx
<RecordingCanvas
  isRecording={isRecording}
  cameraStream={
    recordingSettings.cameraEnabled ? mediaSession?.cameraStream : undefined
  }
  cursorHighlightEnabled={recordingSettings.cursorHighlightEnabled}
  canvasSize={recordingCanvasSize}
  onCanvasReady={handleRecordingCanvasReady}
/>
```

更新 `SettingsPanel`：

```tsx
<SettingsPanel
  isOpen={isSettingsOpen}
  onClose={() => setIsSettingsOpen(false)}
  settings={{
    ...recordingSettings,
    cameraEnabled:
      recordingSettings.cameraEnabled &&
      mediaSession?.camera.status === 'ready',
  }}
  aspectRatioPresets={ASPECT_RATIO_PRESETS}
  onSettingsChange={handleApplySettings}
/>
```

- [ ] **Step 5: 运行测试确认通过**

Run:

```bash
npm test -- src/App.test.tsx
```

Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add src/App.tsx src/App.test.tsx
git commit -m "feat: persist and apply recording settings"
```

---

### Task 4: 录制合成画布支持平台比例尺寸

**Files:**

- Modify: `src/features/recording/RecordingCanvas.tsx`
- Modify: `src/features/recording/RecordingCanvas.test.tsx`

- [ ] **Step 1: 写失败测试**

在 `src/features/recording/RecordingCanvas.test.tsx` 新增：

```ts
it('uses the configured recording canvas size', async () => {
  const onCanvasReady = vi.fn();
  const requestAnimationFrameSpy = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation(() => 1);
  const cancelAnimationFrameSpy = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation(() => undefined);
  const getContextSpy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({
      arc: vi.fn(),
      beginPath: vi.fn(),
      clip: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      fill: vi.fn(),
      fillRect: vi.fn(),
      restore: vi.fn(),
      save: vi.fn(),
    } as unknown as CanvasRenderingContext2D);

  try {
    render(
      <RecordingCanvas
        isRecording
        canvasSize={{ width: 1080, height: 1440 }}
        onCanvasReady={onCanvasReady}
      />,
    );

    const canvas = screen.getByLabelText('DrawTake 录制合成画布');

    expect(canvas).toHaveAttribute('width', '1080');
    expect(canvas).toHaveAttribute('height', '1440');
  } finally {
    requestAnimationFrameSpy.mockRestore();
    cancelAnimationFrameSpy.mockRestore();
    getContextSpy.mockRestore();
  }
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/features/recording/RecordingCanvas.test.tsx
```

Expected: FAIL，`RecordingCanvas` 尚未支持 `canvasSize` prop。

- [ ] **Step 3: 修改 `RecordingCanvas.tsx`**

新增类型：

```ts
type RecordingCanvasSize = {
  width: number;
  height: number;
};
```

修改 props：

```ts
type RecordingCanvasProps = {
  isRecording: boolean;
  cameraStream?: MediaStream;
  cursorHighlightEnabled?: boolean;
  canvasSize?: RecordingCanvasSize;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
};
```

默认值：

```ts
function RecordingCanvas({
  isRecording,
  cameraStream,
  cursorHighlightEnabled = true,
  canvasSize = { width: 1280, height: 720 },
  onCanvasReady,
}: RecordingCanvasProps) {
```

替换 canvas 属性：

```tsx
<canvas
  ref={canvasRef}
  className="recording-canvas"
  width={canvasSize.width}
  height={canvasSize.height}
  aria-hidden="true"
  aria-label="DrawTake 录制合成画布"
/>
```

- [ ] **Step 4: 确认绘制逻辑沿用动态尺寸**

检查以下逻辑仍使用 `canvas.width` 和 `canvas.height`，不写死 1280/720：

```ts
context.drawImage(sourceCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
context.fillRect(0, 0, canvas.width, canvas.height);
context.arc(canvas.width - 110, canvas.height - 110, 72, 0, Math.PI * 2);
```

- [ ] **Step 5: 运行测试确认通过**

Run:

```bash
npm test -- src/features/recording/RecordingCanvas.test.tsx
```

Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add src/features/recording/RecordingCanvas.tsx src/features/recording/RecordingCanvas.test.tsx
git commit -m "feat: support recording aspect ratios"
```

---

### Task 5: 回归验证和浏览器验收

**Files:**

- No code files expected.
- Optional docs update: `docs/superpowers/reviews/YYYY-MM-DD-recording-settings-quick-wins-review.md`

- [ ] **Step 1: 跑全量测试**

Run:

```bash
npm test
```

Expected: 通过。测试总数会比当前 37 个更多，至少包含 settings 模块和设置面板新增测试。

- [ ] **Step 2: 跑 lint**

Run:

```bash
npm run lint
```

Expected: 0 errors。若出现 hook dependency warning，优先调整回调边界，不用 `eslint-disable`。

- [ ] **Step 3: 跑格式检查**

Run:

```bash
npm run format:check
```

Expected: `All matched files use Prettier code style!`

- [ ] **Step 4: 跑构建**

Run:

```bash
npm run build
```

Expected: 构建通过。允许保留 Excalidraw 相关大 chunk 警告。

- [ ] **Step 5: 浏览器验收**

Run:

```bash
npm run dev -- --host 127.0.0.1
```

打开 `http://127.0.0.1:5173/`，手动验收：

1. 点击右侧录制设置按钮，弹出设置面板。
2. 面板显示 `16:9 YouTube`、`4:3 经典`、`3:4 小红书`、`9:16 抖音`、`1:1 正方形`、`Custom 自定义`。
3. 点击 `3:4 小红书` 后，该按钮显示选中态。
4. 关闭设置面板再打开，选中态仍保留。
5. 点击光标高亮开关，滑块状态切换；开始录制时光标高亮跟随该设置。
6. 点击摄像头开关，浏览器请求权限或降级提示符合现有摄像头流程。
7. 选择 `3:4 小红书` 后开始短录制，导出预览能生成 WebM。
8. 检查导出视频预览为竖向 `3:4` 画面，不再是默认 `16:9` 横向画面。

- [ ] **Step 6: 写中文复盘**

Create: `docs/superpowers/reviews/YYYY-MM-DD-recording-settings-quick-wins-review.md`

内容模板：

```md
# 录制设置低成本高收益阶段复盘

日期：YYYY-MM-DD

## 完成内容

- 设置面板支持平台比例预设。
- 摄像头开关和光标高亮开关改为统一设置模型。
- 设置持久化到 localStorage。
- 录制合成画布根据平台比例调整尺寸。

## 验证记录

- `npm test`：通过。
- `npm run lint`：通过。
- `npm run format:check`：通过。
- `npm run build`：通过。
- 浏览器验收：通过或记录具体未覆盖项。

## 已知限制

- `Custom 自定义` 首版只保留入口和默认 1280x720，暂不提供宽高输入。
- 摄像头权限依赖真实浏览器授权状态。
- 背景、边距、圆角、提词器不在本阶段范围内。
```

- [ ] **Step 7: 提交**

```bash
git add docs/superpowers/reviews/YYYY-MM-DD-recording-settings-quick-wins-review.md
git commit -m "docs: review recording settings quick wins"
```

---

## 自检

- Spec 覆盖：
  - 设置面板系统化：Task 2、Task 3。
  - 光标高亮开关：Task 2、Task 3。
  - 摄像头开关：Task 2、Task 3。
  - 平台比例预设：Task 1、Task 2、Task 4。
- 占位符扫描：
  - 本计划没有 `TBD`、`TODO` 或“以后再实现”式步骤。
  - `Custom 自定义` 明确为本阶段保留入口和默认尺寸，不包含宽高输入。
- 类型一致性：
  - 统一使用 `RecordingSettings`、`AspectRatioPresetId`、`ASPECT_RATIO_PRESETS`、`getRecordingCanvasSize`。
  - 组件回调统一为 `onSettingsChange(settings)`。
