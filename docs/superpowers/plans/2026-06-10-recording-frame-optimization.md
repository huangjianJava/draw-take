# 录制范围框优化实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 优化录制范围框，允许移动到页面任意位置，录制时继续显示红色边框框。

**Architecture:** 移除 useRecordingFrame 的边界限制，给 RecordingRangePreview 添加 isRecording 属性控制录制状态样式和行为，修改 App.tsx 在录制时继续渲染预览框。

**Tech Stack:** React, TypeScript, CSS

---

## 文件结构

| 文件 | 责任 |
|------|------|
| `src/hooks/useRecordingFrame.ts` | 移除 boundaryPadding 相关逻辑，移除边界限制 |
| `src/components/RecordingRangePreview.tsx` | 新增 isRecording 属性，控制录制状态样式和元素显示 |
| `src/App.tsx` | 录制时继续渲染 RecordingRangePreview，传递 isRecording |
| `src/styles/global.css` | 添加录制状态红色边框样式 |
| `src/hooks/useRecordingFrame.test.ts` | 更新测试，移除 boundaryPadding 相关测试 |

---

### Task 1: 移除 useRecordingFrame 的边界限制

**Files:**
- Modify: `src/hooks/useRecordingFrame.ts`
- Modify: `src/hooks/useRecordingFrame.test.ts`

**目标:** 移除 boundaryPadding 相关逻辑，允许录制范围框移动到页面任意位置。

- [ ] **Step 1: 移除 getBoundaryPadding 函数和 boundaryPadding state**

修改 `src/hooks/useRecordingFrame.ts`，删除以下代码：

```typescript
// 删除这些代码（第 21-30 行）
function getBoundaryPadding(): number {
  const width = window.innerWidth;
  if (width >= 1200) {
    return 96; // 大屏幕
  }
  if (width >= 768) {
    return 64; // 中屏幕
  }
  return 24; // 小屏幕
}
```

同时删除 `useRecordingFrame` hook 中的 boundaryPadding state 和 resize 监听：

```typescript
// 删除这些代码（第 64-73 行）
const [boundaryPadding, setBoundaryPadding] = useState(() => getBoundaryPadding());

// 监听窗口大小变化，更新 padding
useEffect(() => {
  const handleResize = () => {
    setBoundaryPadding(getBoundaryPadding());
  };
  window.addEventListener('resize', handleResize);
  return () => window.removeEventListener('resize', handleResize);
}, []);
```

- [ ] **Step 2: 修改 calculateInitialScale 函数**

修改 `src/hooks/useRecordingFrame.ts` 中的 `calculateInitialScale` 函数（第 32-41 行），移除 padding 参数：

```typescript
// 修改前
function calculateInitialScale(
  canvasSize: RecordingCanvasSize,
): number {
  const padding = getBoundaryPadding();
  const maxWidth = window.innerWidth - padding * 2;
  const maxHeight = window.innerHeight - padding * 2;
  const scaleX = maxWidth / canvasSize.width;
  const scaleY = maxHeight / canvasSize.height;
  return Math.min(scaleX, scaleY, 1.0);
}

// 修改后
function calculateInitialScale(
  canvasSize: RecordingCanvasSize,
): number {
  const maxWidth = window.innerWidth;
  const maxHeight = window.innerHeight;
  const scaleX = maxWidth / canvasSize.width;
  const scaleY = maxHeight / canvasSize.height;
  return Math.min(scaleX, scaleY, 1.0);
}
```

- [ ] **Step 3: 修改 calculateInitialPosition 函数**

修改 `src/hooks/useRecordingFrame.ts` 中的 `calculateInitialPosition` 函数（第 43-56 行），移除 padding 参数：

```typescript
// 修改前
function calculateInitialPosition(
  canvasSize: RecordingCanvasSize,
  scale: number,
): { x: number; y: number } {
  const padding = getBoundaryPadding();
  const frameWidth = canvasSize.width * scale;
  const frameHeight = canvasSize.height * scale;
  const availableWidth = window.innerWidth - padding * 2;
  const availableHeight = window.innerHeight - padding * 2;
  return {
    x: padding + (availableWidth - frameWidth) / 2,
    y: padding + (availableHeight - frameHeight) / 2,
  };
}

// 修改后
function calculateInitialPosition(
  canvasSize: RecordingCanvasSize,
  scale: number,
): { x: number; y: number } {
  const frameWidth = canvasSize.width * scale;
  const frameHeight = canvasSize.height * scale;
  return {
    x: (window.innerWidth - frameWidth) / 2,
    y: (window.innerHeight - frameHeight) / 2,
  };
}
```

