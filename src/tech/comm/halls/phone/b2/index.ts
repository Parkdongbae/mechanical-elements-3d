// 전화관 구역 B 나머지(구역 B 작업자 몫 — 교환대 phone-switchboard 는 주인 몫이라 여기 없다).
// ───────── 약속(주인이 정함 — 바꾸려면 주인과 먼저 맞춘다) ─────────
// 내보낼 함수: export function buildB2(c: Ctx): Zone
//   - c 는 주인이 index.ts 에서 makeCtx(kit, 'phone:b2') 로 만들어 넘긴다. 움직이지 않는 것은 c.statics 에 넣으면
//     주인이 다 지은 뒤 합친다(mergeStatic + collapseStatics). 움직이는 것은 c.kit.root 또는 자기 묶음에.
//   - 돌려주는 Zone.stations = 이 구역이 단 본 전시대 수(다 지으면 4). 짓다가 멈춘 전시대는 빼고 센다.
//   - 전시대마다 try/catch 로 감싸 하나가 멈춰도 관이 뜨게 한다(본보기: src/lee/halls/chip/early/index.ts).
// 전시대 4개(id·자리는 zone.ts 의 SLOTS — 자리 반지름 r 안에, 가운데 통로 |z| < AISLE 밖에):
//   phone-korea    SLOTS['phone-korea']    [−1.6, 6.4]  r 1.9  북쪽(−z)을 봄   글 TEXT.korea
//   phone-strowger SLOTS['phone-strowger'] [4.8, −6.2]  r 1.7  남쪽(+z)을 봄   글 TEXT.strowger
//   phone-dial     SLOTS['phone-dial']     [6.6, 6.2]   r 1.6  북쪽(−z)을 봄   글 TEXT.dial
//   phone-amp      SLOTS['phone-amp']      [10.6, −6.2] r 2.2  남쪽(+z)을 봄   글 TEXT.amp
// 글 묶음: data.ts 의 TEXT.korea·TEXT.strowger·TEXT.dial·TEXT.amp 는 이 작업자 몫(묶음 안에서는 고쳐도 됨 — 글 초안
//   docs/tech-text/comm/phone.md 와 판정 _rulings.md 안에서, 새 사실 금지). 공용 낱말은 TEXT.ui(읽기만). 다른 묶음은 고치지 않는다.
//   판정: phone-korea 요금은 「5분에 50전」만(10분 요금 숫자는 쓰지 않음), phone-dial 의 「0은 약 1초」는 쓰지 않음.
// 도우미: ../common 의 Exp·hangPhoto·panelPhotos·addStation·statusLine·holdButton·levelChoice·Demo·pickOn·Board·TagBag·woodPlinth·light·frontView,
//   재질 c.M(wood·ebonite·brass·copper·iron·coil·cord·paper …), 색 B_COLOR·CURRENT·SOUND. 공용 부품 src/tech/shared(sixCard·note·explode·photo).
//   사진은 photosFor(COMM_PHOTOS, '<전시대 id>') 로 걸어 두기만(표에 없으면 나오지 않음).
// 분위기: 1900년 무렵 교환국 — 짙은 나무·황동·검은 에보나이트, 따뜻한 전구빛(B_LAMP). 장난감처럼 보이지 않게.
// 그리기 호출: 이 구역 전체 70 안쪽(위 시점, 합친 뒤). 이름표는 TagBag 한 판으로, 같은 재질은 c.P.get 같은 이름으로.
// 주인 몫(여기서 하지 않음): 방 벽·바닥·조명·연도 띠(1878 띠 아래 우리나라 안내 글 포함)·구역 입구 패널·벽 패널.
// ──────────────────────────────────────────────────────────────
import { type Ctx, TagBag, B_COLOR } from '../common';
import type { Zone } from '../zone';
import type { Part } from './util';
import { buildKorea } from './korea';
import { buildStrowger } from './strowger';
import { buildDial } from './dial';
import { buildAmp } from './amp';

export function buildB2(c: Ctx): Zone {
  const tags = new TagBag(0.1, 'phone:b2tags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[전화관] 선을 이어 주는 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildKorea, 'korea');
  safe(buildStrowger, 'strowger');
  safe(buildDial, 'dial');
  safe(buildAmp, 'amp');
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
void B_COLOR;
