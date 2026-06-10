# DrawTake

基于 Excalidraw 的录制工具，支持白板绘制 + 摄像头录制 + 视频导出。

## 技术栈

- **框架:** React 18 + TypeScript
- **构建:** Vite
- **白板:** @excalidraw/excalidraw
- **图标:** lucide-react
- **测试:** Vitest + @testing-library/react

## 项目结构

```
src/
├── App.tsx                 # 应用入口，状态管理和组件编排
├── components/             # UI 组件
│   ├── CameraBubble.tsx    # 摄像头预览气泡
│   ├── RecordingDock.tsx   # 录制控制块（可拖拽）
│   ├── RecordingRangePreview.tsx  # 录制范围确认框
│   └── SettingsPanel.tsx   # 录制规格设置面板
├── features/               # 功能模块
│   ├── exporting/          # 视频导出
│   ├── media/              # 媒体设备管理（摄像头、麦克风）
│   ├── recording/          # 录制核心逻辑（Canvas 合成、Session）
│   ├── settings/           # 录制规格配置（比例、分辨率）
│   └── whiteboard/         # Excalidraw 白板集成
├── hooks/                  # 自定义 Hooks
│   ├── useDraggable.ts     # 拖拽逻辑
│   └── useRecordingFrame.ts # 录制范围框状态
├── styles/                 # 全局 CSS
│   └ global.css            # 所有样式定义
├── lib/                    # 工具函数
└── test/                   # 测试工具
```

## 开发规范

### 测试

- **要求:** 每个模块必须有对应的 `.test.ts` 或 `.test.tsx` 文件
- **运行:** `npm test` 或 `npm test:watch`
- **覆盖率:** 新功能必须包含测试

### 代码风格

- **格式化:** `npm run format` (Prettier)
- **Lint:** `npm run lint` (ESLint)
- **命名:** 组件使用 PascalCase，hooks 使用 camelCase (useXxx)

### 提交规范

- **格式:** `<type>: <description>`
- **类型:** feat, fix, style, refactor, test, docs
- **语言:** 中文描述

### 约束规则

参见 `memory/` 目录：

- `memory/announce-skill-before-step.md` — 每一步开始前必须 announce 当前使用的 skill

## 常用命令

```bash
# 开发
npm run dev

# 测试
npm test
npm test:watch

# 构建
npm run build

# 格式化
npm run format
npm run lint
```

## 架构要点

### 状态管理

App.tsx 管理全局状态：
- `mediaSession` — 媒体设备状态
- `recordingSettings` — 录制规格配置
- `recordingFrameState` — 录制范围框位置/缩放
- `isRecording` — 录制状态

### 录制流程

1. 用户点击"开始录制" → 打开 RecordingRangePreview
2. 调整录制范围 → 点击"开始录制" → 倒计时
3. 录制开始 → RecordingCanvas 合成白板 + 摄像头
4. 点击"停止" → 生成视频 blob → ExportDialog 展示预览
5. 用户填写标题/描述 → 导出或下载

### CSS 变量

全局样式使用 CSS 变量定义颜色：

```css
--color-accent: #111111;       /* 主色调 */
--color-recording: #dc2626;    /* 录制状态红色 */
--color-bg-panel: #ffffff;     /* 面板背景 */
--color-border: #eaeaea;       /* 边框颜色 */
```