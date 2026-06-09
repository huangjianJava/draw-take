# 录制范围内摄像头位置实施计划

> **面向 agentic workers：** 建议使用 `superpowers:executing-plans` 逐步执行。本需求是现有“录制范围确认”的小型增强，不建议使用完整 subagent 双审查流程。步骤使用 checkbox（`- [ ]`）跟踪。

**目标：** 用户进入录制范围确认时，摄像头圆形预览默认出现在最终视频内容框内右下角，可在框内拖动，并且本次录制输出使用同一位置。

**架构：** 将摄像头位置拆成“普通编辑态位置”和“本次录制确认态位置”。普通 `CameraBubble` 继续负责编辑态浮窗；`RecordingRangePreview` 在确认态内渲染一个独立的摄像头预览，位置使用框内相对坐标且不持久化；`App` 保存本次确认态的临时头像位置，并在确认录制后传给 `RecordingCanvas`。`RecordingCanvas` 根据临时相对坐标把预览位置映射到导出 canvas 像素坐标，保证用户看到的位置就是最终视频里的位置。

**技术栈：** React 18、TypeScript、Testing Library、Vitest、Canvas 2D API、CSS absolute positioning、现有 `MediaSessionState` 和 `RecordingCanvasSize`。

---

## 需求范围

本计划覆盖：

- 录制范围确认框出现时，如果摄像头已开启，在绿色内容框内显示圆形摄像头预览。
- 确认态摄像头默认位于内容框内右下角，保留固定安全边距。
- 用户可拖动确认态摄像头，但拖动范围限制在绿色内容框内部。
- 确认态摄像头位置只对本次录制生效，不写入 localStorage。
- 用户点击确认框里的“开始录制”后，导出视频里的摄像头位置和确认框里的位置一致。
- 用户取消范围确认或录制结束后，临时位置清空；下次进入范围确认重新回到右下角。

本计划不覆盖：

- 普通编辑态 `CameraBubble` 位置持久化策略调整。
- 录制范围框拖拽或缩放。
- 多摄像头设备选择。
- 录制中继续拖动摄像头位置。

## 当前问题

当前实现有两套互不联动的位置：

```text
普通编辑态 CameraBubble
  -> useDraggable
  -> 按视口定位
  -> 可保存到 localStorage

RecordingCanvas
  -> getCameraAvatarLayout(canvasSize)
  -> 在导出 canvas 中固定绘制摄像头
```

进入录制范围确认后：

- `CameraBubble` 仍然是页面级浮层，所以可能落在绿色内容框之外。
- `RecordingRangePreview` 只画内容框，不接管摄像头预览。
- `RecordingCanvas` 不知道用户在确认框中希望摄像头放在哪里。

目标调用链：

```text
用户点击开始录制
  -> App 打开 RecordingRangePreview
  -> RecordingRangePreview 接收 mediaSession.cameraStream
  -> 如果摄像头 ready，显示框内圆形预览
  -> 默认相对位置为右下角
  -> 用户拖动，位置被限制在 frame 内
  -> RecordingRangePreview.onCameraPositionChange(nextPosition)
  -> App 保存本次临时 cameraOverlayPosition
  -> 用户点击确认开始录制
  -> App 把 cameraOverlayPosition 传给 RecordingCanvas
  -> RecordingCanvas 按相对位置绘制摄像头
  -> 录制停止、取消或下次重新打开时清空临时位置
```

## 坐标约定

新增统一类型：

```ts
export type RecordingCameraOverlayPosition = {
  x: number;
  y: number;
};
```

含义：

- `x`、`y` 是摄像头圆形预览左上角相对于录制内容框的比例位置。
- 取值范围是 `0` 到 `1`。
- `x = 1` 表示左上角贴近内容框最右边界，实际计算时需要减去头像直径。
- `y = 1` 表示左上角贴近内容框最下边界，实际计算时需要减去头像直径。

默认值：

```ts
export const DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION = {
  x: 1,
  y: 1,
} satisfies RecordingCameraOverlayPosition;
```

默认右下角的实际像素位置由组件根据内容框尺寸、头像尺寸和安全边距计算。

## 文件结构

- Create: `src/features/recording/recordingCameraOverlay.ts`
  - 定义 `RecordingCameraOverlayPosition`。
  - 定义默认右下角相对位置。
  - 提供 `getRecordingCameraOverlayCanvasLayout`，把相对位置映射为导出 canvas 绘制布局。
- Create: `src/features/recording/recordingCameraOverlay.test.ts`
  - 覆盖默认右下角、左上角、边界 clamp。
