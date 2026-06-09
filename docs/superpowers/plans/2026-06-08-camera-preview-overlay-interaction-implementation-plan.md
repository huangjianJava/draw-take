# Camera Preview Overlay Interaction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 删除右下角独立视频开关，改为只通过录制设置面板控制摄像头，并让开启后的圆形摄像头头像支持拖动。

**Architecture:** 将 `CameraBubble` 从“摄像头入口 + 预览”的混合组件收敛为“摄像头状态/预览浮层”。摄像头开启入口只保留在 `SettingsPanel`，`App` 继续统一持有 `mediaSession` 和 `recordingSettings`。圆形预览复用并增强现有 `useDraggable`，通过绝对定位和 localStorage 持久化位置。

**Tech Stack:** React 18、TypeScript、Testing Library、Vitest、lucide-react、CSS absolute positioning、localStorage。

---

## 需求范围

本计划覆盖两个用户可见变化：

1. 删除右下角圆形“开启摄像头”按钮。
2. 摄像头开启后，右下角圆形真人预览支持拖动，并记住位置。

本计划不覆盖：

- 摄像头大小调整。
- 摄像头圆形/方形形状切换。
- 摄像头在导出视频中的独立位置设置面板。
- 多摄像头设备选择。
- 鼠标触控双模式的完整手势系统；本阶段以桌面鼠标拖拽优先。

## 当前问题

当前 `CameraBubble` 在 `session?.camera.status !== 'ready'` 时会渲染右下角圆形按钮：

```tsx
<button aria-label="开启摄像头" />
```

这与 Excalicord 风格不一致：摄像头开关应在设置面板内，画布角落只在摄像头已经开启时显示真人头像。当前头像位置由 CSS 固定在右下角，不能拖动。

当前相关调用链：

```text
App
  -> SettingsPanel 摄像头开关
  -> App.handleSettingsChange
  -> requestMediaSession
  -> mediaSession
  -> CameraBubble session={mediaSession}
  -> RecordingCanvas cameraStream
```

目标调用链：

```text
用户打开录制设置
  -> 点击摄像头开关
  -> App.handleSettingsChange 请求摄像头权限
  -> mediaSession.camera.status === 'ready'
  -> CameraBubble 渲染可拖动真人预览
  -> 用户拖动预览
  -> useDraggable 更新 left/top 并保存到 localStorage
  -> RecordingCanvas 继续使用 cameraStream 合成录制画面
```

## 文件结构

- Modify: `src/components/CameraBubble.tsx`
  - 删除未开启状态下的圆形开启按钮。
  - 删除组件内部 `requestMedia` 入口逻辑，改为纯受控显示。
  - 已开启时渲染可拖动圆形预览和关闭按钮。
  - 未开启但存在权限/麦克风 warning 时只显示轻量 warning，不显示视频按钮。
- Modify: `src/components/CameraBubble.test.tsx`
  - 更新测试，不再期待右下角“开启摄像头”按钮。
  - 覆盖已开启预览、关闭按钮、拖动行为。
- Modify: `src/hooks/useDraggable.ts`
  - 增强边界计算，避免元素被拖出视口。
  - 对 localStorage 访问加 try/catch，避免测试或隐私模式下抛错。
- Create: `src/hooks/useDraggable.test.tsx`
  - 覆盖初始位置、拖动更新、边界限制、位置持久化。
- Modify: `src/App.test.tsx`
  - 更新摄像头入口测试：通过设置面板开启摄像头，而不是点击右下角按钮。
  - 增加断言：App 初始状态不存在“开启摄像头”按钮。
- Modify: `src/styles/global.css`
  - 将 `.camera-bubble-stack` 从固定 `right/bottom` 改为由 inline style 的 `left/top` 控制。
  - 给预览浮层添加拖动 cursor、拖动时阴影/层级。

## Task 1: 删除右下角摄像头开启入口

**Files:**

- Modify: `src/components/CameraBubble.test.tsx`
- Modify: `src/components/CameraBubble.tsx`
- Modify: `src/App.test.tsx`

