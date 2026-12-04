// 노트북 화면 = 그리기만. 진행을 스스로 계산하지 않는다.
// M0: 무대와 그림 미리 불러오기만. 장면은 M3에서.
import '../styles/base.css';
import { preloadAll } from './assets.js';
import { fitStage } from './stage.js';

const STATIONS = { yeongcha: '영차영차 착한연료', water: '발로콩콩 물이퐁퐁', bus: '달려라 똥버스', all: '전체' };

const params = new URLSearchParams(location.search);
const station = params.get('station') in STATIONS ? params.get('station') : 'all';
const sim = params.get('sim') === '1';

const stage = document.getElementById('stage');
fitStage(stage);
stage.innerHTML = `<div class="center"><div class="title">${STATIONS[station]}</div><div class="sub" id="status">그림을 불러오는 중…</div></div>`;

preloadAll().then((list) => {
  document.getElementById('status').textContent = `그림 ${list.length}장 준비됨${sim ? ' · 키보드 모드' : ''}`;
});
