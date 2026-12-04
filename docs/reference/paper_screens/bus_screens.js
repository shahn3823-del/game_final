/* 미니 똥버스 화면 레퍼런스 — 리니 게임 종이 질감 그대로
   노트북 화면: 844×475 (16:9). 휠체어 폰: 844×390 (가로 거치). */
C.pink = '#F58BB8'; C.pink2 = '#E0629A'; C.lime = '#C6E86A'; C.poo = '#8A5A3C'; C.poo2 = '#B07A52';
const W = 844, H = 475, TOP = 85;

const st = document.createElement('style');
st.textContent = `.wide{width:844px;height:475px}.wide svg{width:844px;height:475px}`;
document.head.appendChild(st);
function S(id, inner, h = H) { const d = document.createElement('section'); d.className = 'screen' + (h === H ? ' wide' : ''); d.id = id;
  d.innerHTML = `<svg viewBox="0 0 844 ${h}">${inner}</svg>`; document.body.appendChild(d); }
// 기존 844×390 장면을 아래로 내리고 위를 하늘로 채움
const lift = (inner, sky = C.sky) => `<rect width="844" height="${H}" fill="${sky}"/><g transform="translate(0 ${TOP})">${inner}</g>`;

/* 똥 마크 */
const poo = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="12" rx="17" ry="7" fill="${C.poo}"/><ellipse cx="0" cy="3" rx="13" ry="6" fill="${C.poo2}"/><ellipse cx="0" cy="-5" rx="8" ry="5" fill="${C.poo}"/><path d="M0 -10 Q5 -16 2 -19" stroke="${C.poo}" stroke-width="4" fill="none" stroke-linecap="round"/>
  <circle cx="-4" cy="3" r="1.8" fill="${C.deep}"/><circle cx="4" cy="3" r="1.8" fill="${C.deep}"/></g>`;

/* 미니 똥버스(휠체어) 옆모습 — 분홍 몸체, 연두 등받이, 똥 마크, 간판 */
function miniBus(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
   <g filter="url(#lift)"><rect x="96" y="-38" width="26" height="70" rx="10" fill="${C.lime}"/>
   <path d="M0 22 Q0 -6 22 -8 L104 -8 Q122 -6 122 18 L122 44 Q122 54 112 54 L10 54 Q0 54 0 44 Z" fill="${C.pink}"/></g>
   <g filter="url(#rough)"><rect x="12" y="2" width="30" height="22" rx="6" fill="${C.sheet}"/><rect x="48" y="2" width="30" height="22" rx="6" fill="${C.sheet}"/>
   <rect x="6" y="30" width="110" height="5" fill="${C.pink2}"/>${poo(98, 12, .7)}
   <circle cx="28" cy="56" r="14" fill="${C.deep}"/><circle cx="28" cy="56" r="5" fill="${C.sheet}"/><circle cx="96" cy="56" r="14" fill="${C.deep}"/><circle cx="96" cy="56" r="5" fill="${C.sheet}"/></g>
   <g filter="url(#lift)"><rect x="8" y="-28" width="82" height="18" rx="6" fill="${C.deep}"/></g><text x="49" y="-14" font-size="11.5" text-anchor="middle" fill="${C.sheet}">바이오에너지 똥버스</text></g>`; }

