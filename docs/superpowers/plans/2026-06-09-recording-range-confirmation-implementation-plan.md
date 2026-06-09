# 录制范围确认实施计划

> **面向 agentic workers：** 实施本计划时使用 `superpowers:executing-plans` 即可。这个需求范围较小，不建议再使用完整 subagent 双审查流程。步骤使用 checkbox（`- [ ]`）跟踪。

**目标：** 用户点击“开始录制”后，先看到最终视频内容范围的可视化确认框，确认后再进入倒计时和录制。

**架构：** 新增一个纯展示组件 `RecordingRangePreview`，负责根据当前录制 canvas 尺寸显示绿色内容框、框外灰色遮罩和确认/取消操作。`RecordingDock` 不直接启动倒计时，而是通知 `App` 进入“范围确认”状态；用户在预览中点击“开始录制”后，`App` 再允许 `RecordingDock` 开始原有倒计时。录制设置、录制合成 canvas 和导出流程保持现有职责不变。

**技术栈：** React 18、TypeScript、Testing Library、Vitest、CSS absolute/fixed overlay、现有录制设置模型。

---

## 需求描述

用户点击右上角或浮动录制控件中的“开始录制”时，系统先进入“录制范围确认”状态：

```text
点击开始录制
  -> 页面展示录制内容框
  -> 框内区域保持正常亮度
  -> 框外区域变灰
  -> 绿色边框标出最终视频范围
  -> 用户点击“开始录制”
  -> 进入 3 秒倒计时
  -> 真正开始录制
```

取消流程：

```text
点击开始录制
  -> 页面展示录制内容框
  -> 用户点击“取消”
  -> 退出范围确认
  -> 回到普通白板编辑状态
```

本计划不覆盖：

- 拖拽或缩放录制范围。
- 手动选择局部录制区域。
- 把白板内容自动移动到框内。
- 录制范围与 Excalidraw 当前缩放/滚动坐标的复杂同步。

## 当前调用链

当前录制开始链路：

```text
RecordingDock 点击开始录制
  -> RecordingDock.startCountdown()
  -> 3 秒倒计时
  -> RecordingDock.onRecordingStart()
  -> App.handleRecordingStart()
  -> createRecordingSession({ canvas, microphoneStream })
```

目标录制开始链路：

```text
RecordingDock 点击开始录制
  -> RecordingDock.onRecordingIntent()
  -> App.setIsRangePreviewOpen(true)
  -> RecordingRangePreview 展示内容框
  -> 用户点击确认开始录制
  -> App.setShouldStartCountdown(true)
  -> RecordingDock 进入 3 秒倒计时
  -> RecordingDock.onRecordingStart()
  -> App.handleRecordingStart()
```

## 文件结构

- Create: `src/components/RecordingRangePreview.tsx`
  - 根据 `canvasSize.width / canvasSize.height` 渲染录制内容框。
  - 提供“取消”和“开始录制”两个按钮。
  - 使用 `role="dialog"` 让测试和可访问性都能稳定定位。
- Create: `src/components/RecordingRangePreview.test.tsx`
  - 覆盖范围框渲染、比例 CSS 变量、确认和取消回调。
- Modify: `src/components/RecordingDock.tsx`
  - 新增 `onRecordingIntent` 和 `shouldStartCountdown` props。
  - 点击“开始录制”时优先触发 `onRecordingIntent`，不立刻倒计时。
  - 当 `shouldStartCountdown` 从 false 变为 true 时进入原有倒计时。
- Modify: `src/components/RecordingDock.test.tsx`
  - 更新开始录制行为测试。
  - 新增“收到确认信号后才倒计时”的测试。
- Modify: `src/App.tsx`
  - 新增 `isRangePreviewOpen` 和 `shouldStartCountdown` 状态。
  - 传入 `recordingCanvasSize` 给 `RecordingRangePreview`。
  - 取消时关闭预览；确认时关闭预览并触发 dock 倒计时。
- Modify: `src/App.test.tsx`
  - 覆盖“点击开始录制先显示范围确认，不创建录制会话”。
  - 覆盖“确认后才进入倒计时并创建录制会话”。
  - 覆盖“取消后不开始录制”。
- Modify: `src/styles/global.css`
  - 增加录制范围确认遮罩、绿色边框、角点、确认操作区样式。

## Task 1: 新增 RecordingRangePreview 组件

**Files:**

- Create: `src/components/RecordingRangePreview.tsx`
- Create: `src/components/RecordingRangePreview.test.tsx`
- Modify: `src/styles/global.css`