- [ ] **Step 4: 移除 clampPosition 函数的边界限制**

修改 `src/hooks/useRecordingFrame.ts` 中的 `clampPosition` 函数（第 95-110 行），移除边界限制：

```typescript
// 修改前
const clampPosition = useCallback(
  (
    position: { x: number; y: number },
    scale: number,
  ): { x: number; y: number } => {
    const frameWidth = canvasSize.width * scale;
    const frameHeight = canvasSize.height * scale;
    const maxX = window.innerWidth - frameWidth - boundaryPadding;
    const maxY = window.innerHeight - frameHeight - boundaryPadding;
    return {
      x: Math.max(boundaryPadding, Math.min(position.x, maxX)),
      y: Math.max(boundaryPadding, Math.min(position.y, maxY)),
    };
  },
  [canvasSize, boundaryPadding],
);

// 修改后 - 移除边界限制，返回原始位置
const clampPosition = useCallback(
  (
    position: { x: number; y: number },
    scale: number,
  ): { x: number; y: number } => {
    // 移除边界限制，允许框移动到任意位置
    return position;
  },
  [],
);
```

- [ ] **Step 5: 修改 resetFrame 函数**

修改 `src/hooks/useRecordingFrame.ts` 中的 `resetFrame` 函数（第 236-245 行），调用更新后的函数：

```typescript
// 修改后（无需修改，因为 calculateInitialScale 和 calculateInitialPosition 已经更新）
const resetFrame = useCallback(() => {
  const scale = Math.max(
    minScale,
    Math.min(maxScale, calculateInitialScale(canvasSize)),
  );
  setFrameState({
    position: calculateInitialPosition(canvasSize, scale),
    scale,
  });
}, [canvasSize, minScale, maxScale]);
```

- [ ] **Step 6: 运行测试验证**

```bash
npm test -- src/hooks/useRecordingFrame.test.ts --run
```

Expected: 测试可能失败，需要更新测试以移除 boundaryPadding 相关的断言

- [ ] **Step 7: 更新测试文件**

检查 `src/hooks/useRecordingFrame.test.ts`，移除或更新与 boundaryPadding 相关的测试断言。如果测试中有验证边界限制的断言，需要移除它们。

- [ ] **Step 8: 再次运行测试验证**

```bash
npm test -- src/hooks/useRecordingFrame.test.ts --run
```

Expected: 所有测试通过

- [ ] **Step 9: Commit Task 1**

```bash
git add src/hooks/useRecordingFrame.ts src/hooks/useRecordingFrame.test.ts
git commit -m "feat: remove boundary padding limit for recording frame"
```

---

### Task 2: 给 RecordingRangePreview 添加 isRecording 属性

**Files:**
- Modify: `src/components/RecordingRangePreview.tsx`
- Modify: `src/components/RecordingRangePreview.test.tsx`
- Modify: `src/styles/global.css`

**目标:** 添加 isRecording 属性，控制录制状态样式和元素显示。

- [ ] **Step 1: 修改 RecordingRangePreview Props 类型**

修改 `src/components/RecordingRangePreview.tsx`，在 Props 类型中添加 `isRecording` 属性：

```typescript
// 修改前（第 18-27 行）
type RecordingRangePreviewProps = {
  canvasSize: RecordingCanvasSize;
  aspectRatioPreset?: AspectRatioPreset;
  cameraStream?: MediaStream;
  cameraPosition?: RecordingCameraOverlayPosition;
  onCameraPositionChange?: (position: RecordingCameraOverlayPosition) => void;
  onFrameStateChange?: (state: RecordingFrameState) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

// 修改后
type RecordingRangePreviewProps = {
  canvasSize: RecordingCanvasSize;
  aspectRatioPreset?: AspectRatioPreset;
  cameraStream?: MediaStream;
  cameraPosition?: RecordingCameraOverlayPosition;
  onCameraPositionChange?: (position: RecordingCameraOverlayPosition) => void;
  onFrameStateChange?: (state: RecordingFrameState) => void;
  isRecording?: boolean;  // 新增：录制状态
  onCancel: () => void;
  onConfirm: () => void;
};
```

