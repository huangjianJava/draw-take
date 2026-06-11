# 视频导出 MP4 格式与清晰度优化设计文档

**日期**: 2026-06-11  
**状态**: 待实现  
**作者**: Claude Code

## 概述

将视频导出格式从 WebM 改为 MP4，并提升视频清晰度至 1080p 全高清分辨率，采用平衡画质（约 5Mbps 码率），以适应更广泛的播放场景和分享需求。

## 需求

1. **格式转换**: 视频导出格式修改为 MP4（H.264 + AAC）
2. **清晰度提升**: 分辨率从 720p 提升至 1080p，码率约 5Mbps

## 当前状态

- 格式：WebM（VP9/VP8 编码）
- 分辨率：1280×720 (720p)
- 帧率：30fps
- 技术：浏览器原生 MediaRecorder API

## 目标状态

- 格式：MP4（H.264 + AAC）
- 分辨率：1920×1080 (1080p)
- 帧率：30fps
- 码率：约 5Mbps（平衡画质）
- 技术：WebCodecs API（高性能） + ffmpeg.wasm（兼容 fallback）

## 架构设计

### 整体架构

新增 `VideoEncoder` 模块，负责视频编码和 MP4 封装。该模块采用策略模式，根据浏览器能力自动选择编码器：

```
VideoEncoder（策略选择器）
├── WebCodecsEncoder（高性能路径）
│   └── VideoEncoder API (H.264 硬件编码)
│   └── mp4box.js (MP4 容器封装)
└── FFmpegEncoder（兼容路径）
    └── ffmpeg.wasm (H.264 软件编码 + MP4 封装)
```

### 技术选型

| 组件 | 选择 | 理由 |
|------|------|------|
| MP4 封装（WebCodecs） | mp4box.js | 轻量（~100KB），专注 MP4 muxing |
| MP4 编码（Fallback） | ffmpeg.wasm-core | 支持完整 FFmpeg 功能 |
| 编码格式 | H.264 + AAC | 最大兼容性，所有播放器支持 |
| 容器格式 | MP4 (ISO Base Media) | 标准 MP4，兼容 QuickTime/VLC/浏览器 |

### 文件结构

```
src/features/recording/
├── RecordingSession.ts      # 录制会话（现有）
├── VideoEncoder.ts          # 编码器策略选择器（新增）
├── encoders/
│   ├── WebCodecsEncoder.ts  # WebCodecs 实现（新增）
│   ├── FFmpegEncoder.ts     # ffmpeg.wasm 实现（新增）
│   └── types.ts             # 编码器接口定义（新增）
├── ffmpeg/
│   └── ffmpegLoader.ts      # ffmpeg.wasm 加载管理（新增）
└── muxers/
    └── Mp4Muxer.ts          # MP4 容器封装（新增，供 WebCodecs 使用）
```

## 核心组件设计

### 编码器接口

所有编码器实现统一接口，确保策略切换时调用方无需修改：

```typescript
interface VideoEncoder {
  // 初始化编码器
  init(options: EncoderOptions): Promise<void>;
  
  // 添加一帧画面（Canvas 帧数据）
  addFrame(canvas: HTMLCanvasElement): void;
  
  // 添加音频数据（麦克风 PCM）
  addAudioData(audioData: AudioData): void;
  
  // 完成编码，返回 MP4 Blob
  finalize(): Promise<Blob>;
  
  // 清理资源
  dispose(): void;
}

interface EncoderOptions {
  width: number;        // 1920
  height: number;       // 1080
  frameRate: number;    // 30
  videoBitrate: number; // 5_000_000 (5 Mbps)
  audioBitrate: number; // 128_000 (128 Kbps)
}
```

### 各组件职责

**VideoEncoder.ts（策略选择器）**
- 检测 `VideoEncoder` API（WebCodecs）是否可用
- 若可用 → 创建 WebCodecsEncoder
- 若不可用 → 创建 FFmpegEncoder
- 提供统一的 `createVideoEncoder()` 工厂函数

**WebCodecsEncoder.ts**
- 使用 `VideoEncoder` API 进行 H.264 硬件编码
- 使用 `AudioEncoder` API 进行 AAC 音频编码
- 调用 Mp4Muxer 进行 MP4 容器封装
- 处理编码队列，确保帧顺序正确

**FFmpegEncoder.ts**
- 加载 ffmpeg.wasm 到 Worker
- 通过消息传递发送帧数据
- 配置 ffmpeg 命令：`-c:v libx264 -preset ultrafast -crf 23 -c:a aac -b:a 128k`
- 执行编码并返回 MP4 输出

**Mp4Muxer.ts**
- 使用 mp4box.js 库
- 创建 MP4 文件结构
- 添加视频轨道和音频轨道
- 处理 ISO Base Media File Format 规范要求

