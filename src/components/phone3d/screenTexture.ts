import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import { SCREEN_PX } from './phoneModel';
import { STATUS_TIME } from './statusBarPaths';

/**
 * The phone's whole display as one texture: a real GRIDGO app capture
 * (src/components/appScreens.ts) under the status bar a phone would draw over
 * it. The captures are the app area only, 390 x 790 pt at 2x; the 54 pt above
 * is drawn here, in vectors, so it is sharp and needs no font or extra file.
 */

/** Status bar height in texture pixels: 54 pt at 2x. */
const BAR = SCREEN_PX.height - 1580;

function drawStatusBar(context: CanvasRenderingContext2D, ink: string) {
  const middle = 62;

  // Clock, left.
  const digits = 25;
  const scale = digits / STATUS_TIME.capHeight;
  context.save();
  context.translate(92, middle - digits / 2);
  context.scale(scale, scale);
  context.fillStyle = ink;
  context.fill(new Path2D(STATUS_TIME.path));
  context.restore();

  context.fillStyle = ink;
  context.strokeStyle = ink;

  // Signal: four bars, rising.
  const right = SCREEN_PX.width - 78;
  let x = right - 150;
  for (let bar = 0; bar < 4; bar++) {
    const height = 9 + bar * 5;
    context.beginPath();
    context.roundRect(x + bar * 10, middle + 12 - height, 6.5, height, 2);
    context.fill();
  }

  // Wi-Fi: a dot and two arcs.
  x = right - 86;
  context.lineCap = 'round';
  context.lineWidth = 4.6;
  context.beginPath();
  context.arc(x, middle + 9, 2.6, 0, Math.PI * 2);
  context.fill();
  for (const radius of [10.5, 19]) {
    context.beginPath();
    context.arc(x, middle + 10, radius, Math.PI * 1.26, Math.PI * 1.74);
    context.stroke();
  }

  // Battery: outline, charge, cap.
  x = right - 50;
  context.lineWidth = 2.2;
  context.globalAlpha = 0.45;
  context.beginPath();
  context.roundRect(x, middle - 11.5, 46, 23, 7);
  context.stroke();
  context.beginPath();
  context.roundRect(x + 48.5, middle - 4, 3.2, 8, 1.6);
  context.fill();
  context.globalAlpha = 1;
  context.beginPath();
  context.roundRect(x + 4, middle - 7.5, 38, 15, 3.6);
  context.fill();

  // The camera, in the display: a pill, with the lens just visible inside it.
  const pill = { width: 204, height: 60 };
  context.fillStyle = '#000';
  context.beginPath();
  context.roundRect(SCREEN_PX.width / 2 - pill.width / 2, middle - pill.height / 2, pill.width, pill.height, pill.height / 2);
  context.fill();
  const lens = context.createRadialGradient(SCREEN_PX.width / 2 + 62, middle - 3, 1, SCREEN_PX.width / 2 + 62, middle, 13);
  lens.addColorStop(0, '#2a3350');
  lens.addColorStop(0.55, '#0b0e1a');
  lens.addColorStop(1, '#000');
  context.fillStyle = lens;
  context.beginPath();
  context.arc(SCREEN_PX.width / 2 + 62, middle, 13, 0, Math.PI * 2);
  context.fill();
}

/** Draws the display for one decoded capture. */
export function drawScreen(capture: CanvasImageSource, dark: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN_PX.width;
  canvas.height = SCREEN_PX.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  // The app's own header colour runs up under the status bar: stretch the capture's top row over it.
  context.drawImage(capture, 0, 0, SCREEN_PX.width, 1, 0, 0, SCREEN_PX.width, BAR + 1);
  context.drawImage(capture, 0, BAR);
  drawStatusBar(context, dark ? '#ffffff' : '#111111');
  return canvas;
}

export function screenTexture(canvas: HTMLCanvasElement, anisotropy: number): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}

/** Fetches and decodes a capture. Rejects if it cannot be loaded. */
export function loadCapture(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  if (typeof image.decode === 'function') return image.decode().then(() => image);
  return new Promise((resolve, reject) => {
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`${src} failed to load`));
  });
}
