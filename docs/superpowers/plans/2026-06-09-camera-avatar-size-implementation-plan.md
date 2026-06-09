# Camera Avatar Size Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 DrawTake 的真人头像尺寸调整为适合白板讲解录制的克制默认值，并让录制合成画面随平台比例稳定缩放。

**Architecture:** 屏幕上的可拖动摄像头预览使用固定 144px 设计尺寸，保持工具界面中“讲解者存在感”但不抢白板空间。导出录制画面不再硬编码圆心和半径，而是通过纯函数根据录制 canvas 短边计算头像布局，默认直径为短边 20%，并限制在 128px 到 160px 之间。`RecordingCanvas` 只消费布局结果，尺寸规则独立可测。

**Tech Stack:** Vite 6、React 18、TypeScript 5、Canvas 2D API、Vitest、Testing Library、CSS。

---

## 需求范围

本计划覆盖：

- 将屏幕可拖动摄像头预览从当前 138px 调整为 144px。
- 将录制合成画面里的圆形摄像头从固定 `radius = 72` 改为按 canvas 尺寸计算。
- 对常见比例给出稳定输出：
  - 1280x720：直径 144px，半径 72px。
  - 720x1280：直径 144px，半径 72px。
  - 1080x1080：直径 160px，半径 80px。
  - 1080x1440：直径 160px，半径 80px。
- 保持左上角录制头像位置，增加足够边距，避免贴边。
- 保持头像白色边框、圆形裁剪和镜像视频效果。

本计划不覆盖：

- 用户手动调整头像大小。
- 录制头像位置拖拽并同步到导出视频。
- 方形/圆角矩形摄像头样式切换。
- 摄像头设备选择。

## 当前调用链

```text
SettingsPanel 摄像头开关
  -> App.handleSettingsChange
  -> requestMediaSession
  -> mediaSession.cameraStream
  -> CameraBubble 屏幕预览
  -> RecordingCanvas cameraStream
  -> canvas drawFrame
  -> 在合成 canvas 左上角绘制圆形摄像头
```

当前问题：

- `src/styles/global.css` 中 `.camera-bubble` 固定为 138px，接近目标但没有明确产品语义。
- `src/components/CameraBubble.tsx` 的拖拽初始位置使用 `window.innerWidth - 155`，和 CSS 尺寸耦合。
- `src/features/recording/RecordingCanvas.tsx` 中 `cameraX = 80`、`cameraY = 80`、`cameraRadius = 72` 是魔法数字；在方形和竖屏导出画面中缺少可解释的尺寸规则。

## 文件结构

- Create: `src/features/recording/cameraAvatarLayout.ts`
  - 提供录制合成头像布局的纯函数。
  - 集中维护默认直径比例、最小/最大直径、边框宽度和安全边距。
- Create: `src/features/recording/cameraAvatarLayout.test.ts`
  - 覆盖 16:9、9:16、1:1、3:4 和小尺寸自定义 canvas。
- Modify: `src/features/recording/RecordingCanvas.tsx`
  - 删除硬编码 `cameraX`、`cameraY`、`cameraRadius`、`borderWidth`。
  - 使用 `getCameraAvatarLayout(canvasSize)` 绘制圆形摄像头。
- Modify: `src/features/recording/RecordingCanvas.test.tsx`
  - 增加断言：录制头像按布局函数输出绘制。
- Modify: `src/components/CameraBubble.tsx`
  - 将屏幕预览尺寸常量化，拖拽初始位置根据 144px 计算。
- Modify: `src/components/CameraBubble.test.tsx`
  - 更新拖拽测试中的元素尺寸为 144px。
- Modify: `src/styles/global.css`
  - 将 `.camera-bubble` 宽高调整为 144px。
  - 保持 2px 白色边框和圆形阴影。

## Task 1: 抽出录制头像布局函数

**Files:**

- Create: `src/features/recording/cameraAvatarLayout.ts`
- Create: `src/features/recording/cameraAvatarLayout.test.ts`

- [ ] **Step 1: 写失败测试**

