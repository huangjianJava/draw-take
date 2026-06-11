# 录制控制块小屏幕显示优化实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 优化录制范围预览界面在小屏幕上的显示，确保录制控制块始终可见

**Architecture:** 采用动态自适应方案 - 根据屏幕尺寸动态调整 padding，并统一 JS 边界计算与 CSS padding，确保录制框和操作按钮始终在可视区域内

**Tech Stack:** React, CSS, TypeScript

---

## 文件结构

| 文件 | 责任 |
|------|------|
| `src/styles/global.css` | 录制范围预览的响应式 padding 和布局 |
| `src/hooks/useRecordingFrame.ts` | 边界计算逻辑，与 CSS padding 对齐 |
| `src/components/RecordingRangePreview.tsx` | 操作按钮位置调整（如需要） |

---

### Task 1: 调整 CSS padding 使用响应式设计

**Files:**
- Modify: `src/styles/global.css:779-782`

**问题分析:**
当前 `.recording-range-preview` 使用固定的 `padding: 72px 96px`，在小屏幕上占用过多空间。需要改为响应式 padding。

- [ ] **Step 1: 修改 CSS padding 为响应式值**

修改 `src/styles/global.css` 中 `.recording-range-preview` 的 padding：

```css
/* 修改前 */
.recording-range-preview {
  position: absolute;
  inset: 0;
  z-index: 12;
  display: grid;
  place-items: center;
  padding: 72px 96px;
  pointer-events: auto;
  background: rgba(17, 17, 17, 0.16);
}

/* 修改后 */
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
```

- [ ] **Step 2: Commit CSS 修改**

```bash
git add src/styles/global.css
git commit -m "style: use responsive padding for recording range preview"
```

---

### Task 2: 更新 useRecordingFrame 边界计算与 CSS padding 对齐

**Files:**
- Modify: `src/hooks/useRecordingFrame.ts:21-32`

**问题分析:**
当前 `boundaryPadding` 默认值为 24px，但 CSS 使用 72px/96px。需要使两者一致，并根据屏幕尺寸动态调整。

- [ ] **Step 1: 创建动态边界 padding 计算函数**

在 `src/hooks/useRecordingFrame.ts` 中，修改 `calculateInitialScale` 函数之前的代码，添加动态 padding 计算：

```typescript
// 在 DEFAULT_BOUNDARY_PADDING 定义后添加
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

- [ ] **Step 2: 更新 calculateInitialScale 使用动态 padding**

修改 `src/hooks/useRecordingFrame.ts` 中的 `calculateInitialScale` 函数：

```typescript
// 修改前
function calculateInitialScale(
  canvasSize: RecordingCanvasSize,
  boundaryPadding: number,
): number {
  const maxWidth = window.innerWidth - boundaryPadding * 2;
  const maxHeight = window.innerHeight - boundaryPadding * 2;
  const scaleX = maxWidth / canvasSize.width;
  const scaleY = maxHeight / canvasSize.height;
  return Math.min(scaleX, scaleY, 1.0);
}

// 修改后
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
```

- [ ] **Step 3: 更新 calculateInitialPosition 使用动态 padding**

修改 `src/hooks/useRecordingFrame.ts` 中的 `calculateInitialPosition` 函数：

```typescript
// 修改前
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

