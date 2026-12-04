// 폰 = 계기판. 게임 화면·캐릭터를 넣지 않는다(진행 %, 에너지 2칸, 진동뿐).
// M0: 열리는지 확인하는 빈 계기판. 센서·카드·전송은 M1에서 붙인다.
import '../styles/base.css';

const app = document.getElementById('app');
app.innerHTML = `
  <div class="percent">0%</div>
  <div class="slots"><div class="slot"></div><div class="slot"></div></div>
  <p class="note">미니 똥버스 준비 중</p>
`;
