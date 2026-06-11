# Recording Frame Aspect Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复录制导出视频里白板画面被压缩、和录制中黑框内画面不一致的问题。

**Architecture:** 先把录制合成画布的绘制抽成可测试的纯函数，保证任何 source canvas 都不会被强行拉伸。随后把 `RecordingRangePreview` 产生的 `recordingFrameState` 真正传入 `RecordingCanvas`，用黑框在视口中的位置和大小裁切 Excalidraw DOM canvas，再等比例绘制到导出 canvas。导出预览 `<video>` 只负责展示真实视频比例，不再通过 CSS 造成二次压缩。

**Tech Stack:** React 18, TypeScript, Canvas 2D API, Excalidraw DOM canvas, Vitest + Testing Library + jsdom.

---

## File Structure

- Modify: `src/features/recording/recordingFrameDrawing.ts`
  - 新建绘制辅助函数，负责 `contain`、`cover/crop`、viewport crop 的几何计算。
- Modify: `src/features/recording/recordingFrameDrawing.test.ts`
  - 纯函数测试，覆盖 16:9、4:3、竖屏源、黑框裁切映射。
- Modify: `src/features/recording/RecordingCanvas.tsx`
  - 用绘制辅助函数替代直接拉伸 `drawImage`。
  - 新增 `recordingFrameState?: RecordingFrameState` prop。
  - 录制时优先从 Excalidraw DOM canvas 裁切黑框对应区域。
- Modify: `src/features/recording/RecordingCanvas.test.tsx`
  - 更新旧的直接拉伸断言。
  - 新增“不拉伸 source canvas”和“按黑框裁切”的行为测试。
- Modify: `src/App.tsx`
  - 把当前已有的 `recordingFrameState` 状态传给 `RecordingCanvas`。
- Modify: `src/App.test.tsx`
  - 覆盖 App 把录制范围状态接入录制 canvas 的调用链。
- Modify: `src/styles/global.css`
  - 修复导出预览视频比例展示：`aspect-ratio: 16 / 9; object-fit: contain; height: auto;`。
- Modify: `src/features/exporting/ExportDialog.test.tsx`
  - 验证预览视频使用稳定比例类名即可，不需要测浏览器布局。

---

### Task 1: Add Canvas Fit Geometry Helpers

**Files:**

- Create: `src/features/recording/recordingFrameDrawing.ts`
- Create: `src/features/recording/recordingFrameDrawing.test.ts`

- [ ] **Step 1: Write failing tests for fit calculations**

Create `src/features/recording/recordingFrameDrawing.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  getContainDrawRect,
  getCoverCropRect,
  mapViewportFrameToCanvasCrop,
} from './recordingFrameDrawing';

describe('recordingFrameDrawing', () => {
  it('contains a 4:3 source inside a 16:9 target without stretching', () => {
    expect(
      getContainDrawRect({
        sourceWidth: 1024,
        sourceHeight: 768,
        targetWidth: 1280,
        targetHeight: 720,
      }),
    ).toEqual({
      dx: 160,
      dy: 0,
      dWidth: 960,
      dHeight: 720,
    });
  });

  it('contains a portrait source inside a landscape target without stretching', () => {
    expect(
      getContainDrawRect({
        sourceWidth: 720,
        sourceHeight: 1280,
        targetWidth: 1280,
        targetHeight: 720,
      }),
    ).toEqual({
      dx: 438,
      dy: 0,
      dWidth: 405,
      dHeight: 720,
    });
  });

  it('crops a source with cover semantics for a 16:9 target', () => {
    expect(
      getCoverCropRect({
        sourceWidth: 1024,
        sourceHeight: 768,
        targetWidth: 1280,
        targetHeight: 720,
      }),
    ).toEqual({
      sx: 0,
      sy: 96,
      sWidth: 1024,
      sHeight: 576,
    });
  });

  it('maps the visible recording frame from viewport coordinates into source canvas coordinates', () => {
    expect(
      mapViewportFrameToCanvasCrop({
        sourceCanvasWidth: 2000,
        sourceCanvasHeight: 1000,
        sourceViewportRect: {
          left: 100,
          top: 50,
          width: 1000,
          height: 500,
        },
        frameRect: {
          left: 350,
          top: 175,
          width: 500,
          height: 250,
        },
      }),
    ).toEqual({
      sx: 500,
      sy: 250,
      sWidth: 1000,
      sHeight: 500,
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm test -- src/features/recording/recordingFrameDrawing.test.ts
```

Expected: FAIL because `recordingFrameDrawing.ts` does not exist.

- [ ] **Step 3: Implement geometry helpers**