/* 큰 똥버스 — 칸 2개 */
function bigBus(x, y, cells, s = 1) {
  let c = ''; for (let i = 0; i < 2; i++) c += `<rect x="${236 + i * 34}" y="128" width="28" height="28" rx="6" fill="${i < cells ? C.yellow : C.deep}" stroke="${C.sheet}" stroke-width="3"/>${i < cells ? `<use href="#bolt" x="${242 + i * 34}" y="133" width="15" height="18"/>` : ''}`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><g filter="url(#lift)"><rect x="0" y="0" width="300" height="14" rx="7" fill="${C.pink2}"/>
   <path d="M0 26 Q0 12 16 12 L290 12 Q300 12 300 26 L300 176 Q300 186 290 186 L10 186 Q0 186 0 176 Z" fill="${C.pink}"/></g>
   <g filter="url(#rough)">${[0, 1, 2, 3].map(i => `<rect x="${18 + i * 64}" y="34" width="52" height="62" rx="10" fill="${C.sheet}"/>`).join('')}
   <rect x="0" y="150" width="300" height="10" fill="${C.pink2}"/><rect x="8" y="118" width="14" height="30" rx="5" fill="${C.deep}"/>
   ${poo(70, 132, 1.25)}<rect x="226" y="120" width="76" height="44" rx="10" fill="${C.deep}"/>${c}<rect x="290" y="168" width="10" height="12" rx="3" fill="${C.yellow}"/>
   <circle cx="62" cy="190" r="28" fill="${C.deep}"/><circle cx="62" cy="190" r="10" fill="${C.sheet}"/><circle cx="238" cy="190" r="28" fill="${C.deep}"/><circle cx="238" cy="190" r="10" fill="${C.sheet}"/></g>
   <text x="148" y="144" font-size="26" text-anchor="middle" fill="${C.deep}">똥버스</text></g>`; }

/* 상상이 자리 (공식 그림을 받으면 이 자리에 PNG를 그대로 올림) */
const sangsang = (x, y, txt) => `<g transform="rotate(-3 ${x} ${y})"><rect x="${x - 70}" y="${y - 150}" width="140" height="150" rx="20" fill="none" stroke="${C.deep}" stroke-opacity=".5" stroke-width="3" stroke-dasharray="9 7"/>
  <text x="${x}" y="${y - 70}" font-size="22" text-anchor="middle" fill="${C.deep}" opacity=".7">상상이</text><text x="${x}" y="${y - 44}" font-size="13" text-anchor="middle" fill="${C.deep}" opacity=".55">공식 그림 자리</text></g>
  ${txt ? `<g filter="url(#lift)"><path d="M${x + 60} ${y - 120} L${x + 86} ${y - 112} L${x + 80} ${y - 132} Z" fill="${C.sheet}"/><rect x="${x + 78}" y="${y - 190}" width="${txt.length * 19 + 36}" height="64" rx="22" fill="${C.sheet}"/></g>
  <text x="${x + 96}" y="${y - 148}" font-size="21" fill="${C.deep}">${txt}</text>` : ''}`;

/* 화살표: 앞뒤(위아래) */
const fwdBack = (cx, cy) => `<g transform="rotate(90 ${cx} ${cy})">${arrowsLR(cx, cy, .95, C.sheet)}</g>`;

/* 영차영차 계기판을 분홍(미니 똥버스)으로 */
const pinkDash = s => s.replace(`fill="${C.yellow}"/></g>\n   <g filter="url(#rough)"><circle cx="422" cy="378"`, `fill="${C.pink}"/></g>\n   <g filter="url(#rough)"><circle cx="422" cy="378"`);

/* ===== 영차영차 (노트북) ===== */
S('y1_start', lift(pinkDash(drive(.1))) + fwdBack(422, 345) + say('앞뒤로 영차영차, 남산타워까지 가요', 62) + energy(2, 0, 820, 92));
S('y2_driving', lift(pinkDash(drive(.6))) + energy(2, 0, 820, 20));
S('y3_arrived', `<rect width="844" height="${H}" fill="${C.sky}"/>
  <g filter="url(#rough)"><ellipse cx="130" cy="70" rx="52" ry="14" fill="${C.sheet}"/><ellipse cx="660" cy="110" rx="44" ry="12" fill="${C.sheet}"/>
  <ellipse cx="422" cy="485" rx="560" ry="150" fill="${C.hill}"/><ellipse cx="422" cy="505" rx="380" ry="150" fill="${C.hill2}"/>
  <use href="#tower" x="352" y="40" width="140" height="400"/>${tree(250, 405, 1.5)}${tree(160, 440, 1.2)}${tree(600, 405, 1.5)}${tree(700, 440, 1.2)}</g>
  ${miniBus(360, 380, 1.05)}
  <g filter="url(#lift)"><rect x="36" y="110" width="300" height="168" rx="22" fill="${C.sheet}"/></g>
  <text x="186" y="166" font-size="44" text-anchor="middle" fill="${C.deep}">도착!</text>
  <text x="186" y="206" font-size="19" text-anchor="middle" fill="${C.deep}">석유 2.5리터를 아끼고</text><text x="186" y="232" font-size="19" text-anchor="middle" fill="${C.deep}">소나무 2그루를 심은 셈이에요</text>
  <rect x="104" y="246" width="164" height="22" rx="11" fill="${C.yellow}"/><text x="186" y="263" font-size="16" text-anchor="middle" fill="${C.deep}">에너지 1개 모았어요</text>
  ${plus(712, 52)}${energy(2, 1)}`);

/* ===== 물이퐁퐁 (노트북) — 휠체어를 돌리면 물이 나옴 ===== */
const spinBig = (cx, cy) => `<g transform="translate(${cx} ${cy}) scale(1.5) translate(${-cx} ${-cy})">${spinHint(cx, cy)}</g>`;
S('w1_start', lift(farm(1, false, false, false)) + spinBig(422, 300) + say('빙글빙글 돌아서 밭에 물을 줘요', 455) + energy(2, 1, 820, 20));
S('w2_growing', lift(farm(2, true, false, false)) + energy(2, 1, 820, 20));
S('w3_harvest', lift(farm(3, true, true, true)) + `<g filter="url(#lift)"><rect x="30" y="18" width="250" height="56" rx="28" fill="${C.sheet}"/></g><text x="155" y="55" font-size="25" text-anchor="middle" fill="${C.deep}">수확 완료!</text>` + plus(712, 58) + energy(2, 2));

/* ===== 똥버스 전달 (노트북) ===== */
const bg = (extra = '') => `<rect width="844" height="${H}" fill="${C.sky}"/><g filter="url(#rough)"><ellipse cx="170" cy="56" rx="54" ry="14" fill="${C.sheet}"/><ellipse cx="700" cy="40" rx="40" ry="11" fill="${C.sheet}"/>
  <ellipse cx="200" cy="340" rx="420" ry="90" fill="${C.hill2}"/><ellipse cx="700" cy="350" rx="380" ry="80" fill="${C.hill}"/></g>
  <rect y="350" width="844" height="125" fill="${C.road}"/>${[60, 260, 460, 660].map(x => `<rect x="${x}" y="408" width="110" height="10" fill="${C.sheet}"/>`).join('')}${extra}`;
function battery(x, y, f) { let c = ''; for (let i = 0; i < 2; i++) c += i < f ? `<rect x="${x + 16 + i * 92}" y="${y + 16}" width="80" height="108" rx="10" fill="${C.yellow}"/><use href="#bolt" x="${x + 40 + i * 92}" y="${y + 48}" width="32" height="40" filter="url(#rough)"/>`
  : `<rect x="${x + 16 + i * 92}" y="${y + 16}" width="80" height="108" rx="10" fill="none" stroke="${C.deep}" stroke-opacity=".4" stroke-width="3" stroke-dasharray="8 6"/>`;
  return `<g filter="url(#lift)"><rect x="${x}" y="${y}" width="212" height="140" rx="18" fill="${C.sheet}" stroke="${C.deep}" stroke-width="5"/><rect x="${x + 212}" y="${y + 52}" width="14" height="36" rx="4" fill="${C.deep}"/></g>${c}`; }
const boltFly = (x, y, r, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" filter="url(#lift)"><path d="M14 0 L2 16 L11 16 L8 28 L22 10 L13 10 Z" fill="${C.yellow}" stroke="${C.deep}" stroke-width="2"/></g>`;

S('b1_full', bg(bigBus(500, 166, 0)) + `<rect width="844" height="${H}" fill="#0F2A20" opacity=".5"/>
  <g filter="url(#lift)"><rect x="152" y="70" width="540" height="300" rx="26" fill="${C.sheet}"/></g>
  <text x="422" y="130" font-size="38" text-anchor="middle" fill="${C.deep}">에너지 2개 완성!</text>
  ${battery(214, 160, 2)}<path d="M462 230 L520 230" stroke="${C.deep}" stroke-width="8" stroke-linecap="round"/><path d="M520 212 L546 230 L520 248 Z" fill="${C.deep}"/>
  <g transform="translate(558 196) scale(.42)">${bigBus(0, 0, 0)}</g>
  <text x="422" y="344" font-size="24" text-anchor="middle" fill="${C.deep}">똥버스 충전기에 카드를 대 주세요</text>`);
S('b2_delivering', bg(battery(70, 196, 1) + `<path d="M300 250 Q420 120 520 214" stroke="${C.sheet}" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round" fill="none"/>` + boltFly(380, 150, 12, 1.8) + boltFly(470, 176, 28, 1.3) + bigBus(500, 166, 1))
  + say('똥버스에 에너지를 전달하는 중…', 70));
S('b3_delivered', bg(`<g opacity=".9">${[0, 1, 2].map(i => `<rect x="${388 - i * 36}" y="${250 + i * 22}" width="${70 - i * 10}" height="7" rx="3.5" fill="${C.sheet}"/>`).join('')}</g>` + bigBus(520, 166, 2)) + sangsang(100, 330, '고마워! 똥버스가 다시 달려요'));

/* ===== 휠체어 폰 (가로 거치, 844×390) — 게임 없이 %와 에너지만 ===== */
function phone(id, title, pct, cells, hint) {
  const R = 118, L = 2 * Math.PI * R; let c = '';
  for (let i = 0; i < 2; i++) { const on = i < cells, nm = ['영차영차', '물이퐁퐁'][i];
    c += `<g filter="url(#lift)"><rect x="${560 + i * 130}" y="150" width="112" height="112" rx="20" fill="${on ? C.yellow : C.sheet}" stroke="${C.deep}" stroke-width="${on ? 4 : 3}" ${on ? '' : 'stroke-opacity=".45" stroke-dasharray="9 7"'}/></g>
    ${on ? `<use href="#bolt" x="${597 + i * 130}" y="170" width="38" height="44"/>` : ''}<text x="${616 + i * 130}" y="${on ? 245 : 214}" font-size="${on ? 17 : 19}" text-anchor="middle" fill="${C.deep}" ${on ? '' : 'opacity=".6"'}>${nm}</text>`; }
  S(id, `<rect width="844" height="390" fill="#F3FBF1"/>
   <text x="40" y="60" font-size="30" fill="${C.deep}">${title}</text>
   <g transform="rotate(-90 250 222)"><circle cx="250" cy="222" r="${R}" fill="none" stroke="#DDEFD8" stroke-width="34"/>
   <circle cx="250" cy="222" r="${R}" fill="none" stroke="${C.green}" stroke-width="34" stroke-linecap="round" stroke-dasharray="${L * pct} ${L}" filter="url(#rough)"/></g>
   <text x="250" y="244" font-size="78" text-anchor="middle" fill="${C.deep}">${Math.round(pct * 100)}%</text>
   <text x="690" y="120" font-size="22" text-anchor="middle" fill="${C.deep}">모은 에너지</text>${c}
   ${hint ? `<g filter="url(#lift)"><rect x="520" y="296" width="300" height="56" rx="28" fill="${C.deep}"/></g><text x="670" y="333" font-size="22" text-anchor="middle" fill="${C.sheet}">${hint}</text>` : ''}`, 390);
}
phone('p1_phone_play', '물이퐁퐁 하는 중', .65, 1, '');
phone('p2_phone_full', '에너지를 다 모았어요!', 1, 2, '똥버스로 가요!');

/* ================= v2: 똥버스 새 디자인 + 물줄기 1개 + 에너지 완성 ================= */
C.mag = '#E8509E'; C.mag2 = '#C93A85'; C.glass = '#DCEFF5';
document.querySelectorAll('section.screen').forEach(e => e.remove());

function toilet(x, y, s = 1) { return `<g transform="translate(${x} ${y}) scale(${s})" fill="${C.sheet}">
  <rect x="0" y="0" width="13" height="30" rx="3"/><path d="M11 17 L46 17 Q46 36 30 39 L32 50 L16 50 L18 39 Q11 35 11 17 Z"/></g>`; }

/* 큰 똥버스 옆모습 (오른쪽이 앞). 폭 360, 높이 약 200. cells: null이면 에너지 표시 없음 */
function dongBus(x, y, s = 1, cells = null) {
  const gauge = cells === null ? '' : `<g filter="url(#lift)"><rect x="110" y="-34" width="120" height="40" rx="20" fill="${C.deep}"/></g>
    ${[0, 1].map(i => `<circle cx="${148 + i * 44}" cy="-14" r="13" fill="${i < cells ? C.yellow : 'none'}" stroke="${i < cells ? C.yellow : C.sheet}" stroke-opacity="${i < cells ? 1 : .45}" stroke-width="3" ${i < cells ? '' : 'stroke-dasharray="5 4"'}/>${i < cells ? `<use href="#bolt" x="${141 + i * 44}" y="-22" width="14" height="16"/>` : ''}`).join('')}`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${gauge}
  <g filter="url(#lift)"><path d="M0 18 Q0 0 18 0 L318 0 Q360 0 360 42 L360 164 Q360 176 348 176 L12 176 Q0 176 0 164 Z" fill="${C.mag}"/></g>
  <g filter="url(#rough)">
   <rect x="16" y="20" width="236" height="70" rx="12" fill="${C.glass}"/>
   ${[52, 112, 172, 222].map(h => `<path d="M${h - 7} 20 L${h - 7} 30 Q${h - 7} 40 ${h} 40 Q${h + 7} 40 ${h + 7} 30 L${h + 7} 20" stroke="${C.yellow}" stroke-width="4" fill="none"/>`).join('')}
   <rect x="262" y="20" width="34" height="146" rx="8" fill="${C.lime}"/>
   <path d="M306 20 L320 20 Q346 20 346 46 L346 90 L306 90 Z" fill="${C.glass}"/>
   ${toilet(30, 106)}${toilet(104, 106)}${toilet(178, 106)}
   <rect x="0" y="160" width="360" height="16" rx="6" fill="${C.mag2}"/>
   <circle cx="322" cy="124" r="16" fill="${C.sheet}"/>${poo(322, 124, .62)}
   <rect x="348" y="140" width="12" height="14" rx="4" fill="${C.yellow}"/>
   <circle cx="74" cy="178" r="27" fill="${C.deep}"/><circle cx="74" cy="178" r="10" fill="${C.sheet}"/>
   <circle cx="296" cy="178" r="27" fill="${C.deep}"/><circle cx="296" cy="178" r="10" fill="${C.sheet}"/></g></g>`; }

/* 미니 똥버스(휠체어 덮개) — 짧은 몸체, 연두 등받이 */
function miniDong(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
  <g filter="url(#lift)"><rect x="-6" y="-46" width="30" height="96" rx="12" fill="${C.lime}"/>
  <path d="M0 16 Q0 0 16 0 L150 0 Q180 0 180 30 L180 98 Q180 108 170 108 L10 108 Q0 108 0 98 Z" fill="${C.mag}"/></g>
  <g filter="url(#rough)"><rect x="34" y="16" width="86" height="40" rx="9" fill="${C.glass}"/>
   <path d="M130 16 L146 16 Q166 16 166 36 L166 56 L130 56 Z" fill="${C.glass}"/>
   ${toilet(40, 62, .72)}${toilet(92, 62, .72)}
   <rect x="0" y="96" width="180" height="12" rx="5" fill="${C.mag2}"/>
   <circle cx="152" cy="78" r="12" fill="${C.sheet}"/>${poo(152, 78, .46)}
   <circle cx="40" cy="110" r="18" fill="${C.deep}"/><circle cx="40" cy="110" r="7" fill="${C.sheet}"/>
   <circle cx="146" cy="110" r="18" fill="${C.deep}"/><circle cx="146" cy="110" r="7" fill="${C.sheet}"/></g></g>`; }

/* 0. 디자인 시트 */
S('bus_design', `<rect width="844" height="${H}" fill="#F3FBF1"/>
  <text x="40" y="58" font-size="28" fill="${C.deep}">똥버스 옆모습</text>
  ${dongBus(60, 120, 1.15)}
  <text x="40" y="420" font-size="16" fill="${C.deep}" opacity=".7">진분홍 몸체 · 긴 창 하나 · 노란 손잡이 · 연두 문 · 하얀 변기 3개 · 똥 배지</text>
  <line x1="560" y1="110" x2="560" y2="360" stroke="${C.deep}" stroke-opacity=".15" stroke-width="2"/>
  <text x="700" y="140" font-size="20" text-anchor="middle" fill="${C.deep}">미니 똥버스 (휠체어)</text>
  ${miniDong(612, 210, 1)}`);
S('bus_gauge', `<rect width="844" height="${H}" fill="#F3FBF1"/>
  <text x="40" y="58" font-size="28" fill="${C.deep}">똥버스 + 에너지 표시</text>
  ${dongBus(60, 170, 1, 0)}${dongBus(470, 170, .85, 2)}
  <text x="240" y="420" font-size="17" text-anchor="middle" fill="${C.deep}" opacity=".7">빈 상태</text><text x="623" y="420" font-size="17" text-anchor="middle" fill="${C.deep}" opacity=".7">2개 다 참</text>`);

/* 1. 물이퐁퐁: 분사구 3개 대신 리니 게임처럼 가운데 호스 하나 */
function hose(on) { return `<g filter="url(#lift)"><rect x="413" y="340" width="18" height="60" fill="#9FB4C0"/><rect x="407" y="318" width="30" height="26" rx="6" fill="${C.deep}"/></g>
  ${on ? `<g filter="url(#rough)"><path d="M422 322 L420 150 Q410 92 386 110 Q370 124 374 190" stroke="${C.water}" stroke-width="18" fill="none" stroke-linecap="round"/></g>
  <g fill="${C.sheet}"><circle cx="370" cy="200" r="4"/><circle cx="388" cy="214" r="4"/><circle cx="358" cy="186" r="3"/><circle cx="440" cy="150" r="3"/><circle cx="404" cy="96" r="3"/></g>` : ''}`; }
function farm1(stage, on, full, flying) { // 원래 farm()에서 물줄기·분사구만 빼고 호스 하나
  let o = farm(stage, false, full, flying);
  o = o.replace(/<g filter="url\(#lift\)"><rect x="\d+" y="330" width="18" height="70" fill="#9FB4C0"\/><rect x="\d+" y="312" width="28" height="22" rx="6" fill="#0F4A34"\/><\/g>/g, '');
  return o + hose(on); }
S('w1_start', lift(farm1(1, false, false, false)) + spinBig(422, 290) + say('빙글빙글 돌아서 밭에 물을 줘요', 455) + energy(2, 1, 820, 20));
S('w2_growing', lift(farm1(2, true, false, false)) + energy(2, 1, 820, 20));
S('w3_harvest', lift(farm1(3, true, true, true)) + plus(712, 58) + energy(2, 2));

/* 2. 에너지 2개 완성 — 단순하게 */
const token = (cx, cy, r, on) => on
  ? `<g filter="url(#lift)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.yellow}"/></g><use href="#bolt" x="${cx - r * .38}" y="${cy - r * .45}" width="${r * .76}" height="${r * .9}"/>`
  : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.deep}" stroke-opacity=".35" stroke-width="4" stroke-dasharray="10 8"/>`;
