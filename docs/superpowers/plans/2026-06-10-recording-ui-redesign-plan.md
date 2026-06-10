# DrawTake 录制 UI 极简改造方案

> **面向 agentic workers：** 本文是录制相关 UI 的改造方案与实施路线。真正执行时，先使用 `superpowers:executing-plans` 或 `superpowers:subagent-driven-development`，再按任务拆分逐步落地。本文不包含实现代码。

**目标：** 将 DrawTake 除 Excalidraw 白板本体外的录制相关界面，从默认 SaaS 浮层感升级为克制、清晰、文档式的录制制作台。

**架构：** 保留现有 React 组件边界和录制调用链，不重写白板、录制会话、媒体授权和导出逻辑。改造重点放在 `RecordingDock`、`SettingsPanel`、`RecordingRangePreview`、`CameraBubble`、`ExportDialog` 和 `global.css` 的信息层级、视觉 token、状态反馈与响应式布局。

**Tech Stack:** Vite 6、React 18、TypeScript 5、纯 CSS、Vitest、Testing Library、MediaRecorder、canvas captureStream。

---

## 1. 背景与范围

本方案来自对当前录制链路的 UI 审计，范围包括：

- 录制浮动控件：`src/components/RecordingDock.tsx`
- 录制设置面板：`src/components/SettingsPanel.tsx`
- 录制范围确认层：`src/components/RecordingRangePreview.tsx`
- 摄像头预览：`src/components/CameraBubble.tsx`
- 导出弹窗：`src/features/exporting/ExportDialog.tsx`
- 导出封面生成：`src/features/exporting/exportAssets.ts`
- 全局样式：`src/styles/global.css`

不改造：

- Excalidraw 内部工具栏、画布样式和交互。
- 录制底层能力：`recordingSession.ts`。
- 媒体授权策略：`mediaService.ts`。
- 白板场景持久化：`sceneStorage.ts`。

## 2. 当前问题摘要

### 2.1 信息层级问题

录制 dock 把“麦克风状态、设置、发布素材、开始录制”堆在一个 116px 宽的竖向浮层里，主操作没有压倒性优先级。它看起来像一支小遥控器，而不是录制工作流入口。

设置面板只列出“画面比例、摄像头、光标高亮”，没有组织成用户能理解的录制规格。比例选项没有真实尺寸，用户无法确认最终输出规格。

录制范围确认层只有“最终视频内容范围”这个标签，没有显示当前比例、平台和尺寸。操作按钮浮在右上角，和构图框之间缺少关系。

导出弹窗把视频预览、兼容提示、发布标题、发布摘要、下载视频、下载封面、复制文案放在同一层级，像表单弹窗，不像录制完成后的交付工作台。

### 2.2 排版问题

全局字体优先使用 `Inter`，整体偏默认 SaaS。标题、分组标题、说明文本的字号差异较小，层级主要依赖字重，缺少编辑感工具所需的排版节奏。

计时器虽然使用 `tabular-nums`，但录制中状态的视觉重心不足。导出封面生成也硬编码 `Inter`，封面看起来更像测试图而不是可发布素材。

### 2.3 视觉密度问题

录制 dock 在很小面积里塞入 4 个信息/操作单元，密度高但效率不高。设置面板的 6 个比例卡片等权排列，占据主体空间却缺少预览和解释。

导出弹窗宽度较大但内部间距偏紧，视频、表单和操作按钮都挤在一个卡片里。录制范围确认层同时出现遮罩、绿色框、绿色标签、右上角操作条和原录制 dock，视觉负担偏重。

### 2.4 AI 感严重的地方

当前颜色语义过于模板化：红色等于录制，绿色等于确认，蓝色等于提示，灰蓝大阴影等于浮层。这是典型的默认 AI/SaaS 组件语言。

多个浮层重复使用重阴影，摄像头圆形 bubble 也像直播软件贴纸。Lucide 图标虽然是现有依赖，但它会加强“默认 AI 图标库”的观感，需要通过尺寸、权重和布局克制来压低存在感。

## 3. 设计方向

### 3.1 设计关键词

- 文档式
- 克制
- 制作台
- 暖白画布
- 炭黑主操作
- 低噪声状态反馈
- 少颜色、少阴影、少装饰

### 3.2 视觉 token 建议

字体：

- UI 和正文：`SF Pro Display`, `Geist Sans`, `Helvetica Neue`, `system-ui`, `sans-serif`
- 数字和尺寸：`Geist Mono`, `SF Mono`, `JetBrains Mono`, `monospace`
- 不引入远程字体；若后续引入 Geist，应明确新增依赖或自托管字体文件。

颜色：

- 页面底色：`#FBFBFA`
- 主面板：`#FFFFFF`
- 次级面：`#F7F6F3`
- 主文字：`#111111`
- 次级文字：`#787774`
- 边框：`#EAEAEA`
- 主操作：`#111111`
- 主操作 hover：`#333333`
- 录制状态点：保留小面积红色，不再大面积红色按钮。
- 确认状态：不用亮绿色大按钮，改用炭黑主按钮。