Create `src/features/recording/cameraAvatarLayout.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getCameraAvatarLayout } from './cameraAvatarLayout';

describe('cameraAvatarLayout', () => {
  it('uses a 144px avatar for a 1280x720 YouTube canvas', () => {
    expect(getCameraAvatarLayout({ width: 1280, height: 720 })).toEqual({
      centerX: 104,
      centerY: 104,
      radius: 72,
      diameter: 144,
      borderWidth: 6,
    });
  });

  it('uses a 144px avatar for a 720x1280 vertical canvas', () => {
    expect(getCameraAvatarLayout({ width: 720, height: 1280 })).toEqual({
      centerX: 104,
      centerY: 104,
      radius: 72,
      diameter: 144,
      borderWidth: 6,
    });
  });

  it('caps the avatar at 160px for square and taller social canvases', () => {
    expect(getCameraAvatarLayout({ width: 1080, height: 1080 })).toEqual({
      centerX: 112,
      centerY: 112,
      radius: 80,
      diameter: 160,
      borderWidth: 6,
    });

    expect(getCameraAvatarLayout({ width: 1080, height: 1440 })).toEqual({
      centerX: 112,
      centerY: 112,
      radius: 80,
      diameter: 160,
      borderWidth: 6,
    });
  });

  it('keeps very small custom canvases usable with the minimum avatar size', () => {
    expect(getCameraAvatarLayout({ width: 480, height: 270 })).toEqual({
      centerX: 88,
      centerY: 88,
      radius: 64,
      diameter: 128,
      borderWidth: 5,
    });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npm test -- src/features/recording/cameraAvatarLayout.test.ts
```

Expected: FAIL with import error for `./cameraAvatarLayout`.

- [ ] **Step 3: 实现布局函数**

Create `src/features/recording/cameraAvatarLayout.ts`:

```ts
type RecordingCanvasSize = {
  width: number;
  height: number;
};

export type CameraAvatarLayout = {
  centerX: number;
  centerY: number;
  radius: number;
  diameter: number;
  borderWidth: number;
};

const CAMERA_AVATAR_SIZE_RATIO = 0.2;
const CAMERA_AVATAR_MIN_DIAMETER = 128;
const CAMERA_AVATAR_MAX_DIAMETER = 160;
const CAMERA_AVATAR_MARGIN = 24;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function getCameraAvatarLayout(
  canvasSize: RecordingCanvasSize,
): CameraAvatarLayout {
  const shortSide = Math.min(canvasSize.width, canvasSize.height);
  const diameter = Math.round(
    clamp(
      shortSide * CAMERA_AVATAR_SIZE_RATIO,
      CAMERA_AVATAR_MIN_DIAMETER,
      CAMERA_AVATAR_MAX_DIAMETER,
    ),
  );
  const radius = diameter / 2;
  const borderWidth = clamp(Math.round(diameter * 0.04), 5, 6);
  const center = CAMERA_AVATAR_MARGIN + radius;

  return {
    centerX: center,
    centerY: center,
    radius,
    diameter,
    borderWidth,
  };
}
```

- [ ] **Step 4: 运行布局测试确认通过**

Run:

```bash
npm test -- src/features/recording/cameraAvatarLayout.test.ts
```

Expected: PASS.

- [ ] **Step 5: 提交本任务**

Run:

```bash
git add src/features/recording/cameraAvatarLayout.ts src/features/recording/cameraAvatarLayout.test.ts
git commit -m "feat: add camera avatar layout sizing"
```

Expected: commit succeeds with only these two files staged.

## Task 2: 在 RecordingCanvas 中使用布局函数

**Files:**

- Modify: `src/features/recording/RecordingCanvas.tsx`
- Modify: `src/features/recording/RecordingCanvas.test.tsx`

- [ ] **Step 1: 写失败测试，断言摄像头按 144px 布局绘制**

Append this test to `src/features/recording/RecordingCanvas.test.tsx`:

