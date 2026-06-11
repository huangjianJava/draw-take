// src/features/recording/ffmpeg/ffmpegLoader.ts
import { FFmpeg } from '@ffmpeg/ffmpeg';

type LoadResult = {
  success: boolean;
  fallback?: 'webm';
  message?: string;
};

type FFmpegLoaderInstance = {
  load: () => Promise<LoadResult>;
  isLoading: () => boolean;
  isLoaded: () => boolean;
  getFFmpeg: () => FFmpeg | null;
};

let loaderInstance: FFmpegLoaderInstance | null = null;
let ffmpeg: FFmpeg | null = null;
let loading = false;
let loaded = false;

/**
 * 获取 ffmpeg 加载器实例（单例）
 */
export function getFFmpegLoader(): FFmpegLoaderInstance {
  if (!loaderInstance) {
    ffmpeg = new FFmpeg();
    loaderInstance = createLoaderInstance();
  }
  return loaderInstance;
}

/**
 * 重置加载器状态（用于测试）
 */
export function resetFFmpegLoader(): void {
  loaderInstance = null;
  ffmpeg = null;
  loading = false;
  loaded = false;
}

function createLoaderInstance(): FFmpegLoaderInstance {
  return {
    async load(): Promise<LoadResult> {
      if (loaded) {
        return { success: true };
      }

      if (loading) {
        // 等待当前加载完成
        return new Promise((resolve) => {
          const checkLoaded = () => {
            if (loaded) {
              resolve({ success: true });
            } else {
              setTimeout(checkLoaded, 100);
            }
          };
          checkLoaded();
        });
      }

      loading = true;

      try {
        await ffmpeg!.load();
        loaded = true;
        loading = false;
        return { success: true };
      } catch (error) {
        loading = false;
        return {
          success: false,
          fallback: 'webm',
          message: 'MP4 编码库加载失败，将录制为 WebM 格式',
        };
      }
    },

    isLoading(): boolean {
      return loading;
    },

    isLoaded(): boolean {
      return loaded;
    },

    getFFmpeg(): FFmpeg | null {
      return loaded ? ffmpeg : null;
    },
  };
}