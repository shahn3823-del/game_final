// 그림 경로는 여기 한 곳에만 둔다. 파일을 바꿔 끼우려면 이 표만 고친다.
// 자리·층·움직임은 docs/ASSETS.md 참고. 기준 화면 1920×1080.
const img = (p) => `${import.meta.env?.BASE_URL ?? '/'}img/${p}`;

export const ASSETS = {
  common: {
    bigbus: img('common/bigbus_side.png'),
    minibus: img('common/minibus_side.png'),
    bolt: img('common/bolt.png'),
    energyOrb: img('common/energy_orb.png'),
    clouds: [img('common/cloud_1.png'), img('common/cloud_2.png'), img('common/cloud_3.png')],
    trees: [img('common/tree_1.png'), img('common/tree_2.png')],
  },
  yeongcha: {
    bgSky: img('yeongcha/bg_sky.png'),
    towerFar: img('yeongcha/tower_far.png'),
    road: img('yeongcha/road.png'),               // 대기 화면에서만 (달릴 때는 CSS 3D 길)
    buildingsLeft: img('yeongcha/buildings_left.png'),   // 대기 화면에서만
    buildingsRight: img('yeongcha/buildings_right.png'), // 대기 화면에서만
    dashboard: img('yeongcha/dashboard.png'),
    bgArrive: img('yeongcha/bg_arrive.png'),
    towerNear: img('yeongcha/tower_near.png'),
    // street_tree.png 는 쓰지 않음 (시야를 가림)
  },
  water: {
    bgFarm: img('water/bg_farm.png'),
    field: img('water/field.png'),
    basketEmpty: img('water/basket_empty.png'),
    basketFull: img('water/basket_full.png'),
    hose: img('water/hose.png'),
    waterJet: img('water/water_jet.png'),
    crops: {
      corn: [img('water/corn_1.png'), img('water/corn_2.png'), img('water/corn_3.png')],
      cabbage: [img('water/cabbage_1.png'), img('water/cabbage_2.png'), img('water/cabbage_3.png')],
      flower: [img('water/flower_1.png'), img('water/flower_2.png'), img('water/flower_3.png')],
    },
    flyCorn: img('water/fly_corn.png'),
    flyCabbage: img('water/fly_cabbage.png'),
  },
  bus: {
    bgStation: img('bus/bg_station.png'),
    roofGaugeEmpty: img('bus/roof_gauge_empty.png'),
    roofGaugeFull: img('bus/roof_gauge_full.png'),
    speedLines: img('bus/speed_lines.png'),
  },
  sangsang: {
    wave: img('sangsang/sangsang_wave.png'),     // B0 대기
    point: img('sangsang/sangsang_point.png'),   // B4 에너지 부족
    cheer: img('sangsang/sangsang_cheer.png'),   // B1 에너지 2개 완성
    watch: img('sangsang/sangsang_watch.png'),   // B2 전달 중
    thanks: img('sangsang/sangsang_thanks.png'), // B3 출발
  },
};

// 화면을 띄우기 전에 전부 미리 불러온다(로딩 중 깜빡임 방지).
export function preloadAll() {
  const urls = [];
  const walk = (v) => (typeof v === 'string' ? urls.push(v) : Object.values(v).forEach(walk));
  walk(ASSETS);
  return Promise.all(urls.map((u) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = u; })));
}
