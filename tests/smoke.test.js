import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ASSETS } from '../src/screen/assets.js';
import { stageScale } from '../src/screen/stage.js';

const urls = [];
const walk = (v) => (typeof v === 'string' ? urls.push(v) : Object.values(v).forEach(walk));
walk(ASSETS);

describe('M0 뼈대', () => {
  it('assets.js 의 모든 그림 파일이 public/img 에 있다', () => {
    expect(urls.length).toBeGreaterThan(0);
    const missing = urls.filter((u) => !existsSync(resolve('public', u.slice(u.indexOf('img/')))));
    expect(missing).toEqual([]);
  });

  it('무대는 비율을 유지하며 창에 맞춘다', () => {
    expect(stageScale(1920, 1080)).toBe(1);
    expect(stageScale(960, 1080)).toBe(0.5);
    expect(stageScale(3840, 1080)).toBe(1);
  });
});