- [ ] **Step 2: 修改组件函数参数**

修改 `src/components/RecordingRangePreview.tsx` 组件函数参数，接收 `isRecording`：

```typescript
// 修改前（第 34-43 行）
function RecordingRangePreview({
  canvasSize,
  aspectRatioPreset,
  cameraStream,
  cameraPosition,
  onCameraPositionChange,
  onFrameStateChange,
  onCancel,
  onConfirm,
}: RecordingRangePreviewProps) {

// 修改后
function RecordingRangePreview({
  canvasSize,
  aspectRatioPreset,
  cameraStream,
  cameraPosition,
  onCameraPositionChange,
  onFrameStateChange,
  isRecording = false,  // 新增参数
  onCancel,
  onConfirm,
}: RecordingRangePreviewProps) {
```

- [ ] **Step 3: 录制时禁用拖拽和缩放**

修改 `src/components/RecordingRangePreview.tsx`，录制时不响应鼠标事件：

```typescript
// 在 handleFrameMouseDown 函数中添加 isRecording 检查（第 90-101 行）
// 修改前
const handleFrameMouseDown = (event: ReactMouseEvent) => {
  const target = event.target as HTMLElement;
  if (
    target.classList.contains('recording-range-corner') ||
    target.classList.contains('recording-range-camera') ||
    target.closest('.recording-range-camera') ||
    target.closest('.recording-range-actions-inline')
  ) {
    return;
  }
  handleFrameDragStart(event);
};

// 修改后
const handleFrameMouseDown = (event: ReactMouseEvent) => {
  // 录制时不允许拖拽
  if (isRecording) return;

  const target = event.target as HTMLElement;
  if (
    target.classList.contains('recording-range-corner') ||
    target.classList.contains('recording-range-camera') ||
    target.closest('.recording-range-camera') ||
    target.closest('.recording-range-actions-inline')
  ) {
    return;
  }
  handleFrameDragStart(event);
};

// 同样修改 handleCornerMouseDown 函数（第 103-105 行）
// 修改前
const handleCornerMouseDown = (corner: Corner, event: ReactMouseEvent) => {
  handleCornerDragStart(corner, event);
};

// 修改后
const handleCornerMouseDown = (corner: Corner, event: ReactMouseEvent) => {
  // 录制时不允许缩放
  if (isRecording) return;
  handleCornerDragStart(corner, event);
};
```

- [ ] **Step 4: 录制时隐藏角标和操作条**

修改 `src/components/RecordingRangePreview.tsx` 的 JSX 渲染部分，根据 `isRecording` 条件渲染：

```typescript
// 修改角标渲染（第 193-199 行）
// 修改前
{corners.map((corner) => (
  <span
    key={corner}
    className={`recording-range-corner recording-range-corner-${corner}`}
    onMouseDown={(e) => handleCornerMouseDown(corner, e)}
  />
))}

// 修改后 - 录制时隐藏角标
{!isRecording && corners.map((corner) => (
  <span
    key={corner}
    className={`recording-range-corner recording-range-corner-${corner}`}
    onMouseDown={(e) => handleCornerMouseDown(corner, e)}
  />
))}

// 修改操作条渲染（第 231-246 行）
// 修改前
<div className="recording-range-actions-inline">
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

// 修改后 - 录制时隐藏操作条
{!isRecording && (
  <div className="recording-range-actions-inline">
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
)}
```

- [ ] **Step 5: 录制时边框样式变为红色**

修改 `src/components/RecordingRangePreview.tsx`，根据 `isRecording` 添加不同的样式类：

```typescript
// 修改框的 className（第 179 行）
// 修改前
className="recording-range-frame"

// 修改后
className={`recording-range-frame ${isRecording ? 'recording-range-frame-recording' : ''}`}
```

- [ ] **Step 6: 添加录制状态 CSS 样式**

修改 `src/styles/global.css`，在 `.recording-range-frame` 样式后添加录制状态样式：