```tsx
it('draws the camera avatar using the product-sized recording layout', () => {
  const arc = vi.fn();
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
      arc,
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
        canvasSize={{ width: 1280, height: 720 }}
        onCanvasReady={vi.fn()}
      />,
    );

    expect(arc).toHaveBeenCalledWith(104, 104, 78, 0, Math.PI * 2);
    expect(arc).toHaveBeenCalledWith(104, 104, 72, 0, Math.PI * 2);
    expect(translate).toHaveBeenCalledWith(208, 0);
    expect(scale).toHaveBeenCalledWith(-1, 1);
    expect(drawImage).toHaveBeenCalledWith(
      expect.any(HTMLVideoElement),
      32,
      32,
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

Expected: FAIL because current code draws the avatar at `centerX = 80` and `centerY = 80`.

- [ ] **Step 3: 更新 RecordingCanvas 导入**

At the top of `src/features/recording/RecordingCanvas.tsx`, add:

```tsx
import { getCameraAvatarLayout } from './cameraAvatarLayout';
```

- [ ] **Step 4: 替换硬编码摄像头绘制逻辑**

In `src/features/recording/RecordingCanvas.tsx`, replace the current camera block inside `drawFrame` with:

```tsx
      if (videoRef.current && cameraStream) {
        const cameraLayout = getCameraAvatarLayout(canvasSize);

        context.save();

        context.beginPath();
        context.arc(
          cameraLayout.centerX,
          cameraLayout.centerY,
          cameraLayout.radius + cameraLayout.borderWidth,
          0,
          Math.PI * 2,
        );
        context.fillStyle = '#ffffff';
        context.fill();

        context.beginPath();
        context.arc(
          cameraLayout.centerX,
          cameraLayout.centerY,
          cameraLayout.radius,
          0,
          Math.PI * 2,
        );
        context.clip();

        context.save();
        context.translate(cameraLayout.centerX * 2, 0);
        context.scale(-1, 1);
        context.drawImage(
          videoRef.current,
          cameraLayout.centerX - cameraLayout.radius,
          cameraLayout.centerY - cameraLayout.radius,
          cameraLayout.diameter,
          cameraLayout.diameter,
        );
        context.restore();

        context.restore();
      }
```

- [ ] **Step 5: 更新 effect 依赖**

In the same file, update the draw effect dependency array:

```tsx
  }, [cameraStream, isRecording, cursorHighlightEnabled, canvasSize]);
```

- [ ] **Step 6: 补齐测试 mock 的 canvas 方法**

In existing `src/features/recording/RecordingCanvas.test.tsx` tests that mock `CanvasRenderingContext2D`, add these no-op methods when missing:

```tsx
scale: vi.fn(),
translate: vi.fn(),
```

Expected: all context mocks include every method called by the camera path.

- [ ] **Step 7: 运行 RecordingCanvas 测试确认通过**

Run:

```bash
npm test -- src/features/recording/RecordingCanvas.test.tsx
```

Expected: PASS.

- [ ] **Step 8: 提交本任务**

Run:

```bash
git add src/features/recording/RecordingCanvas.tsx src/features/recording/RecordingCanvas.test.tsx
git commit -m "feat: size recording camera avatar by canvas"
```

Expected: commit succeeds with only these two files staged.

## Task 3: 同步屏幕预览头像尺寸

**Files:**

- Modify: `src/components/CameraBubble.tsx`
- Modify: `src/components/CameraBubble.test.tsx`
- Modify: `src/styles/global.css`

- [ ] **Step 1: 写失败测试，拖拽边界使用 144px 头像尺寸**

In `src/components/CameraBubble.test.tsx`, update the `getBoundingClientRect` mock in the drag test:

```tsx
vi.spyOn(stack, 'getBoundingClientRect').mockReturnValue({
  left: 100,
  top: 120,
  width: 144,
  height: 144,
  right: 244,
  bottom: 264,
  x: 100,
  y: 120,
  toJSON: vi.fn(),
});
```

Add this assertion to the circular preview test:

```tsx
expect(screen.getByLabelText('摄像头真人预览').parentElement).toHaveClass(
  'camera-bubble',
  'camera-bubble-preview',
);
```

- [ ] **Step 2: 运行组件测试确认当前行为**

Run:

```bash
npm test -- src/components/CameraBubble.test.tsx
```

Expected: PASS or FAIL depending on current drag boundary implementation. Continue with implementation either way; this test locks the expected visual box at 144px.

- [ ] **Step 3: 将 CameraBubble 初始位置改为常量计算**

In `src/components/CameraBubble.tsx`, add constants above `getMediaWarning`:

```tsx
const CAMERA_PREVIEW_SIZE = 144;
const CAMERA_PREVIEW_OFFSET = 20;
```

Replace the `useDraggable` initial position with:

```tsx
  const draggable = useDraggable({
    initialPosition: {
      x: window.innerWidth - CAMERA_PREVIEW_SIZE - CAMERA_PREVIEW_OFFSET,
      y: window.innerHeight - CAMERA_PREVIEW_SIZE - CAMERA_PREVIEW_OFFSET,
    },
    storageKey: 'cameraPreviewPosition',
    boundaryPadding: CAMERA_PREVIEW_OFFSET,
  });