- [ ] **Step 1: 写组件测试**

Create `src/components/RecordingRangePreview.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RecordingRangePreview from './RecordingRangePreview';

describe('RecordingRangePreview', () => {
  it('shows the recording content frame with the current canvas ratio', () => {
    render(
      <RecordingRangePreview
        canvasSize={{ width: 1280, height: 720 }}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('dialog', { name: '确认录制范围' }),
    ).toBeInTheDocument();
    expect(screen.getByText('最终视频内容范围')).toBeInTheDocument();
    expect(screen.getByLabelText('录制内容范围')).toHaveStyle({
      '--recording-frame-ratio': '1280 / 720',
    });
  });

  it('notifies when the user confirms or cancels the range preview', () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    render(
      <RecordingRangePreview
        canvasSize={{ width: 720, height: 1280 }}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/components/RecordingRangePreview.test.tsx
```

Expected: FAIL，原因是 `RecordingRangePreview` 组件尚不存在。

- [ ] **Step 3: 实现组件**

Create `src/components/RecordingRangePreview.tsx`:

```tsx
import type { RecordingCanvasSize } from '../features/settings/recordingSettings';

type RecordingRangePreviewProps = {
  canvasSize: RecordingCanvasSize;
  onCancel: () => void;
  onConfirm: () => void;
};

function RecordingRangePreview({
  canvasSize,
  onCancel,
  onConfirm,
}: RecordingRangePreviewProps) {
  return (
    <section
      className="recording-range-preview"
      role="dialog"
      aria-modal="true"
      aria-label="确认录制范围"
    >
      <div
        className="recording-range-frame"
        aria-label="录制内容范围"
        style={
          {
            '--recording-frame-ratio': `${canvasSize.width} / ${canvasSize.height}`,
          } as React.CSSProperties
        }
      >
        <span className="recording-range-corner recording-range-corner-top-left" />
        <span className="recording-range-corner recording-range-corner-top-right" />
        <span className="recording-range-corner recording-range-corner-bottom-left" />
        <span className="recording-range-corner recording-range-corner-bottom-right" />
        <span className="recording-range-label">最终视频内容范围</span>
      </div>
      <div className="recording-range-actions">
        <button
          className="recording-range-secondary"
          type="button"
          onClick={onCancel}
        >
          取消
        </button>
        <button
          className="recording-range-primary"
          type="button"
          onClick={onConfirm}
        >
          开始录制
        </button>
      </div>
    </section>
  );
}

export default RecordingRangePreview;
```

- [ ] **Step 4: 增加样式**

Append to `src/styles/global.css`:

```css
.recording-range-preview {
  position: absolute;
  inset: 0;
  z-index: 9;
  display: grid;
  place-items: center;
  padding: 72px 96px;
  pointer-events: auto;
  background: rgba(17, 24, 39, 0.24);
}

.recording-range-frame {
  position: relative;
  width: min(
    calc(100vw - 192px),
    calc((100vh - 144px) * var(--recording-frame-ratio))
  );
  max-width: calc(100vw - 48px);
  max-height: calc(100vh - 48px);
  aspect-ratio: var(--recording-frame-ratio);
  border: 2px solid #22c55e;
  background: rgba(255, 255, 255, 0.82);
  box-shadow:
    0 0 0 9999px rgba(17, 24, 39, 0.24),
    0 18px 60px rgba(15, 23, 42, 0.16);
}

.recording-range-corner {
  position: absolute;
  width: 14px;
  height: 14px;
  border: 2px solid #22c55e;
  border-radius: 4px;
  background: #ffffff;
}

.recording-range-corner-top-left {
  top: -8px;
  left: -8px;
}

.recording-range-corner-top-right {
  top: -8px;
  right: -8px;
}

.recording-range-corner-bottom-left {
  bottom: -8px;
  left: -8px;
}

.recording-range-corner-bottom-right {
  right: -8px;
  bottom: -8px;
}

.recording-range-label {
  position: absolute;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  color: #16a34a;
  font-size: 13px;
  font-weight: 600;
}

.recording-range-actions {
  position: absolute;
  top: 24px;
  right: 24px;
  display: inline-flex;
  gap: 8px;
  padding: 10px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.16);
}

.recording-range-primary,
.recording-range-secondary {
  min-height: 38px;
  border: 0;
  border-radius: 8px;
  padding: 8px 12px;
  cursor: pointer;
  font-size: 14px;
}

.recording-range-primary {
  color: #ffffff;
  background: #16a34a;
}

.recording-range-secondary {
  color: #374151;
  background: #f3f4f6;
}
```