```css
/* 在 .recording-range-frame 样式后添加（约第 792 行之后） */

/* 录制中状态：红色边框 */
.recording-range-frame-recording {
  border-color: var(--color-recording);
  cursor: default;
}
```

- [ ] **Step 7: 运行测试验证**

```bash
npm test -- src/components/RecordingRangePreview.test.tsx --run
```

Expected: 测试通过（因为 isRecording 默认值为 false，现有测试不受影响）

- [ ] **Step 8: Commit Task 2**

```bash
git add src/components/RecordingRangePreview.tsx src/styles/global.css
git commit -m "feat: add isRecording state to RecordingRangePreview"
```

---

### Task 3: 修改 App.tsx 录制流程状态管理

**Files:**
- Modify: `src/App.tsx`

**目标:** 录制时继续渲染 RecordingRangePreview，传递 isRecording 属性。

- [ ] **Step 1: 修改 handleConfirmRangePreview 函数**

修改 `src/App.tsx` 中的 `handleConfirmRangePreview` 函数（约第 125-128 行），录制开始时不关闭录制范围预览：

```typescript
// 修改前
const handleConfirmRangePreview = useCallback(() => {
  setIsRangePreviewOpen(false);
  setShouldStartCountdown(true);
}, []);

// 修改后 - 录制开始时不关闭录制范围预览
const handleConfirmRangePreview = useCallback(() => {
  // 不关闭录制范围预览，让用户在录制时看到录制范围
  // setIsRangePreviewOpen(false);  // 移除这行
  setShouldStartCountdown(true);
}, []);
```

- [ ] **Step 2: 录制停止时关闭录制范围预览**

修改 `src/App.tsx` 中的 `handleRecordingStop` 函数（约第 138-161 行），在录制停止时关闭录制范围预览：

```typescript
// 修改前
const handleRecordingStop = useCallback(() => {
  const session = recordingSessionRef.current;
  recordingSessionRef.current = null;
  setIsRecording(false);
  setRecordingCameraOverlayPosition(undefined);

  if (!session) {
    setRecordingError('没有正在进行的录制。');
    return;
  }

  void session
    .stop()
    .then((blob) => {
      const previewUrl = URL.createObjectURL(blob);
      recordingPreviewUrlRef.current = previewUrl;
      setRecordingPreviewUrl(previewUrl);
    })
    .catch((error) => {
      setRecordingError(
        error instanceof Error ? error.message : '录制生成失败，请重试。',
      );
    });
}, []);

// 修改后 - 录制停止时关闭录制范围预览
const handleRecordingStop = useCallback(() => {
  const session = recordingSessionRef.current;
  recordingSessionRef.current = null;
  setIsRecording(false);
  setIsRangePreviewOpen(false);  // 新增：录制停止时关闭录制范围预览
  setRecordingCameraOverlayPosition(undefined);

  if (!session) {
    setRecordingError('没有正在进行的录制。');
    return;
  }

  void session
    .stop()
    .then((blob) => {
      const previewUrl = URL.createObjectURL(blob);
      recordingPreviewUrlRef.current = previewUrl;
      setRecordingPreviewUrl(previewUrl);
    })
    .catch((error) => {
      setRecordingError(
        error instanceof Error ? error.message : '录制生成失败，请重试。',
      );
    });
}, []);
```

- [ ] **Step 3: 给 RecordingRangePreview 传递 isRecording 属性**

修改 `src/App.tsx` 中 RecordingRangePreview 组件的渲染（约第 245-263 行），传递 `isRecording` 属性：