- Modify: `src/features/recording/RecordingCanvas.tsx`
  - 新增 `cameraOverlayPosition?: RecordingCameraOverlayPosition` prop。
  - 有传入位置时使用 `getRecordingCameraOverlayCanvasLayout`；否则保留现有 `getCameraAvatarLayout` 默认位置。
- Modify: `src/features/recording/RecordingCanvas.test.tsx`
  - 覆盖传入右下角相对位置时，摄像头绘制在导出 canvas 右下角。
- Modify: `src/components/RecordingRangePreview.tsx`
  - 接收 `cameraStream`、`cameraPosition`、`onCameraPositionChange`。
  - 在录制内容框内渲染可拖动圆形摄像头预览。
  - 拖动只更新本次临时位置，不调用 `useDraggable` 的 localStorage 逻辑。
- Modify: `src/components/RecordingRangePreview.test.tsx`
  - 覆盖摄像头默认在内容框内。
  - 覆盖拖动时调用 `onCameraPositionChange`。
- Modify: `src/App.tsx`
  - 新增 `recordingCameraOverlayPosition` 临时状态。
  - 打开确认框时重置为默认右下角。
  - 取消、停止、生成预览后清空。
  - 确认录制时传给 `RecordingCanvas`。
  - 确认态打开时隐藏普通 `CameraBubble`，避免出现两个头像。
- Modify: `src/App.test.tsx`
  - 覆盖确认框内出现摄像头预览。
  - 覆盖取消后下次仍回到默认右下角。
- Modify: `src/styles/global.css`
  - 增加确认态摄像头预览样式和拖动 cursor。

## Task 1: 增加录制头像相对位置模型

**Files:**

- Create: `src/features/recording/recordingCameraOverlay.ts`
- Create: `src/features/recording/recordingCameraOverlay.test.ts`

- [ ] **Step 1: 写失败测试**

Create `src/features/recording/recordingCameraOverlay.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION,
  getRecordingCameraOverlayCanvasLayout,
} from './recordingCameraOverlay';

describe('recordingCameraOverlay', () => {
  it('places the default camera overlay in the bottom-right of the recording canvas', () => {
    expect(
      getRecordingCameraOverlayCanvasLayout({
        canvasSize: { width: 1280, height: 720 },
        position: DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION,
      }),
    ).toEqual({
      centerX: 1176,
      centerY: 616,
      radius: 72,
      diameter: 144,
      borderWidth: 6,
    });
  });

  it('maps a top-left position into the recording canvas with a safe margin', () => {
    expect(
      getRecordingCameraOverlayCanvasLayout({
        canvasSize: { width: 1280, height: 720 },
        position: { x: 0, y: 0 },
      }),
    ).toEqual({
      centerX: 104,
      centerY: 104,
      radius: 72,
      diameter: 144,
      borderWidth: 6,
    });
  });

  it('clamps out-of-range positions into the recording canvas', () => {
    expect(
      getRecordingCameraOverlayCanvasLayout({
        canvasSize: { width: 720, height: 1280 },
        position: { x: 2, y: -1 },
      }),
    ).toEqual({
      centerX: 616,
      centerY: 104,
      radius: 72,
      diameter: 144,
      borderWidth: 6,
    });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/features/recording/recordingCameraOverlay.test.ts
```

Expected: FAIL，原因是模块不存在。

- [ ] **Step 3: 实现位置模型**

Create `src/features/recording/recordingCameraOverlay.ts`:

```ts
import {
  type CameraAvatarLayout,
  getCameraAvatarLayout,
} from './cameraAvatarLayout';

type RecordingCanvasSize = {
  width: number;
  height: number;
};

export type RecordingCameraOverlayPosition = {
  x: number;
  y: number;
};

export const DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION: RecordingCameraOverlayPosition =
  {
    x: 1,
    y: 1,
  };

const RECORDING_CAMERA_OVERLAY_MARGIN = 32;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function getRecordingCameraOverlayCanvasLayout({
  canvasSize,
  position,
}: {
  canvasSize: RecordingCanvasSize;
  position: RecordingCameraOverlayPosition;
}): CameraAvatarLayout {
  const baseLayout = getCameraAvatarLayout(canvasSize);
  const maxLeft =
    canvasSize.width - baseLayout.diameter - RECORDING_CAMERA_OVERLAY_MARGIN;
  const maxTop =
    canvasSize.height - baseLayout.diameter - RECORDING_CAMERA_OVERLAY_MARGIN;
  const minLeft = RECORDING_CAMERA_OVERLAY_MARGIN;
  const minTop = RECORDING_CAMERA_OVERLAY_MARGIN;
  const normalizedX = clamp(position.x, 0, 1);
  const normalizedY = clamp(position.y, 0, 1);
  const left = minLeft + (maxLeft - minLeft) * normalizedX;
  const top = minTop + (maxTop - minTop) * normalizedY;

  return {
    ...baseLayout,
    centerX: Math.round(left + baseLayout.radius),
    centerY: Math.round(top + baseLayout.radius),
  };
}
```

