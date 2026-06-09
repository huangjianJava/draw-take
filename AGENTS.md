# AGENTS.md

本文件是 DrawTake 项目中面向 Codex/Claude/Gemini 等编程 Agent 的协作规范。进入本仓库后，优先遵守本文；如用户在对话中给出更具体要求，以用户要求为准。

## 项目概览

DrawTake 是一个基于 Excalidraw 的白板录制工具 MVP，目标是把白板绘制、摄像头、麦克风、光标高亮和平台比例预设合成为可导出的视频素材。

技术栈：

- Vite 6 + React 18 + TypeScript 5
- Excalidraw：核心白板画布
- MediaRecorder / canvas captureStream：浏览器录制能力
- localStorage / IndexedDB：录制设置与白板场景持久化
- Vitest + Testing Library + jsdom：单元和组件测试
- ESLint 9 + typescript-eslint + react-hooks 规则
- Prettier 3：格式化，单引号，尾随逗号

运行环境：

- Node 版本需满足 `^20.19.0 || >=22.12.0`
- 包管理使用 npm，仓库包含 `package-lock.json`
- 项目为 ESM：`package.json` 中 `"type": "module"`

## 常用命令

```bash
npm run dev
npm test
npm run lint
npm run format:check
npm run build
```

提交前至少运行：

```bash
npm test
npm run lint
npm run format:check
npm run build
```

如果只改了很小范围，可以先跑相关测试文件，再在最终确认前跑全量验证。

## 目录结构

```text
src/
  App.tsx                         应用编排层，连接白板、录制、设置、导出和媒体状态
  main.tsx                        React 入口
  components/                     跨 feature 的界面组件
    CameraBubble.tsx              摄像头入口和摄像头状态提示
    RecordingDock.tsx             底部录制控制条
    SettingsPanel.tsx             录制设置面板
  features/
    exporting/                    导出预览和导出素材生成
    media/                        摄像头/麦克风授权、媒体流状态、资源停止
    recording/                    合成 canvas 与 MediaRecorder 会话
    settings/                     录制设置模型、比例预设、localStorage 读写
    whiteboard/                   Excalidraw 白板和场景持久化
  hooks/                          通用 React hooks
  styles/global.css               全局样式和主要 UI 布局
  test/setup.ts                   Vitest 测试环境初始化
docs/
  superpowers/specs/              规格文档
  superpowers/plans/              实施计划
  superpowers/reviews/            审查/复盘文档
```

约定：

- feature 内部的领域逻辑优先放在 `src/features/<feature>/`。
- 跨 feature 组合和状态编排优先放在 `src/App.tsx`，但不要让 App 继续膨胀成业务逻辑仓库。
- 展示型、跨 feature 的 UI 放在 `src/components/`。
- 测试文件与被测文件同目录，命名为 `*.test.ts` 或 `*.test.tsx`。

## 编码规范

- 使用 TypeScript 严格模式，不引入 `any` 逃避类型；确需桥接浏览器 API 或测试 mock 时，使用局部、可解释的类型断言。
- React 组件使用函数组件和 hooks。遵守 `react-hooks` lint 规则，保持依赖数组准确。
- 组件 props 使用显式类型或 interface。受控组件必须通过 props 接收状态并通过回调通知变更。
- 领域常量、类型、默认值和持久化 key 集中定义在对应 feature 模块中，避免在组件内重复字符串。
- 浏览器副作用需要有边界：
  - 媒体授权集中走 `features/media/mediaService.ts`。
  - 录制会话集中走 `features/recording/recordingSession.ts`。
  - 录制设置集中走 `features/settings/recordingSettings.ts`。
  - 白板场景持久化集中走 `features/whiteboard/sceneStorage.ts`。
- 操作 `MediaStreamTrack`、`URL.createObjectURL`、计时器、动画帧时，必须考虑清理逻辑。
- localStorage、IndexedDB、MediaRecorder、canvas、navigator.mediaDevices 等浏览器 API 要考虑不可用或权限失败场景。
- UI 文案以简体中文为主，保持短句、明确、适合工具型产品。
- 样式优先沿用 `src/styles/global.css` 中的现有命名、层级和视觉语言，避免无关的大改版。
- 不要引入新依赖，除非收益明确且已有代码无法合理完成；新增依赖需说明用途和替代方案。

## 测试规范

测试框架为 Vitest + Testing Library，环境是 jsdom。

新增或修改行为时，优先补测试：

- 纯函数、设置模型、存储合并、导出数据等逻辑用 `*.test.ts`。
- React 组件交互、可访问名称、按钮点击、弹窗状态用 `*.test.tsx`。
- App 级测试用于覆盖跨模块流程，例如设置面板影响录制 canvas、录制开始/停止、导出预览出现。

测试要求：

- 用户交互优先使用 Testing Library 的 role、label、text 查询，少用实现细节选择器。
- 对 MediaRecorder、canvas、requestAnimationFrame、URL、localStorage、IndexedDB、navigator.mediaDevices 等浏览器 API 做显式 mock 或 spy。
- 每个测试需要清理 fake timers、spy、DOM 节点和全局替换，避免污染后续用例。
- 断言行为结果，不只断言函数被调用。例如比例预设要断言 canvas 真实 `width` / `height`。
- 权限失败、API 不支持、空录制结果、坏 JSON、存储不可用等失败路径要覆盖。
- 文档或样式纯调整可不新增测试，但如果影响可见交互或状态流，必须补测试。

