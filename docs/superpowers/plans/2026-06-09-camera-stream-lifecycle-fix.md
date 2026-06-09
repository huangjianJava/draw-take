# 摄像头媒体流生命周期修复实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复录制范围预览和正式录制时摄像头黑屏的问题，将媒体流停止时机从组件卸载改为用户主动关闭或应用卸载。

**Architecture:** 移除 CameraBubble 中的 stopMediaSession 清理调用，在 App 层统一管理媒体流生命周期：应用卸载时清理、用户关闭摄像头时停止。

**Tech Stack:** React 18, TypeScript, Vitest, Testing Library

---

## 文件结构

**修改文件：**

- `src/components/CameraBubble.tsx` — 移除 useEffect 清理函数中的 stopMediaSession 调用
- `src/App.tsx` — 添加应用卸载清理 useEffect，handleSettingsChange 中调用 stopMediaSession
- `src/App.test.tsx` — 新增测试覆盖

---

### Task 1: 移除 CameraBubble 中的媒体流清理逻辑

**Files:**

- Modify: `src/components/CameraBubble.tsx:49-52`

- [ ] **Step 1: 移除 CameraBubble 中的 stopMediaSession 清理 useEffect**

打开 `src/components/CameraBubble.tsx`，删除第 49-52 行的 useEffect 清理函数：

```tsx
// 删除以下代码块：
useEffect(() => {
  return () => {
    stopMediaSession(session);
  };
}, [session]);
```

同时移除顶部对 `stopMediaSession` 的导入（第 6 行），因为不再使用：

```tsx
// 修改导入，移除 stopMediaSession
import { type MediaSessionState } from '../features/media/mediaService';
```

修改后的导入应为：

```tsx
import type { MediaSessionState } from '../features/media/mediaService';
```

- [ ] **Step 2: 运行 CameraBubble 测试验证无破坏**

Run: `npm test -- src/components/CameraBubble.test.tsx`

Expected: 所有测试通过

- [ ] **Step 3: 提交 CameraBubble 修改**

```bash
git add src/components/CameraBubble.tsx
git commit -m "refactor: remove stopMediaSession from CameraBubble cleanup

CameraBubble 不再管理媒体流的停止，由 App 层统一处理。
"
```

---

### Task 2: 在 App 层添加应用卸载时的媒体流清理

**Files:**

- Modify: `src/App.tsx`

- [ ] **Step 1: 添加导入 stopMediaSession**

在 `src/App.tsx` 顶部导入区域（约第 7-10 行），添加 `stopMediaSession` 到现有导入：

```tsx
import {
  requestMediaSession,
  stopMediaSession,
  type MediaSessionState,
} from './features/media/mediaService';
```

- [ ] **Step 2: 添加应用卸载清理 useEffect**

在现有 `useEffect` 区域（约第 59-65 行之后），添加新的 useEffect：

```tsx
useEffect(() => {
  return () => {
    if (mediaSession) {
      stopMediaSession(mediaSession);
    }
    if (recordingPreviewUrlRef.current) {
      URL.revokeObjectURL(recordingPreviewUrlRef.current);
    }
  };
}, [mediaSession]);
```

注意：现有的 `recordingPreviewUrl` 清理 useEffect（第 59-65 行）将被此合并，需要删除原有单独的清理 useEffect。

删除第 59-65 行的原有代码：

```tsx
// 删除以下代码块：
useEffect(() => {
  return () => {
    if (recordingPreviewUrlRef.current) {
      URL.revokeObjectURL(recordingPreviewUrlRef.current);
    }
  };
}, []);
```

- [ ] **Step 3: 运行测试验证无破坏**

Run: `npm test -- src/App.test.tsx`

Expected: 所有测试通过

- [ ] **Step 4: 提交 App 卸载清理修改**

```bash
git add src/App.tsx
git commit -m "feat: add media session cleanup on app unmount

合并应用卸载时媒体流和录制预览 URL 的清理逻辑。
"
```

---

### Task 3: 在用户关闭摄像头时停止媒体流

**Files:**

- Modify: `src/App.tsx:162-171`

- [ ] **Step 1: 在 handleSettingsChange 中调用 stopMediaSession**

定位 `handleSettingsChange` 函数中的 `shouldDisableCamera` 分支（约第 162-171 行），在 `setMediaSession` 调用前添加 `stopMediaSession`：

```tsx
if (shouldDisableCamera) {
  stopMediaSession(mediaSession); // 新增此行
  setMediaSession((prev) => ({
    audioStream: prev?.audioStream,
    camera: { status: 'unavailable' },
    microphone: prev?.microphone || { status: 'silent' },
  }));
}
```

- [ ] **Step 2: 运行测试验证无破坏**

Run: `npm test -- src/App.test.tsx`

Expected: 所有测试通过

- [ ] **Step 3: 提交用户关闭摄像头时的清理逻辑**

```bash
git add src/App.tsx
git commit -m "feat: stop media session when user disables camera

在设置面板关闭摄像头时主动停止媒体轨道。
"
```

---

### Task 4: 新增测试 - 应用卸载时停止媒体流

**Files:**

- Modify: `src/App.test.tsx`