- [ ] **Step 4: 运行模型测试**

Run:

```bash
npm test -- src/features/recording/recordingCameraOverlay.test.ts
```

Expected: PASS。

## Task 2: 让 RecordingCanvas 使用本次确认态头像位置

**Files:**

- Modify: `src/features/recording/RecordingCanvas.tsx`
- Modify: `src/features/recording/RecordingCanvas.test.tsx`

- [ ] **Step 1: 写失败测试**

Append to `src/features/recording/RecordingCanvas.test.tsx`:

```tsx
it('draws the camera avatar at the confirmed recording range position', () => {
  const drawImage = vi.fn();
  const translate = vi.fn();
  const scale = vi.fn();
  const stream = {
    getTracks: vi.fn(() => []),
  } as unknown as MediaStream;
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
      drawImage,
      fill: vi.fn(),
      fillRect: vi.fn(),
      restore: vi.fn(),
      save: vi.fn(),
      scale,
      translate,
    } as unknown as CanvasRenderingContext2D);

  try {
    const { unmount } = render(
      <RecordingCanvas
        isRecording
        cameraStream={stream}
        cameraOverlayPosition={{ x: 1, y: 1 }}
        canvasSize={{ width: 1280, height: 720 }}
        onCanvasReady={vi.fn()}
      />,
    );

    expect(translate).toHaveBeenCalledWith(2352, 0);
    expect(scale).toHaveBeenCalledWith(-1, 1);
    expect(drawImage).toHaveBeenCalledWith(
      expect.any(HTMLVideoElement),
      1104,
      544,
      144,
      144,
    );

    unmount();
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

Expected: FAIL，原因是 `cameraOverlayPosition` prop 尚未定义。

- [ ] **Step 3: 接入 layout 函数**

Modify `src/features/recording/RecordingCanvas.tsx`:

```tsx
import {
  getRecordingCameraOverlayCanvasLayout,
  type RecordingCameraOverlayPosition,
} from './recordingCameraOverlay';
```

Add prop:

```tsx
cameraOverlayPosition?: RecordingCameraOverlayPosition;
```

In component params:

```tsx
cameraOverlayPosition,
```

Replace camera layout selection:

```tsx
const cameraLayout = cameraOverlayPosition
  ? getRecordingCameraOverlayCanvasLayout({
      canvasSize,
      position: cameraOverlayPosition,
    })
  : getCameraAvatarLayout(canvasSize);