形状：

- 面板和卡片半径：8px 或 12px。
- 主按钮半径：6px。
- 摄像头预览：从圆形改为 12px 圆角矩形，除非用户明确需要头像感。
- 避免大面积 `rounded-full`。

阴影：

- 默认不用重阴影。
- 必要浮层使用 `0 2px 8px rgba(0, 0, 0, 0.04)` 级别的低透明阴影。
- 主要依赖边框、留白和层级，而不是阴影表达浮起。

## 4. 改造后的目标体验

### 4.1 普通编辑状态

录制 dock 从竖向遥控器改为横向 mini bar 或更清晰的浮动制作台：

```text
麦克风待授权    设置    开始录制
```

主按钮只保留一个清晰入口：“开始录制”。发布素材在没有录制结果前不显示，或显示为禁用状态并说明“录制完成后可导出”。

### 4.2 设置状态

设置面板改名为“录制规格”，分为三组：

- 输出比例：平台、比例、尺寸、方向预览。
- 画面元素：摄像头。
- 辅助效果：光标高亮。

比例选项示例：

```text
YouTube
16:9
1280 x 720
```

选中态使用炭黑边框和暖白背景，不使用红色警告感。

### 4.3 录制范围确认状态

范围确认层改成“构图模式”：

- 遮罩更轻。
- 框线使用炭黑或中性灰，不用亮绿色。
- 角点是小型方形控制柄。
- 框上或框下显示规格信息：`小红书 · 3:4 · 1080 x 1440`。
- 操作条贴近构图框底部或右下角，形成上下文。

### 4.4 录制中状态

录制中 mini bar 只显示：

```text
REC  00:12    停止
```

`REC` 使用小红点或细小红色文本，停止按钮使用炭黑主按钮。计时器使用等宽数字，视觉上比普通按钮更稳定。

### 4.5 导出状态

导出弹窗改为录制完成工作台：

- 左侧或上方：大视频预览。
- 右侧或下方：发布标题、摘要、封面信息。
- 主操作：下载 WebM。
- 次级操作：下载封面、复制文案。
- 兼容提示降级为低噪声说明。

推荐桌面布局：

```text
导出录制

+----------------------+----------------------+
| 视频预览             | 发布信息             |
|                      | 标题                 |
|                      | 摘要                 |
|                      | 下载 WebM            |
|                      | 下载封面  复制文案   |
+----------------------+----------------------+
```

移动端布局改为单列。

## 5. 分阶段实施方案

### Phase 1: 建立视觉基础

**目标：** 先统一字体、颜色、边框、阴影和基础按钮状态，降低 AI 默认感。

**涉及文件：**

- Modify: `src/styles/global.css`
- Modify: `src/features/exporting/exportAssets.ts`

**主要动作：**

- 替换全局字体栈，移除 `Inter` 优先级。
- 定义 CSS 变量：颜色、边框、半径、阴影、字体。
- 将重阴影替换为低透明边框/轻阴影。
- 统一按钮 hover、active、focus-visible 状态。
- 导出封面改用新的字体栈和更克制的标题块。

**验收：**

- 页面不再呈现灰蓝 SaaS 默认感。
- 所有自有浮层看起来属于同一套系统。
- 键盘 focus 清晰可见。

### Phase 2: 改造录制 dock

**目标：** 让“开始录制”成为唯一主入口，降低非关键操作噪声。

**涉及文件：**

- Modify: `src/components/RecordingDock.tsx`
- Modify: `src/components/RecordingDock.test.tsx`
- Modify: `src/styles/global.css`

**主要动作：**

- 将 idle 状态改为横向 mini bar 或更宽的紧凑面板。
- 麦克风状态改成状态点 + 短文案。
- 设置变为次级图标按钮。
- 发布素材在无预览时隐藏或禁用。
- 录制中状态改为 `REC + timer + stop`。
- 生成预览状态改成更具体的“正在整理录制...”并保留稳定容器尺寸，避免跳动。

**验收：**

- 初始状态下，用户第一眼能找到“开始录制”。
- 录制中状态不再像两个散落控件。
- dock 在白板上遮挡更少。

### Phase 3: 改造录制规格面板

**目标：** 把设置面板从控件集合升级为录制规格配置。

**涉及文件：**

- Modify: `src/components/SettingsPanel.tsx`
- Modify: `src/components/SettingsPanel.test.tsx`
- Modify: `src/features/settings/recordingSettings.ts`
- Modify: `src/styles/global.css`

**主要动作：**

- 标题改为“录制规格”。
- 比例卡片显示平台、比例、尺寸。
- 为横屏、竖屏、方形提供小型比例预览图。
- 分组为“输出比例”“画面元素”“辅助效果”。
- 如果保留 custom，明确显示 `1280 x 720`，后续再做自定义输入。

**验收：**

- 用户能在面板中直接理解最终输出尺寸。
- 选中态不依赖红色。
- 设置开关在视觉上和比例卡片属于同一套系统。

