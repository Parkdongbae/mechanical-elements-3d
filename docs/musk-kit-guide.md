# 일론 머스크 박물관 — 관 만들기 안내서(공통 키트)

관 작업자가 읽는 문서. PRD 는 [musk-museum-prd.md](musk-museum-prd.md), 사실은 [musk-facts.md](musk-facts.md) 만 쓴다.

## 0. 꼭 지킬 것

- **내 관 폴더(`src/musk/halls/<id>/`) 밖은 고치지 않는다.** 키트(`src/musk/kit/*`), `Museum.ts`, `types.ts`, `lobby.ts` 도 마찬가지. 예외: `src/musk/registry.ts` 의 **내 관 줄의 `stations` 숫자 하나**(홈 카드 분모용, 관을 한 번도 안 연 사람에게만 쓰인다).
- 키트에 없는 기능이 필요하면 내 관 폴더에 만들고, 보고에 「키트로 올리면 좋을 것」으로 적는다.
- **화면에 나오는 모든 글은 `halls/<id>/data.ts` 에.** index.ts 와 하위 파일에는 글자를 쓰지 않는다(단추 이름 같은 짧은 조작 글도 data.ts).
- 숫자·날짜는 `musk-facts.md` 에 있는 것만. 「~해요」체, 한 문장 40자 안팎.
- 회사 로고·엠블럼·실제 사진·인물 초상·외부 3D 모델 파일·외부 그림 금지. 글자로 쓴 회사 이름은 괜찮다. 그림이 더 필요하면 **직접 그리지 말고** 보고에 「필요한 그림: 무엇·비율·쓸 곳」을 적는다(캔바로 만들어 줌).
- 새 npm 의존성 금지. three 의 `examples/jsm` 은 써도 된다(단, 후처리 패스는 추가하지 말 것 — 아래 7절).

## 1. 단위와 좌표

- **1 = 1 m.** 바닥은 `y = 0`. 캐릭터 키 1.66 m, 반지름 0.32 m(이보다 좁은 통로는 못 지나간다 — 통로 폭 1.4 m 이상).
- 평면 좌표는 `[x, z]`. 네모 방은 가운데가 `center`(기본 [0, 0]), **북쪽 = -z 벽, 남쪽 = +z 벽, 동쪽 = +x, 서쪽 = -x.**
- 방향(yaw, rad): `0` 이면 +z 를 본다, `Math.PI` 면 -z(북쪽)를 본다. 물체 `rotation.y` 와 같다.
- 실물 비례를 지킨다. 예: 스타십 지름 9 m : 높이 124 m, 모델 3 길이 약 4.7 m. 전시대 위 축소 모형은 「1/○ 축척」을 패널에 밝힌다.
- 벽 높이 기본 6 m(로비 7.5 m). 천장 조명은 `kit.ceiling - 0.3` 에 달린다.

## 2. 관 하나 만드는 순서

1. `halls/<id>/data.ts` 에 글(전시 설명·퀴즈)을 먼저 쓴다.
2. `halls/<id>/index.ts` 의 `createHall()` 이 `Hall` 을 돌려준다(`export default`).
3. `build(kit)` 에서: `kit.room()` → `kit.station()` 여러 개 → `kit.panel()` → `kit.spawn()`.
4. 움직임은 `update(dt, t)` 에서, 큰 체험은 `Experience` 클래스로.
5. `node scripts/musk-shots.mjs <id> …` 로 찍어 보고 고친다(6절). `npx tsc --noEmit` 오류 0.

빈 관 지금 모습: `halls/<id>/index.ts` 가 `placeholderHall()` 을 부른다. 내 관을 만들면 이 호출을 지우고 아래처럼 바꾼다.

## 3. 짧은 예제