- [ ] **Step 1: 写失败测试，确认未开启时不显示右下角视频开关**

更新 `src/components/CameraBubble.test.tsx`，将“starts as an enable button”用例替换为：

```tsx
it('does not render a standalone enable camera button before camera is ready', () => {
  render(<CameraBubble session={null} onSessionChange={vi.fn()} />);

  expect(
    screen.queryByRole('button', { name: '开启摄像头' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText('DrawTake 摄像头控件'),
  ).not.toBeInTheDocument();
});
```

同时更新 `src/App.test.tsx` 的首个渲染用例，增加：

```tsx
expect(
  screen.queryByRole('button', { name: '开启摄像头' }),
).not.toBeInTheDocument();
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/components/CameraBubble.test.tsx src/App.test.tsx
```

Expected: FAIL。当前代码仍会渲染 `开启摄像头` 按钮。

- [ ] **Step 3: 精简 CameraBubble API**

修改 `src/components/CameraBubble.tsx`：

1. 删除 `Camera` 图标导入。
2. 删除 `requestMedia` prop。
3. 删除 `internalSession`、`isRequesting`、`handleEnableCamera`。
4. 当没有 warning 且摄像头未 ready 时返回 `null`。

目标结构：

```tsx
type CameraBubbleProps = {
  session?: MediaSessionState | null;
  onSessionChange?: (session: MediaSessionState | null) => void;
};

function CameraBubble({ session = null, onSessionChange }: CameraBubbleProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const isCameraReady = session?.camera.status === 'ready';
  const warning = getMediaWarning(session);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = session?.cameraStream ?? null;
    }
  }, [session?.cameraStream]);

  useEffect(() => {
    return () => {
      stopMediaSession(session);
    };
  }, [session]);

  const handleDisableCamera = () => {
    onSessionChange?.(null);
  };

  if (!isCameraReady && !warning) {
    return null;
  }

  return (
    <aside className="camera-bubble-stack" aria-label="DrawTake 摄像头控件">
      {warning ? (
        <p className="camera-bubble-warning" role="status">
          {warning}
        </p>
      ) : null}
      {isCameraReady ? (
        <div className="camera-bubble camera-bubble-preview">
          <video
            ref={videoRef}
            className="camera-preview-video"
            aria-label="摄像头真人预览"
            autoPlay
            muted
            playsInline
          />
          <button
            className="camera-close-button"
            type="button"
            aria-label="关闭摄像头"
            title="关闭摄像头"
            onClick={handleDisableCamera}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </aside>
  );
}
```

- [ ] **Step 4: 更新 warning 相关测试**

删除通过 `requestMedia` 点击按钮触发 warning 的测试方式，改成直接传入 session：

```tsx
it('shows a lightweight warning when camera permission fails', () => {
  const stop = vi.fn();

  render(
    <CameraBubble
      session={{
        camera: {
          status: 'unavailable',
          error: new Error('camera denied'),
        },
        microphone: { status: 'ready' },
        audioStream: {
          getTracks: vi.fn(() => [{ stop }]),
        } as unknown as MediaStream,
      }}
      onSessionChange={vi.fn()}
    />,
  );

  expect(screen.getByRole('status')).toHaveTextContent(
    '摄像头不可用，仍可继续录制白板和麦克风。',
  );
  expect(
    screen.queryByRole('button', { name: '开启摄像头' }),
  ).not.toBeInTheDocument();
});
```

- [ ] **Step 5: 运行测试确认通过**

Run:

```bash
npm test -- src/components/CameraBubble.test.tsx src/App.test.tsx
```

Expected: PASS。

## Task 2: 通过设置面板开启摄像头

**Files:**

- Modify: `src/App.test.tsx`
- Inspect: `src/App.tsx`
- Inspect: `src/components/SettingsPanel.tsx`

- [ ] **Step 1: 写失败测试，确认摄像头入口来自设置面板**

替换 `src/App.test.tsx` 中依赖 `开启摄像头` 按钮的用例：