Create `src/features/recording/recordingFrameDrawing.ts`:

```ts
type Size = {
  width: number;
  height: number;
};

type SourceTargetSize = {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
};

type Rect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type DrawRect = {
  dx: number;
  dy: number;
  dWidth: number;
  dHeight: number;
};

export type CropRect = {
  sx: number;
  sy: number;
  sWidth: number;
  sHeight: number;
};

function roundRectValues<T extends Record<string, number>>(rect: T): T {
  return Object.fromEntries(
    Object.entries(rect).map(([key, value]) => [key, Math.round(value)]),
  ) as T;
}

export function getContainDrawRect({
  sourceWidth,
  sourceHeight,
  targetWidth,
  targetHeight,
}: SourceTargetSize): DrawRect {
  const scale = Math.min(
    targetWidth / sourceWidth,
    targetHeight / sourceHeight,
  );
  const dWidth = sourceWidth * scale;
  const dHeight = sourceHeight * scale;

  return roundRectValues({
    dx: (targetWidth - dWidth) / 2,
    dy: (targetHeight - dHeight) / 2,
    dWidth,
    dHeight,
  });
}

export function getCoverCropRect({
  sourceWidth,
  sourceHeight,
  targetWidth,
  targetHeight,
}: SourceTargetSize): CropRect {
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = targetWidth / targetHeight;

  if (sourceRatio > targetRatio) {
    const sWidth = sourceHeight * targetRatio;
    return roundRectValues({
      sx: (sourceWidth - sWidth) / 2,
      sy: 0,
      sWidth,
      sHeight: sourceHeight,
    });
  }

  const sHeight = sourceWidth / targetRatio;
  return roundRectValues({
    sx: 0,
    sy: (sourceHeight - sHeight) / 2,
    sWidth: sourceWidth,
    sHeight,
  });
}

export function mapViewportFrameToCanvasCrop({
  sourceCanvasWidth,
  sourceCanvasHeight,
  sourceViewportRect,
  frameRect,
}: {
  sourceCanvasWidth: number;
  sourceCanvasHeight: number;
  sourceViewportRect: Rect;
  frameRect: Rect;
}): CropRect {
  const scaleX = sourceCanvasWidth / sourceViewportRect.width;
  const scaleY = sourceCanvasHeight / sourceViewportRect.height;
  const sx = (frameRect.left - sourceViewportRect.left) * scaleX;
  const sy = (frameRect.top - sourceViewportRect.top) * scaleY;

  return roundRectValues({
    sx: Math.max(0, sx),
    sy: Math.max(0, sy),
    sWidth: Math.min(frameRect.width * scaleX, sourceCanvasWidth - sx),
    sHeight: Math.min(frameRect.height * scaleY, sourceCanvasHeight - sy),
  });
}

export function getCanvasSize(canvas: HTMLCanvasElement): Size {
  return {
    width: canvas.width,
    height: canvas.height,
  };
}
```

- [ ] **Step 4: Run helper tests**

Run:

```bash
npm test -- src/features/recording/recordingFrameDrawing.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/recording/recordingFrameDrawing.ts src/features/recording/recordingFrameDrawing.test.ts
git commit -m "test: add recording frame geometry helpers"
```

---

### Task 2: Stop Stretching Source Canvases In RecordingCanvas

**Files:**

- Modify: `src/features/recording/RecordingCanvas.tsx`
- Modify: `src/features/recording/RecordingCanvas.test.tsx`

- [ ] **Step 1: Update failing test for no-stretch fallback drawing**

In `src/features/recording/RecordingCanvas.test.tsx`, replace the assertion in `draws existing Excalidraw canvases into the recording canvas`:

```ts
expect(drawImage).toHaveBeenCalledWith(sourceCanvas, 160, 0, 960, 720);
```

The source canvas in that test is `800 x 450`, which is already 16:9, so first change it to `800 x 600`:

```ts
sourceCanvas.width = 800;
sourceCanvas.height = 600;
```

Full relevant block:

```ts
const sourceCanvas = document.createElement('canvas');
sourceCanvas.className = 'excalidraw__canvas static';
sourceCanvas.width = 800;
sourceCanvas.height = 600;
document.body.append(sourceCanvas);

// ...

expect(drawImage).toHaveBeenCalledWith(sourceCanvas, 160, 0, 960, 720);
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/features/recording/RecordingCanvas.test.tsx
```

Expected: FAIL because implementation still calls `drawImage(sourceCanvas, 0, 0, 1280, 720)`.

- [ ] **Step 3: Use contain drawing in DOM fallback**

Modify `src/features/recording/RecordingCanvas.tsx`.

Add import:

```ts
import { getContainDrawRect } from './recordingFrameDrawing';
```

Replace `drawWhiteboardCanvases` with:

```ts
function drawWhiteboardCanvases(
  context: CanvasRenderingContext2D,
  targetCanvas: HTMLCanvasElement,
) {
  const sourceCanvases = Array.from(
    document.querySelectorAll<HTMLCanvasElement>(
      '.excalidraw__canvas.static, .excalidraw__canvas.interactive',
    ),
  ).filter((sourceCanvas) => sourceCanvas !== targetCanvas);

  sourceCanvases.forEach((sourceCanvas) => {
    const drawRect = getContainDrawRect({
      sourceWidth: sourceCanvas.width,
      sourceHeight: sourceCanvas.height,
      targetWidth: targetCanvas.width,
      targetHeight: targetCanvas.height,
    });

    context.drawImage(
      sourceCanvas,
      drawRect.dx,
      drawRect.dy,
      drawRect.dWidth,
      drawRect.dHeight,
    );
  });
}
```

In the `whiteboardCanvasRef.current` branch, replace direct full-canvas draw with:

```ts
const drawRect = getContainDrawRect({
  sourceWidth: whiteboardCanvas.width,
  sourceHeight: whiteboardCanvas.height,
  targetWidth: canvas.width,
  targetHeight: canvas.height,
});

context.drawImage(
  whiteboardCanvas,
  drawRect.dx,
  drawRect.dy,
  drawRect.dWidth,
  drawRect.dHeight,
);
```

- [ ] **Step 4: Run RecordingCanvas tests**

Run:

```bash
npm test -- src/features/recording/RecordingCanvas.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/recording/RecordingCanvas.tsx src/features/recording/RecordingCanvas.test.tsx
git commit -m "fix: preserve whiteboard aspect ratio in recording canvas"
```

---

### Task 3: Make Export Preview Preserve Video Aspect Ratio

**Files:**

- Modify: `src/styles/global.css`

- [ ] **Step 1: Update preview video CSS**

Modify `.export-video-preview` in `src/styles/global.css`:

```css
.export-video-preview {
  width: 100%;
  aspect-ratio: 16 / 9;
  height: auto;
  max-height: min(400px, 50vh);
  object-fit: contain;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-text-primary);
}
```

- [ ] **Step 2: Run export tests**

Run:

```bash
npm test -- src/features/exporting/ExportDialog.test.tsx
```

Expected: PASS. This is mostly a visual/CSS fix; jsdom does not compute real video layout.

- [ ] **Step 3: Manual browser check**

Run dev server if needed:

```bash
npm run dev
```

Open:

```text
http://localhost:5173/
```

Record a 5-second 16:9 clip and verify:

- Export dialog video preview is 16:9.
- The preview no longer looks squashed by the dialog layout.
- Downloaded WebM has the same visual proportions as the preview.

- [ ] **Step 4: Commit**

```bash
git add src/styles/global.css
git commit -m "fix: preserve export preview video aspect ratio"
```

---

### Task 4: Wire Recording Frame State Into RecordingCanvas

**Files:**

- Modify: `src/features/recording/RecordingCanvas.tsx`
- Modify: `src/features/recording/RecordingCanvas.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`

- [ ] **Step 1: Add failing test for frame crop mapping**

In `src/features/recording/RecordingCanvas.test.tsx`, add:

```ts
it('crops the Excalidraw canvas by the confirmed recording frame before drawing to the recording canvas', () => {
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.className = 'excalidraw__canvas interactive';
  sourceCanvas.width = 2000;
  sourceCanvas.height = 1000;
  document.body.append(sourceCanvas);

  const whiteboard = document.createElement('section');
  whiteboard.className = 'whiteboard-canvas';
  document.body.append(whiteboard);

  vi.spyOn(sourceCanvas, 'getBoundingClientRect').mockReturnValue({
    left: 100,
    top: 50,
    width: 1000,
    height: 500,
    right: 1100,
    bottom: 550,
    x: 100,
    y: 50,
    toJSON: vi.fn(),
  } as DOMRect);

  vi.spyOn(whiteboard, 'getBoundingClientRect').mockReturnValue({
    left: 100,
    top: 50,
    width: 1000,
    height: 500,
    right: 1100,
    bottom: 550,
    x: 100,
    y: 50,
    toJSON: vi.fn(),
  } as DOMRect);

  const drawImage = vi.fn();
  const requestAnimationFrameSpy = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation(() => 1);
  const cancelAnimationFrameSpy = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation(() => undefined);
  const getContextSpy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({
      beginPath: vi.fn(),
      clearRect: vi.fn(),
      drawImage,
      fill: vi.fn(),
      fillRect: vi.fn(),
      restore: vi.fn(),
      roundRect: vi.fn(),
      save: vi.fn(),
    } as unknown as CanvasRenderingContext2D);

  try {
    const { unmount } = render(
      <RecordingCanvas
        isRecording
        recordingFrameState={{
          position: { x: 350, y: 175 },
          scale: 0.5,
        }}
        canvasSize={{ width: 1000, height: 500 }}
        onCanvasReady={vi.fn()}
      />,
    );

    expect(drawImage).toHaveBeenCalledWith(
      sourceCanvas,
      500,
      250,
      1000,
      500,
      0,
      0,
      1000,
      500,
    );

    unmount();
  } finally {
    sourceCanvas.remove();
    whiteboard.remove();
    requestAnimationFrameSpy.mockRestore();
    cancelAnimationFrameSpy.mockRestore();
    getContextSpy.mockRestore();
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/features/recording/RecordingCanvas.test.tsx
```