```ts
// halls/tesla/index.ts
import * as THREE from 'three';
import type { Experience, ExperienceCtx, Hall } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { carPaint } from '../../kit/mats';
import { FlowDots } from '../../kit/fx';
import { TEXT } from './data';

class Peel implements Experience {
  private body: THREE.MeshPhysicalMaterial;
  constructor(body: THREE.MeshPhysicalMaterial) { this.body = body; }
  enter(x: ExperienceCtx): void {
    x.panel.text(TEXT.peel.intro);
    x.panel.slider({ label: TEXT.peel.slider, min: 0, max: 100, value: 0, format: (v) => `${v}%`,
      onInput: (v) => { this.body.transparent = v > 0; this.body.opacity = 1 - v / 100; } });
    x.focus({ pos: [3, 2.2, 4], target: [0, 0.8, 0] });   // 카메라 시점(생략하면 자동)
  }
  update(): void {}
  exit(): void { this.body.opacity = 1; this.body.transparent = false; }   // 원래대로
}

export default function createHall(): Hall {
  let dots: FlowDots | null = null;
  return {
    id: 'tesla', name: TEXT.name, color: 0xe8333a,
    build(kit: HallKit) {
      kit.room({ shape: 'rect', width: 24, depth: 30, height: 6.5, color: 0xe8333a, color2: 0xff8a6a,
        doors: [{ to: 'lobby', label: '로비', kicker: 'LOBBY', wall: 's', offset: 0 }] });
      const paint = carPaint(0xd8262e);
      const car = new THREE.Group();                 // 여기에 차 모델(받침 윗면이 y = 0)
      kit.station({ id: 'model3', title: TEXT.model3.title, pos: [0, -4], object: car, size: 2.8, height: 0.25,
        experience: new Peel(paint) });
      kit.station({ id: 'quiz', title: TEXT.quiz.title, pos: [6, 8], object: new THREE.Group(), quiz: TEXT.quiz.items });
      kit.panel({ title: TEXT.wall.title, body: TEXT.wall.body, color: 0xe8333a, pos: [-11.94, 0], rotY: Math.PI / 2, width: 3 });
      dots = new FlowDots(new THREE.CatmullRomCurve3([/* … */]), { color: 0x5fd7ff });
      kit.root.add(dots);
      kit.spawn(0, 12, Math.PI);                     // 로비 문 앞, 북쪽을 봄
    },
    update(dt) { dots?.update(dt); },
    dispose() { dots = null; }                       // kit.root 아래 것은 키트가 버린다
  };
}
```

## 4. 인터페이스(`src/musk/types.ts`)

```ts
interface Hall { id; name; color; build(kit: HallKit): void; update(dt, t): void; dispose(): void }
interface Station {
  id; title; pos: [x, z]; object: THREE.Object3D;   // object 는 받침 윗면(y = 높이)에 놓인다
  experience?: Experience;    // 없으면 desc 를 보여 주는 설명 카드
  desc?: string[]; quiz?: QuizQuestion[];   // quiz 가 있으면 [E] = 퀴즈 창(맞힌 수 = 수첩의 별)
  pedestal?: 'round' | 'square' | 'none'; size?: number (기본 0.9); height?: number (기본 0.6);
  collide?: number; reach?: number; bubbleY?: number; spot?: boolean; view?: CameraView;
  extra?: boolean;   // true 면 「본 전시」 집계에서 뺀다
  verb?: string;     // 말풍선 글(기본 「살펴보기」, 퀴즈는 「퀴즈 풀기」)
}
interface Experience { enter(x: ExperienceCtx): void; update(dt, t): void; exit(): void }
interface ExperienceCtx {
  kit; station; panel: ExpPanel; layer: HTMLElement;
  focus(view, dur?): void;          // 카메라 날아가기. 그 뒤 학생이 끌어서 둘레를 돌려 볼 수 있다
  setOrbitLimits(min, max): void;   // 끌어 돌리기 거리 범위
  isolate(group): void;             // 큰 체험(전용 장면): 방을 숨기고 group 만. 나갈 때 자동 복원
  close(): void;                    // 체험 끝 → 걷던 자리로
}
```

- 전시대에 처음 [E] 하면 「본 것」으로 저장된다(localStorage `musk-progress-v1`). 관의 모든 전시대(extra 제외)를 보면 배지.
- 관마다 **마지막 전시대는 퀴즈 3문제**(PRD 1절). `quiz` 만 주면 된다.
- 체험 `exit()` 에서는 **바꾼 것을 모두 원래대로**(재질 투명도, 숨긴 물체, 따로 만든 DOM). 걷던 자리로 돌아가는 것과 카메라는 키트가 한다.

## 5. 키트 함수 목록