### Phase 4: 改造范围确认层

**目标：** 将调试感绿色框改成专业构图确认模式。

**涉及文件：**

- Modify: `src/components/RecordingRangePreview.tsx`
- Modify: `src/components/RecordingRangePreview.test.tsx`
- Modify: `src/hooks/useRecordingFrame.ts`
- Modify: `src/hooks/useRecordingFrame.test.ts`
- Modify: `src/styles/global.css`

**主要动作：**

- 框线、角点和遮罩使用中性色。
- 框内增加规格标签：平台、比例、尺寸。
- 操作条靠近构图框，不浮在页面右上角。
- 摄像头预览改为圆角矩形，并和录制输出中的摄像头形状一致。
- 当前 dock 在范围确认时隐藏或弱化，避免双浮层竞争。

**验收：**

- 范围确认层看起来像“构图工具”，不是 debug overlay。
- 用户能确认当前平台比例和尺寸。
- 拖拽/缩放控制柄仍清楚可用。

### Phase 5: 改造导出工作台

**目标：** 把导出弹窗变成录制完成后的交付界面。

**涉及文件：**

- Modify: `src/features/exporting/ExportDialog.tsx`
- Modify: `src/features/exporting/ExportDialog.test.tsx`
- Modify: `src/features/exporting/exportAssets.ts`
- Modify: `src/features/exporting/exportAssets.test.ts`
- Modify: `src/styles/global.css`

**主要动作：**

- 桌面端改为预览 + 发布信息双列布局。
- 移动端保持单列。
- 主按钮只保留“下载 WebM”。
- “下载封面 PNG”“复制发布文案”降为次级按钮或文本按钮。
- 复制发布文案后显示“已复制”状态。
- 兼容提示变成低优先级说明。

**验收：**

- 导出界面能自然引导用户先看视频，再下载或复制。
- 三个操作不再同权。
- 复制操作有明确反馈。

## 6. 测试计划

### 单元和组件测试

需要更新或新增：

- `src/components/RecordingDock.test.tsx`
  - idle 状态主按钮存在。
  - 无预览时发布入口隐藏或 disabled。
  - 录制中显示 `REC`、计时器和停止按钮。
  - 生成预览状态显示稳定文案。

- `src/components/SettingsPanel.test.tsx`
  - 比例卡片显示尺寸。
  - 点击比例仍调用 `onSettingsChange`。
  - 摄像头和光标高亮开关仍受控。

- `src/components/RecordingRangePreview.test.tsx`
  - 显示平台、比例、尺寸。
  - 取消和确认回调不变。
  - 摄像头预览存在时可定位。

- `src/features/exporting/ExportDialog.test.tsx`
  - 主下载操作存在。
  - 次级导出操作存在。
  - 点击复制后显示反馈。
  - Escape 仍可关闭。

- `src/features/exporting/exportAssets.test.ts`
  - 默认标题和摘要不变。
  - 封面生成仍返回 data URL。

### 手动验证

完成每个 phase 后至少验证：

```bash
npm test
npm run lint
npm run format:check
npm run build
```

UI 手动走查：

1. 打开白板页面，确认 dock 不遮挡 Excalidraw 主要工具。
2. 打开录制规格面板，切换 16:9、3:4、9:16、1:1。
3. 点击开始录制，确认先进入范围确认层。
4. 拖拽/缩放录制范围。
5. 确认录制，观察倒计时和录制中状态。
6. 停止录制，查看导出工作台。
7. 下载 WebM、下载封面、复制发布文案。

## 7. 风险与约束

- 不新增依赖是默认策略。若要替换 Lucide 为 Phosphor 或 Radix Icons，需要单独说明收益和替代方案。
- 当前 Excalidraw 自带 UI 是浅色、圆角、轻阴影风格。DrawTake 自有 UI 应该更克制，但不能和 Excalidraw 完全割裂。
- 录制 dock 和摄像头预览支持拖拽，改变尺寸或布局时必须重新验证边界限制和 localStorage 位置恢复。
- 范围确认层涉及拖拽和缩放，不要只改样式，必须验证鼠标事件仍可用。
- 导出弹窗的 `videoUrl` 和 `coverPngUrl` 可能较大，改布局时不要增加不必要的重渲染。

## 8. 推荐执行顺序

1. Phase 1：视觉 token 与基础状态。
2. Phase 2：录制 dock。
3. Phase 3：录制规格面板。
4. Phase 4：范围确认层。
5. Phase 5：导出工作台。

每个 phase 单独提交，避免一次性大改导致视觉和行为问题混在一起。

## 9. 最终验收标准

- 自有录制 UI 不再像默认 SaaS 模板。
- 录制主入口清晰，辅助入口降噪。
- 设置面板能解释最终输出规格。
- 范围确认层像构图工具，不像调试 overlay。
- 录制中状态有明确的 `REC` 语义和稳定计时器。
- 导出界面体现完成工作流，而不是普通表单弹窗。
- 全量测试、lint、format check、build 通过。
