// 전파관 구역 C 「소리를 싣다」(구역 C 작업자 몫): ★ 광석 라디오 맞추기 · 소리를 싣는 두 방법 · 진공관과 방송의 시작 ·
// 우리나라 첫 라디오 방송 · 방송국마다 다른 번호.
// ───────── 약속(주인이 정함 — 바꾸려면 주인과 먼저 맞춘다) ─────────
// 내보낼 함수: export function buildC(c: Ctx): Zone
//   - c 는 주인이 index.ts 에서 makeCtx(kit, 'radio:c') 로 만들어 넘긴다. 움직이지 않는 것은 c.statics 에 넣으면
//     주인이 다 지은 뒤 합친다(mergeStatic + collapseStatics). 움직이는 것은 c.kit.root 또는 자기 묶음에.
//   - 돌려주는 Zone.stations = 이 구역이 단 본 전시대 수(다 지으면 5). 짓다가 멈춘 전시대는 빼고 센다.
//   - 전시대마다 try/catch 로 감싸 하나가 멈춰도 관이 뜨게 한다(본보기: ../a/index.ts 의 safe).
// 전시대 5개(id·자리는 ../zone.ts 의 SLOTS — 자리 반지름 r 안에, 가운데 통로 |z| < AISLE(2.2) 밖에):
//   radio-crystal    SLOTS['radio-crystal']    [6.8, −7.6]  r 2.8  남쪽(+z)을 봄   글 TEXT.crystal   ★ 주인공 체험(전용 장면: 1920년대 거실)
//   radio-modulation SLOTS['radio-modulation'] [6.6, 7.0]   r 1.9  북쪽(−z)을 봄   글 TEXT.modulation
//   radio-tube       SLOTS['radio-tube']       [11.6, −7.0] r 1.8  남쪽(+z)을 봄   글 TEXT.tube
//   radio-kr-radio   SLOTS['radio-kr-radio']   [11.0, 7.0]  r 1.9  북쪽(−z)을 봄   글 TEXT.krRadio
//   radio-bands      SLOTS['radio-bands']      [15.6, −7.0] r 1.8  남쪽(+z)을 봄   글 TEXT.bands
// 글 묶음: ../data.ts 의 TEXT.crystal·modulation·tube·krRadio·bands 는 이 작업자 몫(묶음 안에서는 고쳐도 됨 — 글 초안
//   docs/tech-text/comm/radio.md 와 판정 _rulings.md 안에서, 새 사실 금지). 공용 낱말은 TEXT.ui(읽기만), TEXT.hall 등 다른 묶음은 고치지 않는다.
//   연습 방송은 화면에 「연습 방송 가·나·다」(영문자 대신) + 꼬리표 「연습용이에요」. 계산 값은 값 표가 「계산」으로 채택한 것(약 435 m)만.
// 도우미: ../common 의 Exp·Part·testHook·hangPhoto·panelPhotos·addStation·statusLine·holdButton·levelChoice·subHead·addNote·Demo·pickOn·
//   Board·creamBack·inkCss·TagBag·tagSheet·woodPlinth·roundPlinth·light·frontView·rod·ease·smooth·rng·beep·buzz·WaveRings·waveTex,
//   재질 c.M(wood·woodLight·ebonite·brass·copper·coil·glass·glowC·current·sound·wave …), 색 C_COLOR·C_LAMP·CURRENT·SOUND·WAVE·OK_COLOR·BAD_COLOR.
//   공용 부품 src/tech/shared(sixCard·note·explode·photo). 사진은 photosFor(COMM_PHOTOS, '<전시대 id>') 로 걸어 두기만(표에 없으면 나오지 않음).
//   검증 훅은 testHook('<전시대 id>', { 단계: 함수 }) → window.__radio.
// 분위기: 1920년대 거실의 라디오 — 호두나무 상자·베이클라이트 손잡이·진공관 주황빛(C_LAMP). 소리는 학생이 누를 때만(저절로 울리지 않게),
//   소리 없이도 막대·물결로 알 수 있게.
// 그리기 호출: 이 구역 전체 70 안쪽(위 시점, 합친 뒤).
// 주인 몫(여기서 하지 않음): 방 벽·바닥·천장 등·「소리를 싣다」 주제 띠·구역 입구 패널·벽 패널(「한 주파수만 골라 들어요」 남쪽 벽 x 15.8)·
//   거실 소품(남쪽 벽 x 13.6~15 라디오 장·안락의자 — 그 앞 z > 11 은 비워 둘 것).
// ──────────────────────────────────────────────────────────────
import { type Ctx, type Part, TagBag } from '../common';
import type { Zone } from '../zone';
import { decorC } from '../decor';
import { buildCrystal } from './crystal';
import { buildModulation } from './modulation';
import { buildTube } from './tube';
import { buildKrRadio } from './krradio';
import { buildBands } from './bands';

export function buildC(c: Ctx): Zone {
  const tags = new TagBag(0.075, 'radio:ctags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[전파관] 소리 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildCrystal, 'crystal');
  safe(buildModulation, 'modulation');
  safe(buildTube, 'tube');
  safe(buildKrRadio, 'krRadio');
  safe(buildBands, 'bands');
  try {
    decorC(c); // 벽가 시대 소품(검증 담당이 더함 — ../decor.ts)
  } catch (e) {
    console.error('[전파관] 벽가 소품을 짓지 못했어요', e);
  }
  tags.flush(c.kit.root);
  return {
    stations: parts.reduce((n, p) => n + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
    }
  };
}