| 파일 | 함수·클래스 | 하는 일 |
|---|---|---|
| `kit/hallkit.ts` | `kit.room(spec)` | 방(반사 바닥·벽·천장·띠 조명·벽 빛 번짐·문). 벽은 충돌·미니 지도에 자동 등록 |
| | `kit.station(spec)` | 전시대(받침·전시 조명·빛 원뿔·바닥 빛·말풍선·충돌·지도 점) |
| | `kit.panel({ title, body, kicker?, color, pos, rotY?, y?, width?, ratio?, draw?, drawAt? })` | 벽 전시 패널. `draw(g, x, y, w, h)` 로 캔버스 도해 |
| | `kit.spot({ target, from?, color?, intensity?, angle?, shadow?, cone? })` | 전시 조명(그림자는 관마다 3개까지). 등기구(통·렌즈)는 관을 다 지은 뒤 키트(`kit.finish()`, Museum 이 부름)가 색별로 합쳐 그리기 호출을 줄인다 — 관에서 따로 합칠 필요 없음 |
| | `kit.wall(ax, az, bx, bz)` | 칸막이 벽 충돌선(보이는 벽은 직접 만든다) |
| | `kit.collider.addCircle / addBox / addSegment` | 큰 전시물 충돌 |
| | `kit.talk(spec)` | 집계 안 되는 말 걸기 대상(안내 로봇 등) |
| | `kit.spawn(x, z, yaw)` | 들어설 자리. 문 바로 앞(3 m 안)이면 키트가 문에서 2.7 m 더 안쪽(벽에서 약 4.3 m)으로 옮긴다 — 카메라가 물러날 자리. 다른 관에서 문으로 들어올 때도 같은 규칙 |
| | `kit.open(id)`, `kit.goTo('lobby'|관 id|'home')`, `kit.toast(msg)`, `kit.navigate('lab/auto')` | |
| | `kit.root`, `kit.scene`, `kit.camera`, `kit.renderer`, `kit.quality`, `kit.color`, `kit.playerPos()` | |
| `kit/room.ts` | `RoomSpec`: `shape 'rect'|'round'`, `width/depth/radius/height`, `color/color2`, `doors`, `sky`, `reflect`, `pillarEvery` | `doors: [{ to, label, kicker?, wall, offset }]`(네모) / `angle`(둥근) |
| `kit/mats.ts` | `carPaint(color)`, `glass()`, `stainless()`, `darkMetal()`, `gloss(color)`, `matte(color)`, `rubber()`, `heatTile(rx, ry)`, `emissive(color, k)`, `additive(color, op)`, `hologram(color)`, `floorGloss()` | 공통 재질(부를 때마다 새로) |
| `kit/fx.ts` | `new Flame({ length, radius, core, outer, diamonds })` + `.throttle` + `.update(dt, t)` | 엔진 불꽃(노즐 출구가 원점, -y 로) |
| | `new Particles({ kind: 'smoke'|'glow', count, rate, life, size, velocity, spread, gravity, drag, radius })` + `.update(dt)`, `.burst(n)` | 연기·먼지·불티(월드 좌표에 남음, 품질 따라 개수 줄임) |
| | `new FlowDots(curve, { count, color, size, speed })` + `.update(dt)` | 곡선 따라 흐르는 빛 점(전기·물·데이터) |
| | `new Beam(a, b, { radius, color, pulse })` + `.setEnds()`, `.update(dt, t)` | 빛줄기(레이저·전파) |
| | `lightCone(h, r, color, op)`, `lightPool(r, color, op)`, `glowSprite(color, size, op)` | 빛 원뿔·바닥 빛·빛 점 |
| | `fxScale()` | 입자 수 배율(높음 1, 낮음 0.4) |
| `kit/text.ts` | `textPlane(text, height, opts)`, `textSprite(...)`, `textTexture(...)`, `panelMesh(spec)`, `wrapText()` | 3D 글자·패널 |
| `kit/env.ts` | `backdrop(name, { shape: 'sphere'|'dome'|'cylinder', radius, brightness, rotate })` | 파노라마 배경. `name`: `space`(별·은하수), `ocean`(노을 바다), `mars`(화성 땅), `day`(낮 하늘·평원). 그림은 `public/musk/bg/*.jpg`(2048×1024, 수평선이 가운데) |
| | `RoomSpec.sky: 'space'` | 둥근 방 돔 천장에 그림(로비가 씀, 밝은 모드에서는 흰 돔) |
| `kit/theme.ts` | `kit.bright`, `BRIGHT`(벽·바닥·천장·받침·글자 색), `isBright()` | 환경 모드(8절). `RoomSpec.brightWall/brightFloor` 로 방 색만 바꿀 수 있다 |
| `kit/audio.ts` | `sfx('blip'|'open'|'close'|'ok'|'wrong'|'door'|'whoosh'|'badge'|'step')`, `new Drone(type).set(level, pitch)` | 효과음·이어지는 소리(엔진·모터). 설정의 소리 끄기를 따른다 |
| `kit/minis.ts` | `miniCar/miniRocket/miniSatellite/miniRobot/miniBrain/miniBorer/miniBattery/earth(r)` | 로비 미니어처(관에서 다시 써도 된다) |
| `kit/ui.ts` | `ExpPanel`: `title()`, `text(paras)`, `card().set(big, title, note)`, `slider({label,min,max,step,value,format,onInput,ends})`, `choices(labels, onPick)`, `button(label, fn, primary)`, `meter(label).set(k, text)`, `clear()`, `body` | 체험 조작 칸(화면 오른쪽, 폰은 아래). 특별한 화면은 `x.layer` 에 직접 DOM |