- [ ] **Step 5: 运行组件测试**

Run:

```bash
npm test -- src/components/RecordingRangePreview.test.tsx
```

Expected: PASS。

## Task 2: 接入 RecordingDock 和 App 状态流

**Files:**

- Modify: `src/components/RecordingDock.tsx`
- Modify: `src/components/RecordingDock.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`

- [ ] **Step 1: 写 RecordingDock 失败测试**

In `src/components/RecordingDock.test.tsx`, add:

```tsx
it('asks the parent to confirm the recording range before countdown', () => {
  const onRecordingIntent = vi.fn();

  render(<RecordingDock onRecordingIntent={onRecordingIntent} />);

  fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

  expect(onRecordingIntent).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('3')).not.toBeInTheDocument();
});

it('starts the countdown when the parent confirms the range preview', () => {
  vi.useFakeTimers();
  const onRecordingStart = vi.fn();
  const { rerender } = render(
    <RecordingDock
      shouldStartCountdown={false}
      onRecordingStart={onRecordingStart}
    />,
  );

  rerender(
    <RecordingDock shouldStartCountdown onRecordingStart={onRecordingStart} />,
  );

  expect(screen.getByText('3')).toBeInTheDocument();

  act(() => {
    vi.advanceTimersByTime(3000);
  });

  expect(onRecordingStart).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: 更新现有 RecordingDock 测试**

In tests that currently click “开始录制” and expect countdown/recording, render with:

```tsx
<RecordingDock shouldStartCountdown />
```

or trigger the confirmation transition with `rerender(<RecordingDock shouldStartCountdown ... />)` before advancing timers.

- [ ] **Step 3: 运行 RecordingDock 测试确认失败**

Run:

```bash
npm test -- src/components/RecordingDock.test.tsx
```

Expected: FAIL，原因是 `onRecordingIntent` 和 `shouldStartCountdown` 尚未实现。

- [ ] **Step 4: 更新 RecordingDock props 和 effect**

In `src/components/RecordingDock.tsx`, update props:

```tsx
type RecordingDockProps = {
  mediaSession?: MediaSessionState | null;
  isPreviewReady?: boolean;
  recordingError?: string;
  shouldStartCountdown?: boolean;
  onRecordingIntent?: () => void;
  onRecordingStart?: () => void;
  onRecordingStop?: () => void;
  onRetry?: () => void;
  onOpenSettings?: () => void;
};
```

Update destructuring:

```tsx
function RecordingDock({
  mediaSession,
  isPreviewReady = false,
  recordingError,
  shouldStartCountdown = false,
  onRecordingIntent,
  onRecordingStart,
  onRecordingStop,
  onRetry,
  onOpenSettings,
}: RecordingDockProps) {
```

Add a ref and effect:

```tsx
const previousShouldStartCountdownRef = useRef(false);

useEffect(() => {
  if (shouldStartCountdown && !previousShouldStartCountdownRef.current) {
    startCountdown();
  }

  previousShouldStartCountdownRef.current = shouldStartCountdown;
}, [shouldStartCountdown]);
```

Replace the start button handler:

```tsx
onClick={onRecordingIntent ?? startCountdown}
```

- [ ] **Step 5: 运行 RecordingDock 测试**

Run:

```bash
npm test -- src/components/RecordingDock.test.tsx
```

Expected: PASS。

- [ ] **Step 6: 写 App 失败测试**

In `src/App.test.tsx`, add:

```tsx
it('shows the recording range preview before starting the countdown', () => {
  vi.useFakeTimers();

  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

  expect(
    screen.getByRole('dialog', { name: '确认录制范围' }),
  ).toBeInTheDocument();
  expect(createRecordingSession).not.toHaveBeenCalled();

  act(() => {
    vi.advanceTimersByTime(3000);
  });

  expect(createRecordingSession).not.toHaveBeenCalled();

  vi.useRealTimers();
});

it('starts recording only after confirming the recording range', () => {
  vi.useFakeTimers();

  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
  fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

  expect(
    screen.queryByRole('dialog', { name: '确认录制范围' }),
  ).not.toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();

  act(() => {
    vi.advanceTimersByTime(3000);
  });

  expect(createRecordingSession).toHaveBeenCalledTimes(1);

  vi.useRealTimers();
});

it('cancels the recording range preview without starting a recording', () => {
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: '开始录制' }));
  fireEvent.click(screen.getByRole('button', { name: '取消' }));

  expect(
    screen.queryByRole('dialog', { name: '确认录制范围' }),
  ).not.toBeInTheDocument();
  expect(createRecordingSession).not.toHaveBeenCalled();
});
```

- [ ] **Step 7: 接入 App 状态**

In `src/App.tsx`, import:

```tsx
import RecordingRangePreview from './components/RecordingRangePreview';
```

Add state:

```tsx
const [isRangePreviewOpen, setIsRangePreviewOpen] = useState(false);
const [shouldStartCountdown, setShouldStartCountdown] = useState(false);
```

Add handlers:

```tsx
const handleRecordingIntent = useCallback(() => {
  setShouldStartCountdown(false);
  setIsRangePreviewOpen(true);
}, []);