// 修改后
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
```

- [ ] **Step 4: 更新 useRecordingFrame hook 使用动态 padding**

修改 `src/hooks/useRecordingFrame.ts` 中的 `useRecordingFrame` hook，更新初始 scale 计算和 clampPosition：

```typescript
// 修改前 (第 52-58 行)
export function useRecordingFrame({
  canvasSize,
  initialScale,
  minScale = DEFAULT_MIN_SCALE,
  maxScale = DEFAULT_MAX_SCALE,
  boundaryPadding = DEFAULT_BOUNDARY_PADDING,
}: UseRecordingFrameOptions) {
  const computedInitialScale =
    initialScale ?? calculateInitialScale(canvasSize, boundaryPadding);
  const clampedInitialScale = Math.max(
    minScale,
    Math.min(maxScale, computedInitialScale),
  );

  const [frameState, setFrameState] = useState<RecordingFrameState>(() => ({
    position: calculateInitialPosition(canvasSize, clampedInitialScale),
    scale: clampedInitialScale,
  }));

// 修改后
export function useRecordingFrame({
  canvasSize,
  initialScale,
  minScale = DEFAULT_MIN_SCALE,
  maxScale = DEFAULT_MAX_SCALE,
}: UseRecordingFrameOptions) {
  const [boundaryPadding, setBoundaryPadding] = useState(() => getBoundaryPadding());

  // 监听窗口大小变化，更新 padding
  useEffect(() => {
    const handleResize = () => {
      setBoundaryPadding(getBoundaryPadding());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const computedInitialScale =
    initialScale ?? calculateInitialScale(canvasSize);
  const clampedInitialScale = Math.max(
    minScale,
    Math.min(maxScale, computedInitialScale),
  );

  const [frameState, setFrameState] = useState<RecordingFrameState>(() => ({
    position: calculateInitialPosition(canvasSize, clampedInitialScale),
    scale: clampedInitialScale,
  }));
```

- [ ] **Step 5: 更新 clampPosition 函数签名**

修改 `clampPosition` 函数，使用 hook 内的 `boundaryPadding` state：

```typescript
// clampPosition 函数保持不变，但它使用的 boundaryPadding 现在是 state
// 确保它在 useCallback 的依赖数组中包含 boundaryPadding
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
```

- [ ] **Step 6: 更新 resetFrame 函数**

修改 `resetFrame` 函数：

```typescript
// 修改前
const resetFrame = useCallback(() => {
  const scale = Math.max(
    minScale,
    Math.min(maxScale, calculateInitialScale(canvasSize, boundaryPadding)),
  );
  setFrameState({
    position: calculateInitialPosition(canvasSize, scale),
    scale,
  });
}, [canvasSize, minScale, maxScale, boundaryPadding]);

// 修改后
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

- [ ] **Step 7: 更新 UseRecordingFrameOptions 接口**

修改接口，移除可选的 `boundaryPadding` 参数：

```typescript
// 修改前
interface UseRecordingFrameOptions {
  canvasSize: RecordingCanvasSize;
  initialScale?: number;
  minScale?: number;
  maxScale?: number;
  boundaryPadding?: number;
}

// 修改后
interface UseRecordingFrameOptions {
  canvasSize: RecordingCanvasSize;
  initialScale?: number;
  minScale?: number;
  maxScale?: number;
}
```

- [ ] **Step 8: Commit hook 修改**

```bash
git add src/hooks/useRecordingFrame.ts
git commit -m "feat: use dynamic boundary padding for recording frame"
```

---

### Task 3: 运行测试验证修改

**Files:**
- Test: `src/hooks/useRecordingFrame.test.ts`

- [ ] **Step 1: 运行现有测试确保无破坏**

```bash
npm test -- src/hooks/useRecordingFrame.test.ts
```

Expected: 所有测试通过（如果测试有依赖 boundaryPadding 参数，需要更新测试）

- [ ] **Step 2: 如果测试失败，更新测试文件**

如果测试中使用了 `boundaryPadding` 参数，需要更新测试以移除该参数：

查看 `src/hooks/useRecordingFrame.test.ts`，如果有类似代码：
```typescript
useRecordingFrame({ canvasSize, boundaryPadding: 50 })
```

修改为：
```typescript
useRecordingFrame({ canvasSize })
```

- [ ] **Step 3: Commit 测试修改（如有）**

```bash
git add src/hooks/useRecordingFrame.test.ts
git commit -m "test: update useRecordingFrame tests for dynamic padding"
```

---

### Task 4: 手动验证功能

- [ ] **Step 1: 启动应用**

```bash
npm run dev
```

- [ ] **Step 2: 测试小屏幕场景**

在浏览器开发者工具中：
1. 切换到移动设备模拟模式
2. 设置屏幕宽度为 375px（iPhone）或其他小尺寸
3. 点击"开始录制"按钮
4. 验证录制范围预览框是否完整显示
5. 验证底部"取消"和"开始录制"按钮是否可见

- [ ] **Step 3: 测试中等和大屏幕场景**

1. 设置屏幕宽度为 1024px（中等）
2. 设置屏幕宽度为 1440px（大）
3. 分别验证录制范围预览的显示效果

---

### Task 5: 最终 Commit

- [ ] **Step 1: 确保所有修改已提交**

```bash
git status
```

Expected: 无未提交的更改（或只有预期的更改）

- [ ] **Step 2: 推送到远程（如需要）**

```bash
git push origin main
```

---

## 自检清单

- [ ] CSS padding 响应式值正确（24px/64px/96px）
- [ ] JS 边界计算与 CSS padding 对齐
- [ ] 窗口 resize 时动态更新 padding
- [ ] 所有现有测试通过
- [ ] 手动验证小屏幕、中屏幕、大屏幕显示正确