S('b1_full', `<rect width="844" height="${H}" fill="#F3FBF1"/>
  <text x="422" y="112" font-size="46" text-anchor="middle" fill="${C.deep}">에너지 2개 완성!</text>
  ${token(352, 218, 58, true)}${token(492, 218, 58, true)}
  <text x="352" y="306" font-size="18" text-anchor="middle" fill="${C.deep}" opacity=".6">영차영차</text><text x="492" y="306" font-size="18" text-anchor="middle" fill="${C.deep}" opacity=".6">물이퐁퐁</text>
  <g filter="url(#lift)"><rect x="262" y="350" width="320" height="58" rx="29" fill="${C.deep}"/></g>
  <text x="422" y="388" font-size="23" text-anchor="middle" fill="${C.sheet}">똥버스로 가져가 주세요</text>`);
S('b2_delivering', bg(dongBus(450, 150, 1, 1) + `<path d="M150 250 Q300 90 520 120" stroke="${C.sheet}" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round" fill="none"/>` + token(150, 260, 34, true) + boltFly(300, 132, 14, 1.6) + boltFly(420, 104, 30, 1.2)) + say('똥버스에 에너지를 전달하는 중…', 62));
S('b3_delivered', bg(`<g>${[0, 1, 2].map(i => `<rect x="${380 - i * 40}" y="${240 + i * 24}" width="${70 - i * 10}" height="7" rx="3.5" fill="${C.sheet}"/>`).join('')}</g>` + dongBus(470, 150, 1, 2)) + sangsang(100, 330, '고마워! 똥버스가 다시 달려요'));