```

Update effect dependencies:

```tsx
}, [cameraStream, isRecording, cursorHighlightEnabled, canvasSize, cameraOverlayPosition]);
```

- [ ] **Step 4: 运行 RecordingCanvas 测试**

Run:

```bash
npm test -- src/features/recording/RecordingCanvas.test.tsx
```

Expected: PASS。

## Task 3: 在 RecordingRangePreview 内渲染并拖动摄像头

**Files:**

- Modify: `src/components/RecordingRangePreview.tsx`
- Modify: `src/components/RecordingRangePreview.test.tsx`
- Modify: `src/styles/global.css`

- [ ] **Step 1: 写失败测试**

Add to `src/components/RecordingRangePreview.test.tsx`:

```tsx
it('shows a camera preview inside the recording frame when the camera is ready', () => {
  const stream = {
    getTracks: vi.fn(() => []),
  } as unknown as MediaStream;

  render(
    <RecordingRangePreview
      canvasSize={{ width: 1280, height: 720 }}
      cameraStream={stream}
      cameraPosition={{ x: 1, y: 1 }}
      onCameraPositionChange={vi.fn()}
      onCancel={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  expect(screen.getByLabelText('录制范围内摄像头预览')).toBeInTheDocument();
  expect(screen.getByLabelText('录制范围内摄像头预览')).toHaveStyle({
    left: 'calc(100% - 176px)',
    top: 'calc(100% - 176px)',
  });
});

it('updates the temporary camera position while dragging inside the recording frame', () => {
  const onCameraPositionChange = vi.fn();
  const stream = {
    getTracks: vi.fn(() => []),
  } as unknown as MediaStream;

  render(
    <RecordingRangePreview
      canvasSize={{ width: 1280, height: 720 }}
      cameraStream={stream}
      cameraPosition={{ x: 1, y: 1 }}
      onCameraPositionChange={onCameraPositionChange}
      onCancel={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const frame = screen.getByLabelText('录制内容范围');
  const camera = screen.getByLabelText('录制范围内摄像头预览');

  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue({
    left: 100,
    top: 100,
    width: 1000,
    height: 600,
    right: 1100,
    bottom: 700,
    x: 100,
    y: 100,
    toJSON: vi.fn(),
  });
  vi.spyOn(camera, 'getBoundingClientRect').mockReturnValue({
    left: 924,
    top: 424,
    width: 144,
    height: 144,
    right: 1068,
    bottom: 568,
    x: 924,
    y: 424,
    toJSON: vi.fn(),
  });

  fireEvent.mouseDown(camera, { clientX: 940, clientY: 440 });
  fireEvent.mouseMove(document, { clientX: 300, clientY: 260 });
  fireEvent.mouseUp(document);

  expect(onCameraPositionChange).toHaveBeenLastCalledWith({
    x: expect.any(Number),
    y: expect.any(Number),
  });
});
```

- [ ] **Step 2: 实现组件 props 和拖动逻辑**

Modify `src/components/RecordingRangePreview.tsx`:

```tsx
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RecordingCameraOverlayPosition } from '../features/recording/recordingCameraOverlay';
```

Add props:

```tsx
cameraStream?: MediaStream;
cameraPosition?: RecordingCameraOverlayPosition;
onCameraPositionChange?: (position: RecordingCameraOverlayPosition) => void;
```

Add constants:

```tsx
const RECORDING_RANGE_CAMERA_SIZE = 144;
const RECORDING_RANGE_CAMERA_MARGIN = 32;
```

Use a video ref and set `srcObject`:

```tsx
const videoRef = useRef<HTMLVideoElement>(null);
const frameRef = useRef<HTMLDivElement>(null);
const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
const [isDraggingCamera, setIsDraggingCamera] = useState(false);

useEffect(() => {
  if (videoRef.current) {
    videoRef.current.srcObject = cameraStream ?? null;
  }
}, [cameraStream]);
```

Render camera inside `.recording-range-frame`:

```tsx
{
  cameraStream && cameraPosition ? (
    <button
      className="recording-range-camera"
      type="button"
      aria-label="录制范围内摄像头预览"
      style={{
        left: `calc(${cameraPosition.x * 100}% - ${
          cameraPosition.x *
          (RECORDING_RANGE_CAMERA_SIZE + RECORDING_RANGE_CAMERA_MARGIN)
        }px)`,
        top: `calc(${cameraPosition.y * 100}% - ${
          cameraPosition.y *
          (RECORDING_RANGE_CAMERA_SIZE + RECORDING_RANGE_CAMERA_MARGIN)
        }px)`,
        cursor: isDraggingCamera ? 'grabbing' : 'grab',
      }}
      onMouseDown={handleCameraMouseDown}
    >
      <video
        ref={videoRef}
        className="recording-range-camera-video"
        autoPlay
        muted
        playsInline
        aria-hidden="true"
      />
    </button>
  ) : null;
}
```

Implement drag handlers:

```tsx
const handleCameraMouseDown = (event: React.MouseEvent<HTMLButtonElement>) => {
  const rect = event.currentTarget.getBoundingClientRect();

  event.preventDefault();
  setDragOffset({
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  });
  setIsDraggingCamera(true);
};

useEffect(() => {
  if (!isDraggingCamera) {
    return undefined;
  }

  const handleMouseMove = (event: MouseEvent) => {
    const frameRect = frameRef.current?.getBoundingClientRect();

    if (!frameRect) {
      return;
    }

    const minLeft = RECORDING_RANGE_CAMERA_MARGIN;
    const minTop = RECORDING_RANGE_CAMERA_MARGIN;
    const maxLeft =
      frameRect.width -
      RECORDING_RANGE_CAMERA_SIZE -
      RECORDING_RANGE_CAMERA_MARGIN;
    const maxTop =
      frameRect.height -
      RECORDING_RANGE_CAMERA_SIZE -
      RECORDING_RANGE_CAMERA_MARGIN;
    const nextLeft = Math.min(
      Math.max(event.clientX - frameRect.left - dragOffset.x, minLeft),
      maxLeft,
    );
    const nextTop = Math.min(
      Math.max(event.clientY - frameRect.top - dragOffset.y, minTop),
      maxTop,
    );

    onCameraPositionChange?.({
      x: maxLeft === minLeft ? 0 : (nextLeft - minLeft) / (maxLeft - minLeft),
      y: maxTop === minTop ? 0 : (nextTop - minTop) / (maxTop - minTop),
    });
  };

  const handleMouseUp = () => {
    setIsDraggingCamera(false);
  };

  document.addEventListener('mousemove', handleMouseMove);
  document.addEventListener('mouseup', handleMouseUp);

  return () => {
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  };
}, [dragOffset.x, dragOffset.y, isDraggingCamera, onCameraPositionChange]);
```

- [ ] **Step 3: 增加样式**

Append to `src/styles/global.css`:

```css
.recording-range-camera {
  position: absolute;
  overflow: hidden;
  width: 144px;
  height: 144px;
  border: 2px solid #ffffff;
  border-radius: 50%;
  padding: 0;
  background: #111827;
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.2);
}

.recording-range-camera-video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  transform: scaleX(-1);
}
```

- [ ] **Step 4: 运行组件测试**

Run:

```bash
npm test -- src/components/RecordingRangePreview.test.tsx
```

Expected: PASS。

## Task 4: App 接入本次临时摄像头位置

**Files:**

- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`

- [ ] **Step 1: 写失败测试**

Add to `src/App.test.tsx`:

```tsx
it('shows the camera preview inside the recording range while confirming', async () => {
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

  fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

  expect(screen.queryByLabelText('摄像头真人预览')).not.toBeInTheDocument();
  expect(screen.getByLabelText('录制范围内摄像头预览')).toBeInTheDocument();
});
```

- [ ] **Step 2: 接入 App 临时状态**

Modify `src/App.tsx`:

```tsx
import {
  DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION,
  type RecordingCameraOverlayPosition,
} from './features/recording/recordingCameraOverlay';
```

Add state:

```tsx
const [recordingCameraOverlayPosition, setRecordingCameraOverlayPosition] =
  useState<RecordingCameraOverlayPosition | undefined>();
```

When opening preview:

```tsx
setRecordingCameraOverlayPosition(DEFAULT_RECORDING_CAMERA_OVERLAY_POSITION);
```

When canceling preview:

```tsx
setRecordingCameraOverlayPosition(undefined);
```

When stopping recording after preview generation path starts:

```tsx
setRecordingCameraOverlayPosition(undefined);
```

Pass to `RecordingCanvas`:

```tsx
cameraOverlayPosition = { recordingCameraOverlayPosition };
```

Pass to `RecordingRangePreview`:

```tsx
cameraStream={
  recordingSettings.cameraEnabled && mediaSession?.camera.status === 'ready'
    ? mediaSession.cameraStream
    : undefined
}
cameraPosition={recordingCameraOverlayPosition}
onCameraPositionChange={setRecordingCameraOverlayPosition}
```

Hide normal `CameraBubble` while confirming:

```tsx
{
  !isRangePreviewOpen ? (
    <CameraBubble session={mediaSession} onSessionChange={setMediaSession} />
  ) : null;
}
```

- [ ] **Step 3: 运行 App 测试**

Run:

```bash
npm test -- src/App.test.tsx
```

Expected: PASS。

## Task 5: 验证

**Files:**

- Modify if needed: `src/styles/global.css`

- [ ] **Step 1: 运行相关测试**

Run:

```bash
npm test -- src/features/recording/recordingCameraOverlay.test.ts src/features/recording/RecordingCanvas.test.tsx src/components/RecordingRangePreview.test.tsx src/App.test.tsx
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

Expected: PASS。Vite 如继续提示已有 chunk size warning，不视为本需求阻塞问题。

- [ ] **Step 6: 手动 QA**

浏览器中检查：

```text
开启摄像头
  -> 点击开始录制
  -> 确认普通摄像头浮窗消失
  -> 确认圆形摄像头出现在绿色内容框内右下角
  -> 拖动摄像头
  -> 确认只能在绿色内容框内移动
  -> 点击确认框内开始录制
  -> 停止录制
  -> 在导出预览里确认摄像头位置和确认框一致
```

再次检查：

```text
点击开始录制
  -> 拖动摄像头到左上
  -> 点击取消
  -> 再次点击开始录制
  -> 确认摄像头重新回到内容框右下角
```

Expected: 临时位置不持久化；普通编辑态浮窗位置不受确认态拖动影响。

## 自检

- 需求覆盖：框内默认右下角、框内拖动、本次生效、下次恢复默认、导出一致都已映射到任务。
- 范围控制：不改变普通 `CameraBubble` 的持久化逻辑，不增加录制中拖动。
- 类型一致：相对位置统一使用 `RecordingCameraOverlayPosition`，导出 canvas 使用同一位置模型映射。
- 风险点：当前工作区已有未提交改动，执行时只能暂存本计划相关文件，避免误提交旧改动。