## 6. 촬영·검증(`scripts/musk-shots.mjs`)

```
node scripts/musk-shots.mjs <관> [전시대|-] [시점] [크기] [테마]
  관: lobby | tesla | spacex | starlink | optimus | neuralink | boring | energy | flow
  시점: follow(들어선 자리) | near(전시대 앞으로) | open(체험 열기) | wide(전경, HUD 숨김) | top(위에서) | cam:x,y,z,tx,ty,tz
  예) node scripts/musk-shots.mjs tesla model3 open 390x844 dark
      node scripts/musk-shots.mjs spacex - cam:0,40,60,0,20,0
      node scripts/musk-shots.mjs flow      # 홈 → 로비 → 걸어서 7개 관(첫 화면·전시대 셋 열고 닫기) → 로비 → 나가기, 그리고 390×844 터치
      node scripts/musk-shots.mjs leak      # 7개 관 두 바퀴 → 로비에서 geometries·textures·렌더러 상태(잘라내기·그림자·노출·안개·화각) 비교, 홈·#/lab/bike 뒤 상태
      QUALITY=low node scripts/musk-shots.mjs tesla - follow   # 낮은 품질
      node scripts/musk-thumbs.mjs          # 홈 카드 그림 3장 다시 찍기(public/musk/thumb/*.webp)
```

- 그림은 `shots/musk/` 에 저장되고, 프레임 시간(`avg`·`p95`·`worst` ms, `fps`)과 장면 정보가 함께 찍힌다. **30fps 이상**이어야 한다.
- 기본 주소는 http://localhost:5274 . 포트는 `PORT=5273`, 주소 전체는 `MUSK_URL=http://…/` 로 바꾼다.
- 브라우저 콘솔에서 쓰는 검증 훅 `window.__musk`:
  `state()` 지금 관·플레이어·가까운 대상·체험, `goto('전시대 id' | 'door:lobby')` 그 앞으로 순간 이동(검증용, 게임에는 없음), `place(x, z, yaw)` 아무 자리로, `open(id)` 체험 열기, `close()`, `interact()` = E, `view(pos, target)` 카메라 고정 / `release()`, `look(yaw, pitch?, dist?)`, `frames(reset?)` 프레임 시간, `hud(false)` HUD 숨김, `info()`.
- 판정 항목은 PRD 6절(떠 있거나 박힌 물체, 깜박임, 비례, 글자 넘침, 사실 일치, 흐름 끊김, 벽 뚫기, 체험 뒤 제자리, 콘솔 오류 0, 30fps).

## 7. 그래픽 규칙(PRD 2절 요약)