```tsx
it('requests camera from the recording settings panel', async () => {
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: '录制设置' }));
  fireEvent.click(screen.getByLabelText('切换摄像头'));

  expect(requestMediaSession).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole('status')).toHaveTextContent(
    '摄像头不可用，仍可继续录制白板和麦克风。',
  );
  expect(await screen.findByText('麦克风已就绪')).toBeInTheDocument();
});
```

将“shares microphone silent status”用例也改成从设置面板触发：

```tsx
render(<App />);

fireEvent.click(screen.getByRole('button', { name: '录制设置' }));
fireEvent.click(screen.getByLabelText('切换摄像头'));

expect(await screen.findByText('无麦克风')).toBeInTheDocument();
```

- [ ] **Step 2: 运行测试确认当前设置入口行为**

Run:

```bash
npm test -- src/App.test.tsx
```

Expected: 如果 Task 1 已完成，大概率 PASS；如果失败，应定位 `App.handleSettingsChange` 是否正确调用 `requestMediaSession`。

- [ ] **Step 3: 若测试失败，只修 App 调用链**

保持 `SettingsPanel` 为受控组件，不在 `SettingsPanel` 内调用浏览器媒体 API。需要满足：

```tsx
<SettingsPanel
  settings={recordingSettings}
  aspectRatioPresets={ASPECT_RATIO_PRESETS}
  onSettingsChange={handleSettingsChange}
/>
```

`handleSettingsChange` 继续负责：

```ts
const shouldEnableCamera = nextSettings.cameraEnabled && !wasCameraReady;
const shouldDisableCamera = !nextSettings.cameraEnabled && wasCameraReady;
```

如果开启失败，必须把 `cameraEnabled` 回滚为 `false`，避免设置面板显示“已开启”但没有预览。

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
npm test -- src/App.test.tsx
```

Expected: PASS。

## Task 3: 增强 useDraggable 边界和存储稳定性

**Files:**

- Create: `src/hooks/useDraggable.test.tsx`
- Modify: `src/hooks/useDraggable.ts`

- [ ] **Step 1: 写失败测试，覆盖拖动和持久化**

创建 `src/hooks/useDraggable.test.tsx`：

```tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDraggable } from './useDraggable';

function DraggableBox({ storageKey }: { storageKey?: string }) {
  const draggable = useDraggable({
    initialPosition: { x: 100, y: 120 },
    storageKey,
    boundaryPadding: 20,
  });

  return (
    <div
      data-testid="draggable-box"
      style={{
        position: 'absolute',
        left: draggable.position.x,
        top: draggable.position.y,
      }}
      {...draggable.handlers}
    >
      box
    </div>
  );
}

describe('useDraggable', () => {
  it('updates position while dragging', () => {
    render(<DraggableBox />);
    const box = screen.getByTestId('draggable-box');

    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 120,
      width: 104,
      height: 104,
      right: 204,
      bottom: 224,
      x: 100,
      y: 120,
      toJSON: vi.fn(),
    });

    fireEvent.mouseDown(box, { clientX: 110, clientY: 130 });
    fireEvent.mouseMove(document, { clientX: 210, clientY: 260 });
    fireEvent.mouseUp(document);

    expect(box).toHaveStyle({ left: '200px', top: '250px' });
  });

  it('loads and saves position when storage is available', () => {
    const storage = {
      getItem: vi.fn(() => JSON.stringify({ x: 320, y: 240 })),
      setItem: vi.fn(),
    };
    const originalLocalStorage = Object.getOwnPropertyDescriptor(
      window,
      'localStorage',
    );

    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: storage,
    });

    try {
      render(<DraggableBox storageKey="cameraPreviewPosition" />);

      expect(screen.getByTestId('draggable-box')).toHaveStyle({
        left: '320px',
        top: '240px',
      });
      expect(storage.setItem).toHaveBeenCalledWith(
        'cameraPreviewPosition',
        JSON.stringify({ x: 320, y: 240 }),
      );
    } finally {
      if (originalLocalStorage) {
        Object.defineProperty(window, 'localStorage', originalLocalStorage);
      }
    }
  });
});
```

- [ ] **Step 2: 运行测试确认失败或暴露问题**

Run:

```bash
npm test -- src/hooks/useDraggable.test.tsx
```

Expected: 可能 FAIL，原因包括 `globalThis.localStorage` 在测试环境不可用，或边界/样式断言不稳定。

- [ ] **Step 3: 修改 useDraggable 的 storage 访问**

在 `src/hooks/useDraggable.ts` 中增加安全 storage helper：

```ts
function getBrowserStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
```

读取时使用：

```ts
const storage = getBrowserStorage();