Expected: FAIL because `RecordingCanvas` does not accept `recordingFrameState`.

- [ ] **Step 3: Add prop and crop drawing helper**

Modify `src/features/recording/RecordingCanvas.tsx`.

Add import:

```ts
import type { RecordingFrameState } from '../../hooks/useRecordingFrame';
import {
  getContainDrawRect,
  mapViewportFrameToCanvasCrop,
} from './recordingFrameDrawing';
```

Add prop:

```ts
recordingFrameState?: RecordingFrameState;
```

Update function signature:

```ts
function RecordingCanvas({
  isRecording,
  excalidrawAPI,
  cameraStream,
  cameraOverlayPosition,
  cursorHighlightEnabled = true,
  canvasSize = DEFAULT_CANVAS_SIZE,
  recordingFrameState,
  onCanvasReady,
}: RecordingCanvasProps) {
```

Add helper near `drawWhiteboardCanvases`:

```ts
function drawRecordingFrameCrop({
  context,
  targetCanvas,
  recordingFrameState,
}: {
  context: CanvasRenderingContext2D;
  targetCanvas: HTMLCanvasElement;
  recordingFrameState: RecordingFrameState;
}): boolean {
  const sourceCanvas = document.querySelector<HTMLCanvasElement>(
    '.excalidraw__canvas.interactive, .excalidraw__canvas.static',
  );
  const whiteboard = document.querySelector<HTMLElement>('.whiteboard-canvas');

  if (!sourceCanvas || !whiteboard || sourceCanvas === targetCanvas) {
    return false;
  }

  const viewportRect = whiteboard.getBoundingClientRect();
  const frameRect = {
    left: recordingFrameState.position.x,
    top: recordingFrameState.position.y,
    width: targetCanvas.width * recordingFrameState.scale,
    height: targetCanvas.height * recordingFrameState.scale,
  };
  const cropRect = mapViewportFrameToCanvasCrop({
    sourceCanvasWidth: sourceCanvas.width,
    sourceCanvasHeight: sourceCanvas.height,
    sourceViewportRect: viewportRect,
    frameRect,
  });

  if (cropRect.sWidth <= 0 || cropRect.sHeight <= 0) {
    return false;
  }

  context.drawImage(
    sourceCanvas,
    cropRect.sx,
    cropRect.sy,
    cropRect.sWidth,
    cropRect.sHeight,
    0,
    0,
    targetCanvas.width,
    targetCanvas.height,
  );

  return true;
}
```

In `drawFrame`, replace the whiteboard drawing block with:

```ts
const drewFrameCrop = recordingFrameState
  ? drawRecordingFrameCrop({
      context,
      targetCanvas: canvas,
      recordingFrameState,
    })
  : false;

if (!drewFrameCrop) {
  const whiteboardCanvas = whiteboardCanvasRef.current;
  if (whiteboardCanvas) {
    const drawRect = getContainDrawRect({
      sourceWidth: whiteboardCanvas.width,
      sourceHeight: whiteboardCanvas.height,
      targetWidth: canvas.width,
      targetHeight: canvas.height,
    });

    context.drawImage(
      whiteboardCanvas,
      drawRect.dx,
      drawRect.dy,
      drawRect.dWidth,
      drawRect.dHeight,
    );
  } else {
    drawWhiteboardCanvases(context, canvas);
  }
}
```

Add `recordingFrameState` to the drawing effect dependency array.

- [ ] **Step 4: Pass frame state from App**

Modify `src/App.tsx`.

Change state from ignored value:

```ts
const [recordingFrameState, setRecordingFrameState] = useState<
  RecordingFrameState | undefined
>();
```