- (어두운 모드) 어두운 전시장 + 전시물만 비추는 조명. 밝은 모드는 8절. 방의 띠 조명·벽 빛 번짐·광택 바닥 반사는 `kit.room` 이 자동으로 한다.
- 발광은 `emissive(color, 2~6)` + `glowSprite`/`lightPool`/`lightCone` 로 표현한다. **블룸 후처리는 쓰지 않는다**(이 장면의 MSAA 후처리 버퍼에서 화면이 깨져 뺐다). 새 후처리 패스도 넣지 않는다.
- 셰이더에서 `pow(x, y)` 는 x 가 음수가 되지 않게 `max(0.0, …)` 로 감싼다(NaN 은 화면 전체를 검게 만들 수 있다). `smoothstep` 은 edge0 < edge1 로.
- 그리기 호출 관당 300 이하(반복 물체는 `InstancedMesh`), 그림자 조명 3개까지, 입자 수는 `fxScale()` 반영.
- 관을 나갈 때 `kit.root` 아래 모든 geometry·material·texture 는 키트가 `dispose` 한다. `kit.root` 밖에 만든 것(렌더 타깃, `document` 에 붙인 DOM)은 `Hall.dispose()` 에서 직접 버린다. 여러 관이 함께 쓰는 텍스처는 `texture.userData.keep = true`.
- 장면 품질이 낮음(`kit.quality === 'low'`)이면 바닥 반사·문 조명이 꺼진다. 무거운 효과는 같은 조건으로 줄인다.

## 8. 환경 모드(밝은 전시장 / 어두운 전시장)

HUD 의 「밝게 / 어둡게」 단추로 바꾼다(기본 = 밝은 전시장, localStorage `musk-theme-v1`). 바꾸면 Museum 이 **지금 관을 그 자리에서 다시 짓는다**(플레이어 자리·카메라는 그대로, 열린 체험은 닫힘). 그래서 관 코드는 **지을 때 `kit.bright` 하나만 보면 된다** — 「바뀔 때」 처리·되돌리기는 필요 없다.

- 키트가 알아서 하는 것: 방(회백색 무광 벽·밝은 타일 바닥·흰 천장, 벽 빛 번짐 없음, 띠 조명은 가는 색 선), 반구광·채움 빛(관 전체 한 번), 받침(흰 받침), 전시 조명 세기 절반·빛 원뿔 없음, 패널 뒤 후광 없음, `lightPool`(보통 혼합의 옅은 색 원), `FlowDots`(또렷한 색 점), 배경·안개·노출·환경 지도.
- **관이 직접 만든 것만** `kit.bright` 로 고른다:
  - 어두운 벽·칸막이·천장 장식 → `BRIGHT.wall` 같은 밝은 무광 재질(`kit/theme.ts` 의 `BRIGHT` 색을 쓴다).
  - 흰 글자 + 빛 번짐(`textPlane(…, { color: '#fff', glow })`)을 **바탕 없이** 벽·바닥에 붙였으면 → 진한 글자(`BRIGHT.ink` 또는 진한 주제색), glow 없이. 어두운 판 위 글자는 그대로 둔다.
  - 가산 혼합(`AdditiveBlending`) 빛 띠·빛 원뿔·빛 먼지는 밝은 바탕에서 안 보이거나 뿌옇다 → 숨기거나 보통 혼합 + 진한 색으로.
  - 직접 단 `HemisphereLight`·주변광은 밝은 모드에서 빼도 된다(키트 빛과 겹쳐 하얗게 탄다).
- 주제색(띠·받침 고리·패널 색)은 두 모드 모두 그대로 쓴다.
- **바깥 장면 체험(`x.isolate`)** 은 손대지 않는다: 방을 숨기는 순간 Museum 이 배경·안개·노출·환경 지도를 어두운 전시장 값으로 돌려놓고, 닫으면 밝은 값으로 되돌린다. 체험이 자기 값을 넣는 것은 지금처럼 하면 된다.
- 어두운 모드 모습은 처음 만든 그대로여야 한다 — `kit.bright` 분기는 밝은 쪽만 바꾼다.
- 촬영: `MUSK_ENV=bright|dark node scripts/musk-shots.mjs …`(그림 이름 끝 `-bright`/`-dim`), 로비 + 7개 관 두 모드 한꺼번에 `node scripts/musk-theme-shots.mjs both`, 단추로 오가기·나간 뒤 상태 `node scripts/musk-theme-shots.mjs toggle`.
