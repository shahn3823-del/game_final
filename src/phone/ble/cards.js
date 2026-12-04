// 카드 → 게임 번호 (12/1 확정, 바꾸지 않는다). 대문자, 공백 구분 문자열과 정확히 비교.
export const CARD_MAP = {
  'A1 3C 4E 07': 1,   // 영차영차
  '75 07 43 07': 2,   // 똥버스 전달
  'D9 35 49 07': 3    // 물이퐁퐁
};

// 받은 UID를 화면으로 보낼 카드 정보로 바꾼다. 등록 안 된 카드는 n = 0.
export function lookupCard(uid) {
  return { uid, n: CARD_MAP[uid] ?? 0 };
}