Pass prop into `RecordingCanvas`:

```tsx
<RecordingCanvas
  isRecording={isRecording}
  excalidrawAPI={excalidrawAPI}
  cameraStream={
    recordingSettings.cameraEnabled ? mediaSession?.cameraStream : undefined
  }
  cameraOverlayPosition={recordingCameraOverlayPosition}
  cursorHighlightEnabled={recordingSettings.cursorHighlightEnabled}
  canvasSize={recordingCanvasSize}
  recordingFrameState={recordingFrameState}
  onCanvasReady={handleRecordingCanvasReady}
/>
```

- [ ] **Step 5: Update App test for prop plumbing**

In `src/App.test.tsx`, if `RecordingCanvas` is not mocked, use behavior-level coverage through `RecordingCanvas.test.tsx`. If it is mocked in a future refactor, assert:

```ts
expect(MockRecordingCanvas).toHaveBeenCalledWith(
  expect.objectContaining({
    recordingFrameState: expect.objectContaining({
      position: expect.any(Object),
      scale: expect.any(Number),
    }),
  }),
  expect.anything(),
);
```

Current code does not mock `RecordingCanvas`, so no App test change is required after prop wiring unless TypeScript reveals a mismatch.

- [ ] **Step 6: Run focused tests**

Run:

```bash
npm test -- src/features/recording/recordingFrameDrawing.test.ts src/features/recording/RecordingCanvas.test.tsx src/App.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/features/recording/RecordingCanvas.tsx src/features/recording/RecordingCanvas.test.tsx src/App.tsx src/App.test.tsx
git commit -m "fix: record confirmed whiteboard frame"
```

---

### Task 5: Manual Browser Verification

**Files:**

- No code changes unless verification finds issues.

- [ ] **Step 1: Start dev server**

Run:

```bash
npm run dev
```

Expected:

```text
Local: http://localhost:5173/
```

- [ ] **Step 2: Verify 16:9 recording**

Open `http://localhost:5173/`.

Manual steps:

1. Draw a circle and two rounded rectangles.
2. Click `录制`.
3. Leave default `YouTube · 16:9 · 1280 x 720`.
4. Click `开始录制`.
5. Draw or move cursor for 5 seconds.
6. Click `停止`.
7. Compare export preview with the black frame seen during recording.

Expected:

- Shapes do not look vertically or horizontally compressed.
- Text aspect ratio matches whiteboard text.
- The black frame content is what appears in export preview.
- The downloaded WebM has the same composition as preview.

- [ ] **Step 3: Verify non-16:9 preset**

Manual steps:

1. Open settings.
2. Select `小红书 3:4`.
3. Record a short clip.

Expected:

- Export preview shows a vertical 3:4 composition without squashing shapes.
- The selected black frame content maps to export.

- [ ] **Step 4: Verify camera overlay**

Manual steps:

1. Enable camera.
2. Drag camera bubble inside recording frame.
3. Record a short clip.

Expected:

- Whiteboard content keeps correct proportions.
- Camera overlay position remains inside the output frame.
- Camera feed remains square/rounded and not distorted.

- [ ] **Step 5: Run final checks**

Run:

```bash
npm test -- src/features/recording/recordingFrameDrawing.test.ts src/features/recording/RecordingCanvas.test.tsx src/components/RecordingRangePreview.test.tsx src/App.test.tsx
npm run build
```

Expected: PASS.

Run:

```bash
npm run lint
```

Expected: PASS if existing unrelated lint issues are fixed. If lint still fails only on pre-existing unrelated files, document the exact remaining failures in the final note.

---

## Risk Notes

- `exportToCanvas` is useful as a fallback, but it does not perfectly represent the visible browser viewport. The correct path for “所见即所得录制” is DOM canvas viewport crop.
- Excalidraw may render multiple canvases. Prefer `.excalidraw__canvas.interactive` first because it represents the visible interaction layer, then fallback to `.static`.
- The current `recordingFrameState.position` is viewport pixel coordinates. If future layout changes make the recording range preview relative to another container, the crop mapping must be updated to use that container’s bounding rect.
- WebM vs MP4 is unrelated to this distortion. Encoding can affect quality and compatibility, but it should not change geometry if canvas frames are drawn correctly.

## Self-Review

- Spec coverage: The plan addresses the observed compression, export preview display, and mismatch between recording frame UI and exported video.
- Placeholder scan: No placeholder steps remain; each task has concrete file paths, code, commands, and expected results.
- Type consistency: `RecordingFrameState` is consistently imported from `src/hooks/useRecordingFrame.ts`; geometry helpers use `DrawRect` and `CropRect` consistently.
