import { describe, expect, it } from 'vitest';
import { removeUniformBackground, type RgbaImage } from './cutBackground';

function canvas(w: number, h: number, fill: [number, number, number]): RgbaImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = fill[0];
    data[i + 1] = fill[1];
    data[i + 2] = fill[2];
    data[i + 3] = 255;
  }
  return { width: w, height: h, data };
}

function rect(img: RgbaImage, x0: number, y0: number, w: number, h: number, color: [number, number, number]) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const i = (y * img.width + x) * 4;
      img.data[i] = color[0];
      img.data[i + 1] = color[1];
      img.data[i + 2] = color[2];
      img.data[i + 3] = 255;
    }
  }
}

function alphaAt(img: RgbaImage, x: number, y: number): number {
  return img.data[(y * img.width + x) * 4 + 3];
}

describe('removeUniformBackground', () => {
  it('вырезает однотонный белый фон и обрезает поля', () => {
    const img = canvas(40, 40, [255, 255, 255]);
    rect(img, 12, 14, 16, 10, [20, 40, 90]);
    const res = removeUniformBackground(img);
    expect(res?.reason).toBe('solid');
    expect(res?.image.width).toBe(16);
    expect(res?.image.height).toBe(10);
    expect(alphaAt(res!.image, 0, 0)).toBe(255);
    expect(alphaAt(res!.image, 8, 5)).toBe(255);
  });

  it('вырезает цветной однотонный фон', () => {
    const img = canvas(40, 40, [60, 140, 90]);
    rect(img, 10, 10, 12, 12, [230, 190, 40]);
    const res = removeUniformBackground(img);
    expect(res?.reason).toBe('solid');
    expect(res?.image.width).toBe(12);
    expect(res?.image.height).toBe(12);
  });

  it('вырезает «шахматку» и оставляет предмет', () => {
    const w = 50;
    const h = 50;
    const img = canvas(w, h, [248, 248, 248]);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((Math.floor(x / 7) + Math.floor(y / 7)) % 2 === 1) {
          const i = (y * w + x) * 4;
          img.data[i] = 186;
          img.data[i + 1] = 186;
          img.data[i + 2] = 186;
        }
      }
    }
    rect(img, 17, 19, 14, 10, [25, 35, 70]);
    const res = removeUniformBackground(img);
    expect(res?.reason).toBe('checker');
    expect(res?.image.width).toBe(14);
    expect(res?.image.height).toBe(10);
    expect(alphaAt(res!.image, 7, 5)).toBe(255);
  });

  it('убирает замкнутые просветы фона внутри предмета', () => {
    const img = canvas(40, 40, [255, 255, 255]);
    rect(img, 10, 10, 20, 20, [30, 50, 80]);
    rect(img, 16, 16, 8, 8, [255, 255, 255]);
    const res = removeUniformBackground(img);
    expect(res).not.toBeNull();
    // Вырезаем кольцо: центр (просвет) должен стать прозрачным.
    const ring = res!.image;
    const cx = Math.floor(ring.width / 2);
    const cy = Math.floor(ring.height / 2);
    expect(alphaAt(ring, cx, cy)).toBe(0);
    expect(alphaAt(ring, 0, cy)).toBe(255);
  });

  it('не трогает картинку со сложным фоном (градиент)', () => {
    const img = canvas(60, 60, [0, 0, 0]);
    for (let y = 0; y < 60; y++) {
      for (let x = 0; x < 60; x++) {
        const i = (y * 60 + x) * 4;
        img.data[i] = 50 + Math.round(y * 2);
        img.data[i + 1] = 80 + Math.round(x * 2);
        img.data[i + 2] = 120;
      }
    }
    expect(removeUniformBackground(img)).toBeNull();
  });

  it('не вырезает пёстрый двухцветный фон из ненейтральных цветов', () => {
    const img = canvas(40, 40, [220, 30, 30]);
    rect(img, 0, 0, 40, 20, [30, 200, 40]);
    expect(removeUniformBackground(img)).toBeNull();
  });
});
