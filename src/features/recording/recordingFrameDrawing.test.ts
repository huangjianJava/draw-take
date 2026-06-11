import { describe, expect, it } from 'vitest';
import {
  getContainDrawRect,
  getCoverCropRect,
  mapViewportFrameToCanvasCrop,
} from './recordingFrameDrawing';

describe('recordingFrameDrawing', () => {
  it('contains a 4:3 source inside a 16:9 target without stretching', () => {
    expect(
      getContainDrawRect({
        sourceWidth: 1024,
        sourceHeight: 768,
        targetWidth: 1280,
        targetHeight: 720,
      }),
    ).toEqual({
      dx: 160,
      dy: 0,
      dWidth: 960,
      dHeight: 720,
    });
  });

  it('contains a portrait source inside a landscape target without stretching', () => {
    expect(
      getContainDrawRect({
        sourceWidth: 720,
        sourceHeight: 1280,
        targetWidth: 1280,
        targetHeight: 720,
      }),
    ).toEqual({
      dx: 438,
      dy: 0,
      dWidth: 405,
      dHeight: 720,
    });
  });

  it('crops a source with cover semantics for a 16:9 target', () => {
    expect(
      getCoverCropRect({
        sourceWidth: 1024,
        sourceHeight: 768,
        targetWidth: 1280,
        targetHeight: 720,
      }),
    ).toEqual({
      sx: 0,
      sy: 96,
      sWidth: 1024,
      sHeight: 576,
    });
  });

  it('maps the visible recording frame from viewport coordinates into source canvas coordinates', () => {
    expect(
      mapViewportFrameToCanvasCrop({
        sourceCanvasWidth: 2000,
        sourceCanvasHeight: 1000,
        sourceViewportRect: {
          left: 100,
          top: 50,
          width: 1000,
          height: 500,
        },
        frameRect: {
          left: 350,
          top: 175,
          width: 500,
          height: 250,
        },
      }),
    ).toEqual({
      sx: 500,
      sy: 250,
      sWidth: 1000,
      sHeight: 500,
    });
  });
});