```typescript
// 修改前
{isRangePreviewOpen ? (
  <RecordingRangePreview
    canvasSize={recordingCanvasSize}
    aspectRatioPreset={ASPECT_RATIO_PRESETS.find(
      (preset) => preset.id === recordingSettings.aspectRatioPresetId,
    )}
    cameraStream={
      recordingSettings.cameraEnabled &&
      mediaSession?.camera.status === 'ready'
        ? mediaSession.cameraStream
        : undefined
    }
    cameraPosition={recordingCameraOverlayPosition}
    onCameraPositionChange={setRecordingCameraOverlayPosition}
    onFrameStateChange={setRecordingFrameState}
    onCancel={handleCancelRangePreview}
    onConfirm={handleConfirmRangePreview}
  />
) : null}

// 修改后 - 传递 isRecording 属性
{(isRangePreviewOpen || isRecording) ? (
  <RecordingRangePreview
    canvasSize={recordingCanvasSize}
    aspectRatioPreset={ASPECT_RATIO_PRESETS.find(
      (preset) => preset.id === recordingSettings.aspectRatioPresetId,
    )}
    cameraStream={
      recordingSettings.cameraEnabled &&
      mediaSession?.camera.status === 'ready'
        ? mediaSession.cameraStream
        : undefined
    }
    cameraPosition={recordingCameraOverlayPosition}
    onCameraPositionChange={setRecordingCameraOverlayPosition}
    onFrameStateChange={setRecordingFrameState}
    isRecording={isRecording}  // 新增属性
    onCancel={handleCancelRangePreview}
    onConfirm={handleConfirmRangePreview}
  />
) : null}
```

注意：渲染条件从 `isRangePreviewOpen` 改为 `isRangePreviewOpen || isRecording`，确保录制时也渲染。

- [ ] **Step 4: 运行测试验证**

```bash
npm test --run
```

Expected: 所有测试通过

- [ ] **Step 5: Commit Task 3**

```bash
git add src/App.tsx
git commit -m "feat: keep recording frame visible during recording"
```

---

### Task 4: 移除 CSS padding（可选优化）

**Files:**
- Modify: `src/styles/global.css`

**目标:** 移除 `.recording-range-preview` 的 padding，配合边界限制移除。

- [ ] **Step 1: 移除 recording-range-preview 的响应式 padding**

修改 `src/styles/global.css` 中 `.recording-range-preview` 的 padding（约第 772-797 行）：

```css
/* 修改前 */
.recording-range-preview {
  position: absolute;
  inset: 0;
  z-index: 12;
  display: grid;
  place-items: center;
  padding: 24px;
  pointer-events: auto;
  background: rgba(17, 17, 17, 0.16);
}

/* 大屏幕保持原样 */
@media (min-width: 1200px) {
  .recording-range-preview {
    padding: 72px 96px;
  }
}

/* 中等屏幕适度调整 */
@media (min-width: 768px) and (max-width: 1199px) {
  .recording-range-preview {
    padding: 48px 64px;
  }
}

/* 修改后 - 移除 padding，让录制范围框可以覆盖整个页面 */
.recording-range-preview {
  position: absolute;
  inset: 0;
  z-index: 12;
  display: grid;
  place-items: center;
  padding: 0;  /* 改为 0 */
  pointer-events: auto;
  background: rgba(17, 17, 17, 0.16);
}

/* 移除响应式 padding 的媒体查询 */
```

- [ ] **Step 2: Commit Task 4**

```bash
git add src/styles/global.css
git commit -m "style: remove padding from recording-range-preview for full coverage"
```

---

### Task 5: 手动验证功能

- [ ] **Step 1: 启动应用**

```bash
npm run dev
```

- [ ] **Step 2: 测试问题 1 - 边界限制移除**

1. 点击"开始录制"按钮，打开录制范围确认框
2. 拖拽框到页面边缘，验证可以移动到覆盖 Excalidraw 操作栏
3. 拉伸框的四角，验证可以拉伸到任意大小

- [ ] **Step 3: 测试问题 2 - 录制时框继续显示**

1. 调整录制范围后，点击"开始录制"
2. 验证录制范围框在倒计时和录制过程中继续显示
3. 验证录制时边框变为红色
4. 验证录制时角标和操作条隐藏
5. 验证录制时规格标签和摄像头预览显示
6. 验证录制时框不可拖拽和拉伸
7. 点击"停止录制"，验证框消失

---

## 自检清单

- [ ] `useRecordingFrame.ts` 移除了所有 boundaryPadding 相关代码
- [ ] `RecordingRangePreview.tsx` 正确接收和使用 isRecording 属性
- [ ] 录制时角标和操作条隐藏
- [ ] 录制时边框颜色变为红色
- [ ] 录制时框不可移动和拉伸
- [ ] App.tsx 录制时继续渲染 RecordingRangePreview
- [ ] App.tsx 录制停止时关闭录制范围预览
- [ ] CSS 样式正确
- [ ] 所有测试通过
- [ ] 手动验证两个问题都已解决