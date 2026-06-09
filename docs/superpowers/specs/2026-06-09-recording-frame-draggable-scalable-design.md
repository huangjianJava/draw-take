# 录制范围框可拖动和等比例缩放设计

## 需求概述

1. 录制范围框需要可以拖动，用户可通过拖动框本身调整位置
2. 用户可通过 4 个角标改变框的大小（等比例缩放）
3. 摄像头圆形预览始终在录制范围框里面，调整框时摄像头保持相对位置

## 当前实现分析

`RecordingRangePreview` 组件：

- 框的位置是固定的（居中显示）
- 框的尺寸由 `canvasSize` 和 CSS 计算，用户无法调整
- 框的宽高比由录制设置决定（如 16:9、3:4）
- 摄像头预览已支持在框内拖动，位置以相对百分比存储

现有样式 `.recording-range-frame` 使用 CSS `aspect-ratio` 保持宽高比，尺寸通过 `width: min(...)` 自动计算。

## 解决思路

抽取独立的 `useRecordingFrame` hook 管理框的状态（位置和缩放比例），RecordingRangePreview 负责渲染和交互。框的拖动和角标缩放分别通过独立的交互逻辑实现，摄像头位置保持相对百分比不变。

## 数据模型

新增 `RecordingFrameState` 类型：

```typescript
type RecordingFrameState = {
  position: { x: number; y: number }; // 框左上角在屏幕上的位置
  scale: number; // 缩放比例，默认 1.0
};
```

框的实际显示尺寸 = `canvasSize * scale`（保持宽高比）。

摄像头位置继续使用 `RecordingCameraOverlayPosition`（相对框的 0-1 百分比坐标），调整框时无需改变。

## 修改范围

### 新增文件

**src/hooks/useRecordingFrame.ts**

管理录制范围框的位置和缩放状态：

```typescript
interface UseRecordingFrameOptions {
  canvasSize: RecordingCanvasSize;
  initialScale?: number;
  minScale?: number;
  maxScale?: number;
  boundaryPadding?: number;
}

interface RecordingFrameState {
  position: { x: number; y: number };
  scale: number;
}

function useRecordingFrame(options: UseRecordingFrameOptions): {
  frameState: RecordingFrameState;
  isDraggingFrame: boolean;
  isResizingFrame: boolean;
  handleFrameDragStart: (e: ReactMouseEvent) => void;
  handleCornerDragStart: (
    corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right',
    e: ReactMouseEvent,
  ) => void;
  resetFrame: () => void;
};
```

核心逻辑：

- 框拖动：记录鼠标偏移，更新 position，限制在屏幕边界内
- 角标缩放：根据拖动方向和距离计算新的 scale，保持宽高比，限制 min/max scale
- 初始位置：框居中显示
- 边界限制：框不能超出可视区域（考虑 boundaryPadding）

**src/hooks/useRecordingFrame.test.ts**

覆盖：

- 初始化时框居中
- 框拖动更新 position
- 框拖动边界限制
- 角标缩放更新 scale（保持宽高比）
- scale 限制在 min/max 范围内
- resetFrame 恢复初始状态

### 修改文件

**src/components/RecordingRangePreview.tsx**

使用 `useRecordingFrame` hook，渲染可拖动和可缩放的框：

- 框整体添加 `onMouseDown` 处理拖动
- 4 个角标分别添加 `onMouseDown` 处理缩放
- 框的位置和尺寸通过 `frameState` 计算
- 摄像头位置逻辑保持不变（相对百分比）

框的样式改为通过 inline style 控制位置和尺寸，而非纯 CSS 计算：

```tsx
<div
  ref={frameRef}
  className="recording-range-frame"
  style={{
    position: 'absolute',
    left: frameState.position.x,
    top: frameState.position.y,
    width: canvasSize.width * frameState.scale,
    height: canvasSize.height * frameState.scale,
    cursor: isDraggingFrame ? 'grabbing' : 'grab',
  }}
>
  {/* 角标 */}
  <span
    className="recording-range-corner recording-range-corner-top-left"
    onMouseDown={(e) => handleCornerDragStart('top-left', e)}
  />
  {/* ... 其他角标 */}
</div>
```

**src/components/RecordingRangePreview.test.tsx**

新增测试：

- 框可以拖动，位置更新
- 框拖动时摄像头相对位置不变
- 角标拖动可以缩放框（等比例）
- 框缩放时摄像头相对位置不变

**src/styles/global.css**

调整 `.recording-range-frame` 样式：

- 移除固定尺寸计算（`width: min(...)`），改为支持 inline style
- 添加 `cursor: grab` 默认样式
- 角标样式调整为可交互（pointer-events）

### App.tsx 集成

`RecordingRangePreview` 接收新的 props：

```typescript
type RecordingRangePreviewProps = {
  canvasSize: RecordingCanvasSize;
  cameraStream?: MediaStream;
  cameraPosition?: RecordingCameraOverlayPosition;
  onCameraPositionChange?: (position: RecordingCameraOverlayPosition) => void;
  onFrameStateChange?: (state: RecordingFrameState) => void; // 新增
  onCancel: () => void;
  onConfirm: () => void;
};
```

App 层可以获取框的最终状态，用于后续录制逻辑（如裁剪区域计算）。

## 交互细节

### 框拖动

- 鼠标按下框内部（非角标、非摄像头）开始拖动
- 拖动过程中框跟随鼠标移动
- 框不能超出屏幕边界（留有 boundaryPadding）
- 鼠标释放结束拖动

### 角标缩放

- 鼠标按下角标开始缩放
- 根据角标位置和鼠标移动方向/距离计算新的 scale
- 等比例缩放：只改变 scale，不改变宽高比
- scale 限制：minScale（如 0.5）防止太小，maxScale（如 1.5）防止超出屏幕
- 马斯释放结束缩放

### 摄像头位置

- 摄像头使用相对百分比坐标（0-1）
- 框移动或缩放时，摄像头相对位置不变，自动跟随框
- 摄像头仍可单独拖动（保持现有功能）

## 边界情况

- 框初始居中，如果初始尺寸超出屏幕则自动缩小到 fit
- 用户缩放框超出屏幕边界时，自动调整 position 使框保持在可视区域内
- 摄像头拖到框边缘后，继续缩放框时摄像头保持在边缘附近（相对位置不变）

## 测试覆盖

- useRecordingFrame hook 单元测试
- RecordingRangePreview 组件测试（框拖动、角标缩放、摄像头跟随）
- 边界情况测试（框超出屏幕、scale 限制）