- [ ] **Step 1: 编写测试 - 应用卸载时停止媒体流**

在 `src/App.test.tsx` 的 `describe('App', () => {` 块末尾（第 438 行之前），添加新测试：

```tsx
it('stops media session on app unmount', async () => {
  const cameraStop = vi.fn();
  const audioStop = vi.fn();
  const cameraStream = {
    getTracks: vi.fn(() => [{ stop: cameraStop }]),
  } as unknown as MediaStream;
  const audioStream = {
    getTracks: vi.fn(() => [{ stop: audioStop }]),
  } as unknown as MediaStream;

  vi.mocked(requestMediaSession).mockResolvedValueOnce({
    stream: cameraStream,
    cameraStream,
    audioStream,
    camera: { status: 'ready' },
    microphone: { status: 'ready' },
  });

  const { unmount } = render(<App />);

  fireEvent.click(screen.getByRole('button', { name: '录制设置' }));
  fireEvent.click(screen.getByLabelText('切换摄像头'));
  await screen.findByLabelText('摄像头真人预览');

  unmount();

  expect(cameraStop).toHaveBeenCalled();
  expect(audioStop).toHaveBeenCalled();
});
```

- [ ] **Step 2: 运行新测试验证通过**

Run: `npm test -- src/App.test.tsx -- --grep "stops media session on app unmount"`

Expected: 测试通过

- [ ] **Step 3: 提交新测试**

```bash
git add src/App.test.tsx
git commit -m "test: add test for media session cleanup on unmount"
```

---

### Task 5: 新增测试 - 用户关闭摄像头时停止媒体流

**Files:**

- Modify: `src/App.test.tsx`

- [ ] **Step 1: 编写测试 - 用户在设置面板关闭摄像头时停止媒体流**

在 `src/App.test.tsx` 测试块末尾添加：

```tsx
it('stops camera tracks when user disables camera from settings', async () => {
  const cameraStop = vi.fn();
  const cameraStream = {
    getTracks: vi.fn(() => [{ stop: cameraStop }]),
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
  await screen.findByLabelText('摄像头真人预览');

  fireEvent.click(screen.getByLabelText('切换摄像头'));

  expect(cameraStop).toHaveBeenCalled();
  expect(screen.queryByLabelText('摄像头真人预览')).not.toBeInTheDocument();
});
```

- [ ] **Step 2: 运行新测试验证通过**

Run: `npm test -- src/App.test.tsx -- --grep "stops camera tracks when user disables camera"`

Expected: 测试通过

- [ ] **Step 3: 提交新测试**

```bash
git add src/App.test.tsx
git commit -m "test: add test for camera stop when user disables from settings"
```

---

### Task 6: 新增测试 - 录制范围预览显示时摄像头流不被停止

**Files:**

- Modify: `src/App.test.tsx`

- [ ] **Step 1: 编写测试 - 录制范围预览显示时摄像头流不被停止**

在 `src/App.test.tsx` 测试块末尾添加：

```tsx
it('does not stop camera stream when showing recording range preview', async () => {
  const cameraStop = vi.fn();
  const cameraStream = {
    getTracks: vi.fn(() => [{ stop: cameraStop }]),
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
  await screen.findByLabelText('摄像头真人预览');

  fireEvent.click(screen.getByRole('button', { name: '开始录制' }));

  // CameraBubble 卸载，但媒体流不应停止
  expect(cameraStop).not.toHaveBeenCalled();
  expect(screen.getByLabelText('录制范围内摄像头预览')).toBeInTheDocument();
});
```

- [ ] **Step 2: 运行新测试验证通过**

Run: `npm test -- src/App.test.tsx -- --grep "does not stop camera stream when showing recording range preview"`

Expected: 测试通过

- [ ] **Step 3: 提交新测试**

```bash
git add src/App.test.tsx
git commit -m "test: verify camera stream persists during recording range preview"
```

---

### Task 7: 最终验证

- [ ] **Step 1: 运行全量测试**

Run: `npm test`

Expected: 所有测试通过

- [ ] **Step 2: 运行 lint 检查**

Run: `npm run lint`

Expected: 无错误

- [ ] **Step 3: 运行格式检查**

Run: `npm run format:check`

Expected: 无错误

- [ ] **Step 4: 运行构建**

Run: `npm run build`

Expected: 构建成功

---

## 自检清单

**Spec 覆盖检查：**

- [x] 移除 CameraBubble 中的 stopMediaSession 清理 → Task 1
- [x] App 层应用卸载清理 → Task 2
- [x] handleSettingsChange 中关闭摄像头时停止媒体流 → Task 3
- [x] 测试：应用卸载停止媒体流 → Task 4
- [x] 测试：用户关闭摄像头停止媒体流 → Task 5
- [x] 测试：录制范围预览不停止媒体流 → Task 6

**Placeholder 检查：**

- 无 TBD、TODO、fill in details 等占位符
- 所有代码步骤包含完整代码
- 所有命令包含预期输出说明

**类型一致性检查：**

- `mediaSession` 类型为 `MediaSessionState | null`
- `stopMediaSession` 参数类型为 `MediaSessionState | null`
- 所有引用一致
