import { describe, it, expect } from 'vitest';
import { parseSetup, setupHash, cleanUp, cleanNames, labelOf, UPLOAD_PREFIX, DEFAULTS, mergeSetup } from '../src/record/setup.js';

describe('녹화 화면의 조 설정', () => {
  const up = `${UPLOAD_PREFIX}abc/exec`;
  it('설정 링크를 만들고 다시 읽는다', () => {
    const hash = setupHash({ up, names: ['가나', '다라'] });
    expect(parseSetup(hash)).toEqual({ up, names: ['가나', '다라'] });
    expect(setupHash({ up: '', names: [] })).toBe('');
    expect(parseSetup('')).toEqual({});
  });
  it('업로드는 Apps Script 주소로만', () => {
    expect(cleanUp('https://example.com/steal')).toBe('');
    expect(cleanUp(` ${up} `)).toBe(up);
    expect(parseSetup('#up=https%3A%2F%2Fevil.example%2Fx').up).toBe('');
  });
  it('이름은 6명까지, 꺾쇠 같은 글자는 뺀다', () => {
    expect(cleanNames(' 가, <b>나</b>, ,다 ')).toEqual(['가', 'b나/b', '다']);
    expect(cleanNames('1,2,3,4,5,6,7').length).toBe(6);
  });
  it('기본값 위에 저장된 값, 그 위에 링크. 빈 값은 덮어쓰지 않는다', () => {
    expect(mergeSetup(DEFAULTS, {}, {})).toEqual({ up: DEFAULTS.up, names: DEFAULTS.names });
    expect(mergeSetup(DEFAULTS, { up: '', names: [] }, { names: ['가'] })).toEqual({ up: DEFAULTS.up, names: ['가', ...DEFAULTS.names.slice(1)] });
    // 예전 5명짜리 저장값·링크가 6번째 사람을 지우지 않는다
    expect(mergeSetup(DEFAULTS, { names: DEFAULTS.names.slice(0, 5) }).names).toEqual(DEFAULTS.names);
    expect(cleanUp(DEFAULTS.up)).toBe(DEFAULTS.up);
    expect(DEFAULTS.names.length).toBe(6);
  });
  it('이름이 있으면 이름과 P번호를 같이, 없으면 P번호만', () => {
    expect(labelOf('P2', ['가나', '다라'])).toBe('다라 (P2)');
    expect(labelOf('P3', ['가나', '다라'])).toBe('P3');
    expect(labelOf('P1', [])).toBe('P1');
  });
});
