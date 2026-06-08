# DrawTake MVP 复盘

日期：2026-06-08

关联计划：[2026-06-05-drawtake-mvp-implementation-plan.md](../plans/2026-06-05-drawtake-mvp-implementation-plan.md)

## 结论

DrawTake MVP 已完成计划中的核心闭环：Excalidraw 白板、IndexedDB 自动保存、摄像头/麦克风降级、右侧录制浮层、组合 canvas 录制、WebM 预览下载、封面 PNG 下载和发布文案复制。

当前实现以 Chrome/Edge 桌面版为首版验收浏览器，录制源使用隐藏组合 canvas，将 Excalidraw 画布、光标高亮和可选摄像头画面绘制到同一画面，再通过 `canvas.captureStream()` 与麦克风音轨合成 WebM。

## 已完成范围

- 基于 React、Vite、TypeScript 建立前端项目，并配置 lint、format、测试和构建脚本。
- 集成 `@excalidraw/excalidraw`，让白板占满首屏，DrawTake 控件仅作为轻量悬浮层出现。
- 使用 IndexedDB 保存和恢复最近一次白板内容，保存失败只展示轻量提示。
- 支持摄像头开启、关闭和授权失败降级；麦克风失败时允许无声录制。
- 实现 Excalicord 风格右侧录制块，包括默认态、3 秒倒计时、计时、停止、生成中、失败重试。
- 实现 MediaRecorder 录制核心，并处理不支持 API、空 blob、录制失败等异常。
- 实现导出弹窗，包含视频预览、WebM 下载、封面 PNG 下载、标题/摘要编辑和发布文案复制。
- 增加 WebM 兼容提示：QuickTime 可能无法打开，可使用浏览器、VLC 或 IINA 播放。

## 验证记录

- `npm test`：10 个测试文件、33 个测试全部通过。
- `npm run build`：通过，保留 Vite 对 Excalidraw 相关大 chunk 的体积警告。
- `npm run lint`：通过。
- `npm run format:check`：通过。
- 浏览器验收：在 `http://127.0.0.1:5173/` 完成一次短录制，停止后出现导出弹窗，WebM blob URL、封面 PNG data URL 和 QuickTime 提示均存在，录制浮层回到可再次开始录制状态。

## 已知限制

- WebM 是首版导出格式，Safari 和 QuickTime 兼容性不作为 MVP 承诺范围。
- 浏览器端真实摄像头和麦克风权限依赖用户设备与授权状态，自动化测试通过 mock 覆盖，最终验收仍建议在 Chrome 桌面版手动确认一次。
- 构建产物中 Excalidraw 依赖较大，当前仅作为警告保留，后续可用动态导入或 manual chunks 优化。
- `npm audit` 仍提示依赖漏洞，需要在单独的依赖治理任务中评估升级风险。

## 后续建议

- 增加浏览器端摄像头开启录制、拒绝摄像头、拒绝麦克风的人工验收截图。
- 增加录制画质和帧率设置，让用户在流畅度和文件大小之间选择。
- 增加关闭导出弹窗和重新录制入口，减少连续试录时的操作成本。
- 评估 MP4 转码或服务端转码方案，改善非 Chrome 生态的播放兼容性。
