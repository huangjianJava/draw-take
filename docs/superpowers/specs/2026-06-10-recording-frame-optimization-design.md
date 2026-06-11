# 录制范围框优化设计文档

> **创建日期**: 2026-06-10
> **问题**: 录制范围确认框移动拉伸受限 + 录制开始后框消失

---

## 问题概述

### 问题 1：录制范围框移动拉伸受限

用户无法将录制范围框移动到页面边缘区域（如 Excalidraw 顶部操作栏），因为 `useRecordingFrame.ts` 中的 `clampPosition` 函数使用 `boundaryPadding`（24/64/96px）限制了框的边界。

### 问题 2：录制开始后框消失

点击"开始录制"后，`App.tsx` 中 `handleConfirmRangePreview` 调用 `setIsRangePreviewOpen(false)`，导致 `RecordingRangePreview` 组件被卸载。用户无法在录制过程中看到自己正在录制的范围。

---

## 设计方案

### 问题 1 方案：移除边界限制

**修改文件**: `src/hooks/useRecordingFrame.ts`

移除 `clampPosition` 函数中的边界限制，允许录制范围框移动到页面任意位置。

**实现要点**:
- 移除 `boundaryPadding` 相关逻辑
- 移除 `getBoundaryPadding()` 函数
- `clampPosition` 函数改为仅限制框不能完全移出视口（可选）或完全移除限制

---

### 问题 2 方案：复用现有组件并添加录制状态

**修改文件**:
- `src/components/RecordingRangePreview.tsx`
- `src/App.tsx`
- `src/styles/global.css`

给 `RecordingRangePreview` 添加 `isRecording` 属性，录制时：
- 边框颜色变为红色 (`--color-recording: #dc2626`)
- 隐藏角标（不可拉伸）
- 隐藏操作条（不可取消/重新开始）
- 保留规格标签
- 保留摄像头预览
- 框静止不可移动

---

## 状态对比

| 属性 | 确认前状态 | 录制中状态 |
|------|------------|------------|
| 边框颜色 | 黑色 (#111111) | 红色 (#dc2626) |
| 可移动 | ✅ | ❌ |
| 可拉伸 | ✅ | ❌ |
| 角标显示 | ✅ | ❌ |
| 操作条显示 | ✅ | ❌ |
| 规格标签 | ✅ | ✅ |
| 摄像头预览 | ✅ | ✅ |

---

## 状态流程

```
点击"录制"按钮
    ↓
打开录制范围确认框（RecordingRangePreview）
    ↓
[确认前状态]
- 黑色边框
- 可移动、可拉伸
- 显示角标、操作条、标签、摄像头
    ↓
调整范围后点击"开始录制"
    ↓
倒计时 3 秒
    ↓
开始录制
    ↓
[录制中状态]
- 红色边框
- 不可移动、不可拉伸
- 隐藏角标、操作条
- 显示标签、摄像头
    ↓
点击"停止录制"
    ↓
生成预览 → 录制范围框消失
```

---

## 文件修改清单

### 1. `src/hooks/useRecordingFrame.ts`

移除边界限制逻辑：
- 移除 `getBoundaryPadding()` 函数
- 移除 `boundaryPadding` state
- 修改 `clampPosition` 函数：移除或简化边界限制
- 修改 `calculateInitialScale` 函数：移除 padding 参数
- 修改 `calculateInitialPosition` 函数：移除 padding 参数
- 移除 resize 监听（如果仅用于 padding 更新）

### 2. `src/components/RecordingRangePreview.tsx`

添加录制状态支持：
- Props 新增 `isRecording?: boolean`
- 录制时传递 `isRecording=true` 给 `useRecordingFrame`（禁止移动）
- 录制时隐藏角标元素
- 录制时隐藏操作条
- 录制时边框样式使用红色

### 3. `src/App.tsx`

修改录制流程状态管理：
- 录制时继续渲染 `RecordingRangePreview`
- 传递 `isRecording={isRecording}` 属性
- 录制停止后才关闭录制范围预览

### 4. `src/styles/global.css`

样式调整：
- 移除或减小 `.recording-range-preview` 的 padding（配合问题 1）
- 新增 `.recording-range-frame-recording` 红色边框样式

---

## CSS 变量使用

项目中已有录制相关颜色定义：
- `--color-recording: #dc2626`（红色，录制中状态）
- `--color-recording-bg: #fef2f2`（浅红色背景）

录制时边框使用 `--color-recording` 保持与其他录制状态样式一致（REC 指示器、计时器等）。

---

## 测试要点

1. 确认前框可以移动到页面边缘（覆盖 Excalidraw 操作栏）
2. 确认前框可以拉伸到任意大小
3. 录制开始后框变为红色边框
4. 录制时框不可移动、不可拉伸
5. 录制时隐藏角标和操作条
6. 录制时显示规格标签和摄像头预览
7. 录制停止后框消失

---

## 相关文件

- [RecordingRangePreview.tsx](../../src/components/RecordingRangePreview.tsx)
- [useRecordingFrame.ts](../../src/hooks/useRecordingFrame.ts)
- [App.tsx](../../src/App.tsx)
- [global.css](../../src/styles/global.css)