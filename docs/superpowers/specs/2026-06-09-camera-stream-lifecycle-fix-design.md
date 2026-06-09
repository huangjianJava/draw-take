# 摄像头媒体流生命周期修复设计

## 问题定位

当前 `CameraBubble` 组件的 useEffect 清理函数在组件卸载时调用 `stopMediaSession`，导致：

1. 点击录制 → `RecordingRangePreview` 显示 → `CameraBubble` 卸载 → 摄像头轨道停止
2. 用户确认录制或取消 → `CameraBubble` 重新渲染，但媒体轨道已停止，摄像头黑屏
3. 正式录制时 `RecordingCanvas` 也无法获取摄像头画面

根因：媒体流资源的生命周期被错误绑定到展示组件的渲染周期。

## 解决思路

将 `stopMediaSession` 的调用时机从 CameraBubble 组件卸载时，改为用户主动关闭摄像头或应用卸载时。媒体流状态由 App 层统一管理，CameraBubble 仅作为展示者。

## 修改范围

### CameraBubble.tsx

移除 useEffect 清理函数中对 `stopMediaSession` 的调用：

```tsx
// 移除以下代码（约第 49-52 行）
useEffect(() => {
  return () => {
    stopMediaSession(session);
  };
}, [session]);
```

保留现有的 `videoRef.srcObject` 设置逻辑，CameraBubble 仅作为展示者，不再管理流的停止。

### App.tsx

1. 添加应用卸载时的清理 useEffect：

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

2. 在 `handleSettingsChange` 中，当用户关闭摄像头时停止媒体流：

现有代码已处理 `shouldDisableCamera` 的情况，需在 `setMediaSession` 前调用 `stopMediaSession`：

```tsx
if (shouldDisableCamera) {
  stopMediaSession(mediaSession); // 新增
  setMediaSession((prev) => ({
    audioStream: prev?.audioStream,
    camera: { status: 'unavailable' },
    microphone: prev?.microphone || { status: 'silent' },
  }));
}
```

## 测试覆盖

### CameraBubble.test.tsx

需要更新测试，移除对"组件卸载时停止媒体流"的断言。

### App.test.tsx

新增测试：

- 应用卸载时停止媒体流
- 用户在设置面板关闭摄像头时停止媒体流
- 录制范围预览显示时摄像头流不被停止

## 边界情况

- 用户未授权摄像头：`mediaSession` 为 null 或 `camera.status === 'unavailable'`，`stopMediaSession` 调用无副作用
- 录制过程中关闭摄像头：需要考虑是否允许此操作，或在录制期间禁用摄像头开关（可作为后续优化）