```

- [ ] **Step 4: 更新 CSS 头像尺寸**

In `src/styles/global.css`, replace the `.camera-bubble` width and height block with:

```css
.camera-bubble {
  overflow: hidden;
  width: 144px;
  height: 144px;
  border: 2px solid #ffffff;
  border-radius: 50%;
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.2);
}
```

- [ ] **Step 5: 运行组件测试确认通过**

Run:

```bash
npm test -- src/components/CameraBubble.test.tsx
```

Expected: PASS.

- [ ] **Step 6: 提交本任务**

Run:

```bash
git add src/components/CameraBubble.tsx src/components/CameraBubble.test.tsx src/styles/global.css
git commit -m "feat: tune camera preview avatar size"
```

Expected: commit succeeds with only these three files staged.

## Task 4: App 调用链和全量验证

**Files:**

- Modify if needed: `src/App.test.tsx`
- Read only: `src/App.tsx`

- [ ] **Step 1: 确认 App 调用链不需要新增状态**

Read `src/App.tsx` and verify this chain still holds:

```text
recordingSettings.cameraEnabled
  -> mediaSession?.cameraStream
  -> RecordingCanvas cameraStream
  -> getCameraAvatarLayout(canvasSize)
```

Expected: no new App state is needed. The avatar size is derived from `canvasSize`, not stored in `RecordingSettings`.

- [ ] **Step 2: 如 App 测试已有 canvas 尺寸断言，补充摄像头开启链路断言**

If `src/App.test.tsx` already has a test named `shows the draggable camera preview after enabling camera from settings`, keep it focused on screen preview visibility:

```tsx
expect(screen.getByLabelText('摄像头真人预览')).toBeInTheDocument();
expect(screen.getByLabelText('DrawTake 摄像头控件')).toBeInTheDocument();
```

Do not assert implementation details of `getCameraAvatarLayout` in App tests; that belongs in `cameraAvatarLayout.test.ts` and `RecordingCanvas.test.tsx`.

- [ ] **Step 3: 运行相关测试**

Run:

```bash
npm test -- src/features/recording/cameraAvatarLayout.test.ts src/features/recording/RecordingCanvas.test.tsx src/components/CameraBubble.test.tsx src/App.test.tsx
```

Expected: PASS.

- [ ] **Step 4: 运行 lint**

Run:

```bash
npm run lint
```

Expected: PASS with no ESLint errors.

- [ ] **Step 5: 运行格式检查**

Run:

```bash
npm run format:check
```

Expected: PASS.

- [ ] **Step 6: 运行构建**

Run:

```bash
npm run build
```

Expected: PASS and Vite emits the production build summary.

- [ ] **Step 7: 提交最终测试调整**

Only if `src/App.test.tsx` changed in this task, run:

```bash
git add src/App.test.tsx
git commit -m "test: cover camera avatar preview flow"
```

Expected: commit succeeds with only `src/App.test.tsx` staged. If no file changed in this task, skip this commit.

## Manual QA

- [ ] **Step 1: 启动开发服务**

Run:

```bash
npm run dev
```

Expected: Vite prints a local URL, usually `http://localhost:5173/`.

- [ ] **Step 2: 打开设置并开启摄像头**

In the browser:

```text
打开录制设置
  -> 开启摄像头
  -> 授权摄像头
  -> 确认可拖动圆形头像显示为约 144px
```

Expected: 头像明显可见，但不遮挡底部录制控制条和白板主要区域。

- [ ] **Step 3: 检查录制导出画面**

In the browser:

```text
开始录制
  -> 在白板上画几笔
  -> 停止录制
  -> 在导出预览里检查左上角真人头像
```

Expected: 16:9 默认画布中头像直径约 144px，左上边距约 32px，白色边框清晰，画面不贴边。

- [ ] **Step 4: 检查竖屏和方形比例**

In the browser:

```text
打开录制设置
  -> 分别选择 抖音 9:16、正方形 1:1、小红书 3:4
  -> 开始并停止短录制
  -> 检查导出预览
```

Expected: 竖屏头像仍为 144px；方形和小红书画布头像为 160px 上限，不会继续放大。

## Self-Review

- Spec coverage: 覆盖了产品定位对应的默认尺寸、屏幕预览、录制合成画面、测试和手动 QA。
- Placeholder scan: 本计划不包含 TBD、TODO、implement later 或未定义函数。
- Type consistency: `RecordingCanvasSize`、`CameraAvatarLayout`、`getCameraAvatarLayout` 在测试和实现步骤中命名一致。
- Scope check: 计划只处理头像尺寸，不引入用户可配置大小或位置同步，范围适合一次小型实现。