const handleCancelRangePreview = useCallback(() => {
  setIsRangePreviewOpen(false);
  setShouldStartCountdown(false);
}, []);

const handleConfirmRangePreview = useCallback(() => {
  setIsRangePreviewOpen(false);
  setShouldStartCountdown(true);
}, []);
```

When recording actually starts, reset the signal:

```tsx
setShouldStartCountdown(false);
```

Pass props to `RecordingDock`:

```tsx
<RecordingDock
  mediaSession={mediaSession}
  isPreviewReady={Boolean(recordingPreviewUrl)}
  recordingError={recordingError}
  shouldStartCountdown={shouldStartCountdown}
  onRecordingIntent={handleRecordingIntent}
  onRecordingStart={handleRecordingStart}
  onRecordingStop={handleRecordingStop}
  onRetry={() => {
    setRecordingError(undefined);
  }}
  onOpenSettings={() => setIsSettingsOpen(true)}
/>
```

Render preview before settings panel:

```tsx
{
  isRangePreviewOpen ? (
    <RecordingRangePreview
      canvasSize={recordingCanvasSize}
      onCancel={handleCancelRangePreview}
      onConfirm={handleConfirmRangePreview}
    />
  ) : null;
}
```

- [ ] **Step 8: 运行 App 测试**

Run:

```bash
npm test -- src/App.test.tsx
```

Expected: PASS。

## Task 3: 全量验证和小屏检查

**Files:**

- Modify if needed: `src/styles/global.css`

- [ ] **Step 1: 运行相关测试**

Run:

```bash
npm test -- src/components/RecordingRangePreview.test.tsx src/components/RecordingDock.test.tsx src/App.test.tsx
```

Expected: PASS。

- [ ] **Step 2: 运行全量测试**

Run:

```bash
npm test
```

Expected: PASS。

- [ ] **Step 3: 运行 lint**

Run:

```bash
npm run lint
```

Expected: PASS。

- [ ] **Step 4: 运行格式检查**

Run:

```bash
npm run format:check
```

Expected: PASS。

- [ ] **Step 5: 运行构建**

Run:

```bash
npm run build
```

Expected: PASS。Vite 如果继续提示已有 chunk size warning，不视为本需求阻塞问题。

- [ ] **Step 6: 手动 QA**

浏览器中检查：

```text
打开应用
  -> 点击开始录制
  -> 确认出现灰色遮罩和绿色内容框
  -> 点击取消
  -> 确认回到普通白板状态且没有倒计时
  -> 再次点击开始录制
  -> 点击确认框里的开始录制
  -> 确认进入 3 秒倒计时
  -> 停止录制
  -> 确认导出预览仍出现
```

再切换比例检查：

```text
打开录制设置
  -> 选择 YouTube 16:9
  -> 点击开始录制
  -> 绿色框呈横屏比例
  -> 取消
  -> 选择抖音 9:16
  -> 点击开始录制
  -> 绿色框呈竖屏比例
```

Expected: 范围框跟随当前平台比例变化，操作区不遮挡“开始录制”确认按钮，移动端宽度下按钮不溢出。

## 自检

- 覆盖需求：计划覆盖点击开始录制后的范围确认、灰色遮罩、绿色内容框、确认开始、取消返回。
- 范围控制：不做范围拖拽、缩放或自动移动白板内容。
- 类型一致：`RecordingCanvasSize` 从 `recordingSettings.ts` 复用；`RecordingDock` 使用 `shouldStartCountdown` 和 `onRecordingIntent`。
- 测试路径：组件测试覆盖展示和按钮；Dock 测试覆盖确认前不倒计时；App 测试覆盖完整调用链。