**ffmpegLoader.ts**
- 管理 ffmpeg.wasm 的加载和初始化
- 预加载：App 启动时后台加载（用户无感知）
- 按需加载：首次录制时加载并显示进度
- 缓存已加载的 ffmpeg 实例，避免重复加载

## 数据流设计

### 录制流程

```
用户点击"开始录制"
    ↓
RecordingCanvas 持续绘制合成画面（每帧）
    ↓
VideoEncoder.addFrame(canvas) ← 每帧调用（30fps）
    ↓
[编码路径分支]
    ├── WebCodecs: Canvas → VideoFrame → VideoEncoder → MP4Muxer
    └── FFmpeg: Canvas → ImageData → 消息传递 → ffmpeg worker
    ↓
麦克风音频流 → AudioEncoder/AAC → MP4Muxer/ffmpeg
    ↓
用户点击"停止录制"
    ↓
VideoEncoder.finalize()
    ↓
返回 MP4 Blob → ExportDialog 预览和下载
```

### 帧数据传递方式

**WebCodecsEncoder 帧处理：**
```typescript
// 从 Canvas 创建 VideoFrame
const videoFrame = new VideoFrame(canvas, {
  timestamp: frameCount * (1_000_000 / frameRate), // 微秒
  duration: 1_000_000 / frameRate,
});
encoder.encode(videoFrame);
videoFrame.close(); // 及时释放内存
```

**FFmpegEncoder 帧处理：**
采用消息传递方案（兼容所有部署环境）：
```typescript
// Canvas → toDataURL('image/png') → 发送给 worker
const frameUrl = canvas.toDataURL('image/png');
worker.postMessage({ type: 'frame', data: frameUrl });
```

### 音频处理

**麦克风输入 → 音频编码：**
- WebCodecs: `AudioData` → `AudioEncoder.encode()` → AAC
- FFmpeg: 麦克风流 → `MediaRecorder` 捕获 PCM → 发送给 ffmpeg worker

音频与视频的时间戳需要同步，确保最终 MP4 中音画对齐。

## 配置参数设计

### 彆制规格配置

修改现有的 `RecordingSettings` 类型，新增编码相关参数：

```typescript
type RecordingSettings = {
  // 现有字段
  aspectRatio: '16:9' | '9:16' | '4:3' | '1:1';
  
  // 新增字段
  resolution: ResolutionLevel;      // 分辨率档位
  quality: QualityLevel;           // 画质档位
};

type ResolutionLevel = '1080p' | '720p' | '480p';
type QualityLevel = 'balanced' | 'high' | 'low';

// 分辨率映射表
const RESOLUTION_MAP = {
  '1080p': { width: 1920, height: 1080 },
  '720p':  { width: 1280, height: 720 },
  '480p':  { width: 854,  height: 480 },
};

// 码率映射表（根据画质档位和分辨率动态计算）
const BITRATE_MAP = {
  '1080p': { high: 12_000_000, balanced: 5_000_000, low: 2_500_000 },
  '720p':  { high: 6_000_000,  balanced: 3_000_000, low: 1_500_000 },
  '480p':  { high: 3_000_000,  balanced: 1_500_000, low: 750_000 },
};
```

### 设置面板调整

在 `SettingsPanel.tsx` 中新增两个配置项：

```
[分辨率]  1080p（推荐） | 720p | 480p
[画质]    高 | 平衡（推荐） | 低
```

- 默认值：1080p + 平衡画质（对应本次优化需求）
- 配置保存到 localStorage，下次打开自动恢复
- 录制过程中禁止修改配置（防止参数不一致）

### Canvas 尺寸动态适配

`RecordingCanvas` 根据配置的分辨率动态创建 Canvas：

```typescript
const canvasSize = useMemo(() => {
  return RESOLUTION_MAP[recordingSettings.resolution];
}, [recordingSettings.resolution]);
```

## 错误处理与降级策略

### 编码器能力检测

用户打开录制工具时，执行能力检测：

```typescript
async function detectEncoderCapabilities() {
  // 检测 WebCodecs 支持
  const hasWebCodecs = typeof VideoEncoder !== 'undefined' 
    && typeof AudioEncoder !== 'undefined';
  
  // 检测 WebCodecs H.264 编码支持
  let supportsH264 = false;
  if (hasWebCodecs) {
    const config = {
      codec: 'avc1.42001E', // H.264 Baseline Profile
      width: 1920,
      height: 1080,
      bitrate: 5_000_000,
      framerate: 30,
    };
    supportsH264 = await VideoEncoder.isConfigSupported(config);
  }
  
  return {
    primary: supportsH264 ? 'webcodecs' : 'ffmpeg',
    fallback: 'ffmpeg',
    reason: supportsH264 ? '硬件加速可用' : 'WebCodecs 不支持或不支持 H.264',
  };
}
```

### ffmpeg.wasm 加载失败处理

```typescript
async function loadFFmpeg() {
  try {
    await ffmpeg.load();
    return { success: true };
  } catch (error) {
    // 降级到 WebM（原方案）
    return { 
      success: false, 
      fallback: 'webm',
      message: 'MP4 编码库加载失败，将录制为 WebM 格式'
    };
  }
}
```