/* ================= v3: 아주 단순한 똥버스 + 물이퐁퐁 비율 ================= */
document.querySelectorAll('section.screen').forEach(e => e.remove());
// 단순 똥버스: 분홍 몸체, 창 4개, 바퀴 2개, 글자 하나
function dongBus(x, y, s = 1, cells = null) {
  const gauge = cells === null ? '' : `<g filter="url(#lift)"><rect x="120" y="-34" width="120" height="40" rx="20" fill="${C.deep}"/></g>
    ${[0, 1].map(i => `<circle cx="${158 + i * 44}" cy="-14" r="13" fill="${i < cells ? C.yellow : 'none'}" stroke="${i < cells ? C.yellow : C.sheet}" stroke-opacity="${i < cells ? 1 : .45}" stroke-width="3" ${i < cells ? '' : 'stroke-dasharray="5 4"'}/>${i < cells ? `<use href="#bolt" x="${151 + i * 44}" y="-22" width="14" height="16"/>` : ''}`).join('')}`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${gauge}
  <g filter="url(#lift)"><rect x="0" y="0" width="360" height="170" rx="26" fill="${C.mag}"/></g>
  <g filter="url(#rough)">${[0, 1, 2, 3].map(i => `<rect x="${24 + i * 82}" y="24" width="66" height="62" rx="12" fill="${C.sheet}"/>`).join('')}
   <circle cx="78" cy="172" r="27" fill="${C.deep}"/><circle cx="78" cy="172" r="10" fill="${C.sheet}"/>
   <circle cx="282" cy="172" r="27" fill="${C.deep}"/><circle cx="282" cy="172" r="10" fill="${C.sheet}"/></g>
  <text x="180" y="134" font-size="30" text-anchor="middle" fill="${C.sheet}">똥버스</text></g>`; }

S('bus_design', `<rect width="844" height="${H}" fill="#F3FBF1"/>${dongBus(242, 130, 1)}`);
S('bus_gauge', `<rect width="844" height="${H}" fill="#F3FBF1"/>${dongBus(40, 170, 1, 0)}${dongBus(450, 170, 1, 2)}`);

// 물이퐁퐁: 원래 844×390 장면을 16:9에 꽉 차게 확대(양옆을 조금 자름)
const K = H / 390, OX = -(844 * K - 844) / 2;
const fit = inner => `<g transform="translate(${OX} 0) scale(${K})">${inner}</g>`;
S('w1_start', fit(farm1(1, false, false, false)) + spinBig(422, 236) + say('빙글빙글 돌아서 밭에 물을 줘요', 452) + energy(2, 1, 820, 20));
S('w2_growing', fit(farm1(2, true, false, false)) + energy(2, 1, 820, 20));
S('w3_harvest', fit(farm1(3, true, true, true)) + plus(712, 58) + energy(2, 2));
S('b1_full', document.title && `<rect width="844" height="${H}" fill="#F3FBF1"/>
  <text x="422" y="112" font-size="46" text-anchor="middle" fill="${C.deep}">에너지 2개 완성!</text>
  ${token(352, 218, 58, true)}${token(492, 218, 58, true)}
  <text x="352" y="306" font-size="18" text-anchor="middle" fill="${C.deep}" opacity=".6">영차영차</text><text x="492" y="306" font-size="18" text-anchor="middle" fill="${C.deep}" opacity=".6">물이퐁퐁</text>
  <g filter="url(#lift)"><rect x="262" y="350" width="320" height="58" rx="29" fill="${C.deep}"/></g>
  <text x="422" y="388" font-size="23" text-anchor="middle" fill="${C.sheet}">똥버스로 가져가 주세요</text>`);
S('b2_delivering', bg(dongBus(450, 156, 1, 1) + `<path d="M150 250 Q300 90 530 120" stroke="${C.sheet}" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round" fill="none"/>` + token(150, 260, 34, true) + boltFly(300, 132, 14, 1.6) + boltFly(420, 104, 30, 1.2)) + say('똥버스에 에너지를 전달하는 중…', 62));
S('b3_delivered', bg(`${[0, 1, 2].map(i => `<rect x="${380 - i * 40}" y="${240 + i * 24}" width="${70 - i * 10}" height="7" rx="3.5" fill="${C.sheet}"/>`).join('')}` + dongBus(470, 156, 1, 2)) + sangsang(100, 330, '고마워! 똥버스가 다시 달려요'));
