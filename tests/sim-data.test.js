import { describe, it, expect } from 'vitest';
import { SIM, simFile, simDataset, profile } from '../tools/lib/sim-data.js';
import { platformFromSamples } from '../src/core/device.js';
import { parseName, usable } from '../tools/lib/dataset.js';

describe('연습용 가짜 녹화(sim-data)', () => {
  it('같은 사람·번호면 항상 같은 파일이 나온다', () => {
    expect(simFile('P2', 3)).toEqual(simFile('P2', 3));
    expect(simFile('P2', 3)).not.toEqual(simFile('P2', 4));
  });

  it('60초 길이이고 60Hz에 가깝다', () => {
    const s = simFile('P1', 1);
    expect(s[0].t_ms).toBe(0);
    expect(s.at(-1).t_ms).toBeGreaterThanOrEqual(60000);
    expect(s.length).toBeGreaterThan(3500);
    expect(s.length).toBeLessThan(3700);
  });

  it('아이폰처럼 만든 사람은 가속도 부호가 반대다', () => {
    expect(profile('P5').ios).toBe(true);
    expect(platformFromSamples(simFile('P5', 1))).toBe('ios');
    expect(platformFromSamples(simFile('P1', 1))).toBe('android');
  });

  it('파일 이름에 SIM 이 들어가고 학습 도구가 받는 형식이다', () => {
    const files = simDataset({ month: 12, day: 7 }, { ...SIM, people: ['P1'], filesPerPerson: 2 });
    expect(files).toHaveLength(2);
    for (const f of files) {
      expect(f.name).toContain('_SIM_');
      expect(usable(parseName(f.name))).toBe(true);
      expect(f.csv.split('\n')[0]).toBe('t_ms,ax_g,ay_g,az_g,ax,ay,az,rot_alpha,rot_beta,rot_gamma,interval_ms');
    }
  });
});