if (storageKey && storage) {
  const saved = storage.getItem(storageKey);
  // existing parse flow
}
```

保存时使用：

```ts
useEffect(() => {
  const storage = getBrowserStorage();

  if (!storageKey || !storage) {
    return;
  }

  storage.setItem(storageKey, JSON.stringify(position));
}, [position, storageKey]);
```

- [ ] **Step 4: 增强边界计算**

当前 hook 只限制 `left/top`，没有扣除元素宽高。修改 `handleMouseMove`：

```ts
const element = draggingElementRef.current;
const elementRect = element?.getBoundingClientRect();
const elementWidth = elementRect?.width ?? 0;
const elementHeight = elementRect?.height ?? 0;

newX = Math.max(
  boundaryPadding,
  Math.min(newX, windowWidth - elementWidth - boundaryPadding),
);
newY = Math.max(
  boundaryPadding,
  Math.min(newY, windowHeight - elementHeight - boundaryPadding),
);
```

并在 `handleMouseDown` 中记录：

```ts
draggingElementRef.current = e.currentTarget as HTMLElement;
```

`handleMouseUp` 中清理：

```ts
draggingElementRef.current = null;
```

- [ ] **Step 5: 运行 hook 测试确认通过**

Run:

```bash
npm test -- src/hooks/useDraggable.test.tsx
```

Expected: PASS。

## Task 4: 让摄像头圆形头像可拖动

**Files:**

- Modify: `src/components/CameraBubble.test.tsx`
- Modify: `src/components/CameraBubble.tsx`
- Modify: `src/styles/global.css`

- [ ] **Step 1: 写失败测试，确认圆形预览可以拖动**

在 `src/components/CameraBubble.test.tsx` 增加：

```tsx
it('lets the ready camera preview be dragged around the canvas', () => {
  const stream = {
    getTracks: vi.fn(() => [{ stop: vi.fn() }]),
  } as unknown as MediaStream;

  render(
    <CameraBubble
      session={createReadySession(stream)}
      onSessionChange={vi.fn()}
    />,
  );

  const stack = screen.getByLabelText('DrawTake 摄像头控件');

  vi.spyOn(stack, 'getBoundingClientRect').mockReturnValue({
    left: 100,
    top: 120,
    width: 104,
    height: 104,
    right: 204,
    bottom: 224,
    x: 100,
    y: 120,
    toJSON: vi.fn(),
  });

  fireEvent.mouseDown(stack, { clientX: 110, clientY: 130 });
  fireEvent.mouseMove(document, { clientX: 260, clientY: 310 });
  fireEvent.mouseUp(document);

  expect(stack).toHaveStyle({ left: '250px', top: '300px' });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/components/CameraBubble.test.tsx
```

Expected: FAIL。当前 `.camera-bubble-stack` 使用 `right/bottom` 固定定位，没有绑定 `useDraggable`。

- [ ] **Step 3: 在 CameraBubble 中使用 useDraggable**

修改 `src/components/CameraBubble.tsx`：

```tsx
import { useDraggable } from '../hooks/useDraggable';
```

在组件内增加：

```ts
const draggable = useDraggable({
  initialPosition: {
    x: window.innerWidth - 124,
    y: window.innerHeight - 124,
  },
  storageKey: 'cameraPreviewPosition',
  boundaryPadding: 20,
});
```

给 `<aside>` 增加 style 和 handlers：

```tsx
<aside
  className="camera-bubble-stack"
  aria-label="DrawTake 摄像头控件"
  style={{
    left: draggable.position.x,
    top: draggable.position.y,
    cursor: draggable.isDragging ? 'grabbing' : 'grab',
  }}
  {...(isCameraReady ? draggable.handlers : {})}
>
```

注意：只有 `isCameraReady` 时允许拖动，warning-only 状态不需要拖动。

- [ ] **Step 4: 阻止关闭按钮触发拖动**

给关闭按钮增加 `onMouseDown`：

```tsx
onMouseDown={(event) => {
  event.stopPropagation();
}}
```

保留 `onClick={handleDisableCamera}`。

- [ ] **Step 5: 更新 CSS 定位**

修改 `src/styles/global.css`：

```css
.camera-bubble-stack {
  position: absolute;
  z-index: 11;
  display: grid;
  justify-items: end;
  gap: 10px;
  touch-action: none;
}

.camera-bubble-preview {
  position: relative;
  background: #111827;
  cursor: inherit;
}
```

删除 `.camera-bubble-stack` 上的固定：

```css
right: 20px;
bottom: 20px;
```

- [ ] **Step 6: 运行组件测试确认通过**

Run:

```bash
npm test -- src/components/CameraBubble.test.tsx
```

Expected: PASS。

## Task 5: 验证录制合成仍使用摄像头流

**Files:**

- Modify: `src/App.test.tsx`
- Inspect: `src/features/recording/RecordingCanvas.tsx`

- [ ] **Step 1: 增加 App 级回归测试**

在 `src/App.test.tsx` 增加或调整测试，确保设置面板开启摄像头后，`RecordingCanvas` 仍可接收 camera stream。建议断言可见头像出现：

```tsx
it('shows the draggable camera preview after enabling camera from settings', async () => {
  const cameraStream = {
    getTracks: vi.fn(() => [{ stop: vi.fn() }]),
  } as unknown as MediaStream;

  vi.mocked(requestMediaSession).mockResolvedValueOnce({
    stream: cameraStream,
    cameraStream,
    camera: { status: 'ready' },
    microphone: { status: 'ready' },
  });

  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: '录制设置' }));
  fireEvent.click(screen.getByLabelText('切换摄像头'));

  expect(await screen.findByLabelText('摄像头真人预览')).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: '开启摄像头' }),
  ).not.toBeInTheDocument();
});
```

- [ ] **Step 2: 运行 App 测试**

Run:

```bash
npm test -- src/App.test.tsx
```

Expected: PASS。

## Task 6: 全量验证和浏览器走查

**Files:**

- No code changes expected.

- [ ] **Step 1: 运行全量自动化验证**

Run:

```bash
npm test
npm run lint
npm run format:check
npm run build
```

Expected:

- `npm test` PASS。
- `npm run lint` PASS。
- `npm run format:check` PASS。
- `npm run build` PASS。若仍出现 Vite 大 chunk warning，记录为现有体积提示，不作为本任务失败。

- [ ] **Step 2: 启动本地服务**

Run:

```bash
npm run dev -- --host 127.0.0.1
```

Expected: Vite 提供本地 URL，例如 `http://127.0.0.1:5173/`。

- [ ] **Step 3: 浏览器手动/自动走查**

在浏览器中验证：

1. 初始页面右下角不再显示圆形视频开关。
2. 点击录制控制条的设置按钮，打开录制设置面板。
3. 点击“摄像头”开关后，请求摄像头权限。
4. 摄像头开启后，右下角出现圆形真人头像。
5. 拖动圆形头像，位置跟随鼠标移动。
6. 刷新页面后，如果摄像头重新开启，头像使用上次保存位置。
7. 点击头像上的关闭按钮，摄像头关闭，头像消失。

## Self-Review

- 需求 1“右下角的视频开关删除”：Task 1 和 Task 2 覆盖。
- 需求 2“打开摄像头后圆形头像可移动”：Task 3 和 Task 4 覆盖。
- 录制链路不回退：Task 5 覆盖。
- 自动化和浏览器验证：Task 6 覆盖。
- 无占位符：计划中没有 TBD/TODO/稍后实现。
- 类型一致性：继续使用 `MediaSessionState`、`useDraggable`、`CameraBubble`、`recordingSettings.cameraEnabled`，没有引入新的领域状态源。
