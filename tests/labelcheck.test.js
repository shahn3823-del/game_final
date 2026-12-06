import { describe, it, expect } from 'vitest';
import { pick, score, truthOf, plotSvg, CHECK } from '../tools/lib/labelcheck.js';

const rec = (n, ok = true) => ({ file: `1207_lab_P1_all_seq_${String(n).padStart(2, '0')}.csv`, ok, meta: { date: '1207', place: 'lab', person: 'P1', cls: 'all', style: 'seq', n }, samples: [{ t_ms: 0, ax: 0, ay: 0, rot_gamma: 0 }, { t_ms: 60000, ax: 1, ay: -1, rot_gamma: 5 }] });

describe('라벨 이중 확인', () => {
  it('정답은 파일 번호에서 온다(순서가 한 칸씩 밀린다)', () => {
    expect(truthOf(rec(1).meta)).toEqual(['pump', 'spin', 'dance', 'move', 'still']);
    expect(truthOf(rec(2).meta)[0]).toBe('spin');
    expect(truthOf({ style: 'mix', cls: 'dance', n: 1 })).toEqual(['dance']);
  });

  it('통과한 파일에서만, 10%와 최소 12개 중 큰 쪽만큼, 같은 씨앗이면 같게 뽑는다', () => {
    const records = [...Array.from({ length: 200 }, (_, i) => rec(i + 1)), rec(999, false)];
    const a = pick(records); const b = pick(records);
    expect(a).toHaveLength(20);
    expect(a.map((x) => x.file)).toEqual(b.map((x) => x.file));
    expect(a.some((x) => x.file.includes('_999'))).toBe(false);
    expect(pick(records.slice(0, 30))).toHaveLength(CHECK.min);
    expect(pick(records.slice(0, 5))).toHaveLength(5);
  });

  it('그림에는 파일 이름이 없다', () => {
    const [item] = pick([rec(3)]);
    const svg = plotSvg(item);
    expect(svg).toContain('A01');
    expect(svg).not.toContain('P1');
    expect(svg).not.toContain('seq');
  });

  it('답안지를 견준다: 빈칸은 세지 않고 ? 는 틀린 것', () => {
    const key = { A01: { file: 'x', truth: ['pump', 'spin', 'dance', 'move', 'still'] }, A02: { file: 'y', truth: ['spin', 'dance', 'move', 'still', 'pump'] } };
    const s = score(key, 'id,slot1,slot2,slot3,slot4,slot5\nA01,pump,spin,spin,move,still\na02,spin,?,,,\n');
    expect(s.n).toBe(7);
    expect(s.agree).toBe(5);
    expect(s.files).toBe(2);
    expect(s.rate).toBeCloseTo(5 / 7);
    expect(s.kappa).toBeLessThan(s.rate);
  });
});