推荐验证顺序：

1. 先跑相关测试文件，例如：

   ```bash
   npm test -- src/features/settings/recordingSettings.test.ts
   ```

2. 再跑全量：

   ```bash
   npm test
   npm run lint
   npm run format:check
   npm run build
   ```

## 代码评审规范

评审时先看风险，再看风格。输出应优先列问题，按严重程度排序，并给出文件和行号。

重点检查：

- 用户流程是否被破坏：白板、录制、设置、摄像头、导出是否还能串起来。
- 状态来源是否单一：避免同一设置在 App、组件、本地存储之间出现不同步副本。
- 受控组件是否真的受控：开关、按钮、弹窗选中态不能只改本地 UI。
- 副作用是否清理：媒体轨道、object URL、timer、requestAnimationFrame、事件监听器。
- 权限和兼容性：摄像头/麦克风被拒绝、MediaRecorder 不存在、localStorage 不可用时是否有降级。
- 测试是否覆盖新增行为和失败路径，是否只是快照式或过度 mock。
- 样式是否影响移动端/小屏布局，文字是否溢出或遮挡主要控件。
- 是否误改了 docs、计划、review 或用户已有未提交变更。

评审结论建议包含：

- 发现的问题列表，含严重级别。
- 未验证或剩余风险。
- 已运行的命令和结果。
- 如果无问题，明确写“未发现阻塞问题”，并说明测试覆盖边界。

## 调用链分析规范

修改功能前必须先分析调用链，尤其是录制、媒体和设置相关改动。

建议步骤：

1. 定位入口：
   - UI 入口通常在 `App.tsx`、`RecordingDock.tsx`、`SettingsPanel.tsx`、`CameraBubble.tsx`。
   - 浏览器能力入口通常在 `mediaService.ts`、`recordingSession.ts`、`RecordingCanvas.tsx`。
   - 持久化入口通常在 `recordingSettings.ts`、`sceneStorage.ts`。

2. 追踪状态：
   - 状态在哪个组件或模块创建？
   - 是否持久化？
   - 是否传给 canvas、MediaRecorder、Excalidraw 或导出组件？
   - 是否存在派生状态被反写到源状态的风险？

3. 追踪副作用：
   - 是否触发权限请求？
   - 是否创建媒体流、录制流、object URL、timer、animation frame？
   - 何时释放？
   - 错误路径是否也释放？

4. 追踪用户可见结果：
   - 控件可见状态是否变化？
   - 录制 canvas 尺寸或绘制内容是否变化？
   - 错误提示是否出现？
   - 导出预览是否可用？

5. 追踪测试覆盖：
   - 纯逻辑测试覆盖模型和边界。
   - 组件测试覆盖点击和可访问状态。
   - App 测试覆盖跨模块调用链。

常用搜索命令：

```bash
rg "createRecordingSession|RecordingCanvas|requestMediaSession|recordingSettings|localStorage" src
rg "onRecordingStart|onSettingsChange|onSessionChange" src
rg "MediaRecorder|captureStream|getUserMedia|createObjectURL" src
```

调用链记录建议使用这种格式：

```text
用户点击录制设置
  -> RecordingDock.onOpenSettings
  -> App.setIsSettingsOpen(true)
  -> SettingsPanel 渲染当前 recordingSettings
  -> 用户选择比例
  -> SettingsPanel.onSettingsChange(nextSettings)
  -> App.updateRecordingSettings
  -> saveRecordingSettings(localStorage)
  -> getRecordingCanvasSize
  -> RecordingCanvas.canvasSize
  -> 隐藏合成 canvas width/height 改变
```

## 开发流程建议

- 开始前先看 `git status --short`，不要覆盖用户已有改动。
- 对行为改动采用小步提交思路：先补失败测试，再实现，再跑相关测试。
- 修改计划、规格、review 等文档时使用简体中文。
- UI 改动完成后，尽量用本地浏览器实际点一遍关键流程。
- 若本地开发服务因沙箱无法监听端口，需要按当前环境的权限流程申请授权，不要绕过。
- 完成前必须给出实际验证结果，不要用“应该可以”代替命令输出。

## 当前核心调用链速览

录制主链路：

```text
RecordingDock 点击开始录制
  -> App.handleRecordingStart
  -> createRecordingSession({ canvas, microphoneStream })
  -> canvas.captureStream(frameRate)
  -> MediaRecorder.start()
  -> RecordingDock 点击停止录制
  -> MediaRecorder.stop()
  -> Blob
  -> URL.createObjectURL
  -> ExportDialog 预览和下载
```

白板保存链路：

```text
WhiteboardCanvas
  -> Excalidraw.onChange
  -> pickAppStateForStorage
  -> debounce
  -> whiteboardSceneStorage.save
  -> 页面卸载时保存 pending scene
```

媒体授权链路：

```text
CameraBubble 或 SettingsPanel 摄像头开关
  -> App / CameraBubble 调用 requestMediaSession
  -> getUserMedia({ video: true, audio: true })
  -> 失败后依次尝试 audio only / video only
  -> MediaSessionState
  -> CameraBubble、RecordingDock、RecordingCanvas 使用状态
```

录制设置链路：

```text
App 初始化
  -> loadRecordingSettings
  -> SettingsPanel 展示受控设置
  -> onSettingsChange
  -> saveRecordingSettings
  -> getRecordingCanvasSize
  -> RecordingCanvas.canvasSize / cursorHighlightEnabled / cameraStream
```