### 录制过程中错误处理

| 错误场景 | 处理策略 |
|---------|---------|
| WebCodecs 编码器初始化失败 | 自动切换到 FFmpegEncoder |
| ffmpeg worker 崩溃 | 暂停录制，提示用户重新开始 |
| 内存不足（帧队列堆积） | 丢弃最旧帧，保持录制继续 |
| 音频编码失败 | 继续录制视频，提示"音频丢失" |

### 用户提示

录制开始前显示当前使用的编码方式：

```
[Safari 用户]  提示："使用兼容模式编码（性能稍低）"
[Chrome 用户]  提示："使用高性能编码"
[加载失败]    提示："MP4 编码库加载失败，已降级为 WebM 格式"
```

提示信息在 `RecordingDock` 或 `RecordingRangePreview` 中短暂显示，不影响录制流程。

## 测试策略

### 单元测试

为每个新增组件编写对应的测试文件：

| 测试文件 | 测试内容 |
|---------|---------|
| `VideoEncoder.test.ts` | 策略选择逻辑、能力检测 |
| `WebCodecsEncoder.test.ts` | 帧编码、音频编码、finalize 逻辑 |
| `FFmpegEncoder.test.ts` | ffmpeg 加载、帧传递、命令生成 |
| `Mp4Muxer.test.ts` | MP4 文件结构生成、音视频轨道添加 |
| `ffmpegLoader.test.ts` | 加载状态管理、缓存逻辑 |

### 集成测试

在 `RecordingSession.test.ts` 中新增测试：

```typescript
describe('MP4 录制集成', () => {
  it('使用 WebCodecs 编码器完成录制', async () => {
    // mock VideoEncoder API 可用
    const blob = await recordFor3Seconds();
    expect(blob.type).toBe('video/mp4');
  });
  
  it('降级到 ffmpeg 编码器完成录制', async () => {
    // mock VideoEncoder API 不可用
    const blob = await recordFor3Seconds();
    expect(blob.type).toBe('video/mp4');
  });
  
  it('最终降级到 WebM 格式', async () => {
    // mock ffmpeg 加载失败
    const blob = await recordFor3Seconds();
    expect(blob.type).toBe('video/webm');
  });
});
```

### 手动验证

在真实浏览器中验证：

- Chrome：使用 WebCodecs 编码，录制 1 分钟视频，检查画质和文件大小
- Safari：使用 ffmpeg 编码，验证功能正常
- Firefox：使用 ffmpeg 编码，验证功能正常
- 播放器兼容性：QuickTime、VLC、IINA、浏览器原生播放器
- 不同分辨率档位：1080p、720p、480p
- 不同画质档位：高、平衡、低

### 性能基准

测量关键指标：

| 指标 | 目标值 |
|------|--------|
| ffmpeg.wasm 加载时间 | < 5 秒（首次） |
| WebCodecs 编码帧率 | ≥ 30fps 稳定 |
| ffmpeg 编码帧率 | ≥ 15fps（软件编码较慢） |
| 1080p 5Mbps 视频大小 | 约 2.5MB / 分钟 |

## 影响范围

### 需修改的现有文件

- `RecordingSession.ts` - 集成新的 VideoEncoder 模块
- `RecordingCanvas.tsx` - 支持 Canvas 尺寸动态配置
- `ExportDialog.tsx` - 下载按钮文案从 "WebM" 改为 "MP4"
- `SettingsPanel.tsx` - 新增分辨率和画质配置项
- `src/features/settings/recordingSettings.ts` - 新增配置类型定义

### 需新增的文件

- `VideoEncoder.ts`
- `encoders/WebCodecsEncoder.ts`
- `encoders/FFmpegEncoder.ts`
- `encoders/types.ts`
- `ffmpeg/ffmpegLoader.ts`
- `muxers/Mp4Muxer.ts`
- 对应的测试文件

### 需新增的依赖

- `mp4box` - MP4 容器封装库（约 100KB）
- `@ffmpeg/ffmpeg` - ffmpeg.wasm 核心（约 25MB）
- `@ffmpeg/core` - ffmpeg.wasm 核心模块

## 风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| ffmpeg.wasm 加载慢 | 首次录制等待时间长 | 预加载策略 + 加载进度提示 |
| 浏览器不支持 WebCodecs | 部分用户性能体验差 | ffmpeg fallback 保证功能可用 |
| 1080p 内存占用高 | 低端设备可能崩溃 | 提供分辨率档位选择 |
| ffmpeg worker 崩溃 | 录制中断 | 错误捕获 + 用户提示重新录制 |

## 时间估算

- 编码器模块实现：2-3 天
- 设置面板改造：0.5 天
- 集成与测试：1-2 天
- 手动验证与优化：1 天
- 总计：约 4-6 天