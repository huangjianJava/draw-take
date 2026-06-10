const DEFAULT_TITLE = 'DrawTake 白板录制';
const DEFAULT_SUMMARY = '用一段白板录制讲清楚核心思路。';

type PublishTextInput = {
  title: string;
  summary: string;
};

export function createPublishText({ title, summary }: PublishTextInput) {
  return `${title.trim()}\n\n${summary.trim()}`;
}

export function getDefaultPublishTitle() {
  return DEFAULT_TITLE;
}

export function getDefaultPublishSummary() {
  return DEFAULT_SUMMARY;
}

export function createCoverPng(title = DEFAULT_TITLE) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;

  const context = canvas.getContext('2d');

  if (!context) {
    return '';
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  document
    .querySelectorAll<HTMLCanvasElement>(
      '.excalidraw__canvas.static, .excalidraw__canvas.interactive',
    )
    .forEach((sourceCanvas) => {
      context.drawImage(sourceCanvas, 0, 0, canvas.width, canvas.height);
    });

  context.fillStyle = 'rgba(17, 17, 17, 0.92)';
  context.fillRect(72, 520, 760, 112);
  context.fillStyle = '#ffffff';
  context.font =
    '600 40px "SF Pro Display", "Helvetica Neue", system-ui, sans-serif';
  context.fillText(title.trim() || DEFAULT_TITLE, 104, 582, 680);
  context.font =
    '500 20px "SF Pro Display", "Helvetica Neue", system-ui, sans-serif';
  context.fillText('DrawTake', 104, 614);

  return canvas.toDataURL('image/png');
}
