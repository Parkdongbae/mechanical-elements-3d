// 전신관 A 구역 「준비된 과학」(1800 ~ 1839) — 구역 작업자 몫. 지금은 빈 껍데기(주인이 만듦).
//
// ── 지킬 약속(주인이 정함, 지우지 말고 아래에 덧붙인다) ──
// - 꼴: `export function buildZoneA(c: Ctx): Zone` (Ctx 는 ../common.ts, Zone 은 ../zone.ts). stations = 이 구역이 단 본 전시대 수(3).
// - 자리: x −26.3 ~ −14.7, z −13.4 ~ 13.4 (방 64×28×7, 가운데 [0,0], 북쪽 = −z, 시간은 서 → 동). 이 밖에 물체·충돌을 두지 않는다.
//   비워 둘 곳(주인이 쓴다): 가운데 통로 z −2.4 ~ 2.4 / 바닥 띠 x −27 ± 0.7, x −14 ± 0.7 / 구역 입구 패널 x −27 ~ −26, z 9.0 ~ 11.8 /
//   천장 y 6.3 위 / 북·남 벽 위쪽 y 4.6 ~ 5.4(관 전체를 따라 걸린 전신 기둥과 선). 벽 패널은 y 4.4 아래로.
// - 전시대 id 와 권하는 자리(바꿔도 되지만 통로·빈자리 규칙은 지킨다):
//   telegraph-volta [-23.5, -6.5] · telegraph-electromagnet [-20.2, 6.5] · telegraph-needle [-16.8, -6.5]
//   등록은 c.kit.station({...}) 로 직접(받침 없는 전시대는 ../common.ts 의 addStation·Exp 를 써도 된다). 가까이 갔을 때 맞는 전시대가 열리게 reach 를 맞춘다.
// - 글: 화면 글은 모두 ../data.ts 의 `A` 묶음(A.volta·A.electromagnet·A.needle)에서 읽는다. 이 폴더에 화면 글을 쓰지 않는다.
//   글을 고쳐야 하면 고치지 말고 보고한다. 체험용으로 정한 숫자(쌓은 칸 수 목표 A.volta.exp.goal, 클립 수 등)에는
//   src/tech/shared/note.ts 의 꼬리표(noteEl('exp') · note3d('simple', c.bright) …)를 붙인다. 근거 없는 치수는 note3d('size').
// - 공용 부품: 여섯 물음 카드는 이 구역에 없음(원리 체험 전시대). 분해 보기 src/tech/shared/explode.ts(Explode·explodeSlider),
//   사진은 src/tech/shared/photo.ts 의 photosFor(COMM_PHOTOS, 전시대 id) 로 걸어 두기만 한다(표에 없으면 보이지 않는다).
//   부품 이름표는 data.ts 의 labels 에 있는 이름만 쓴다(값 표로 확인된 이름).
// - 재질·도우미: ../common.ts(Ctx·M·roundPlinth·boxPlinth·deskPlinth·light·tagSheet·TagBag·Board·Exp·addStation·pickOn·fitView·rod·wire).
//   common.ts 는 고치지 말고 모자라면 이 폴더에 만든다. 구역 색 A_COLOR(구리빛), 전류 빛 M.current.
//   움직이지 않는 메시는 c.statics 에 넣는다 — 주인이 buildZoneA 뒤에 합친다(mergeStatic + collapseStatics).
//   움직이는 것은 c.kit.root 에 따로 단다. kit.panel 패널·받침·바닥 빛은 주인이 마지막에 합친다.
//   정적 이름표는 TagBag 하나에 모아 구역마다 한 번 flush(그리기 호출 1).
// - 그리기 호출: 이 구역 60 안쪽(위 시점 기준, 관 전체 300 이하). 그림자 조명은 쓰지 않는다(주인이 관 전체 몫을 쓴다).
//   전시 조명은 light(c, …) 로 구역 안에 4개 안쪽.
// - 분위기: 1800~1830년대 실험실 — 나무 실험대(deskPlinth), 유리 단지 전지, 구리·아연, 촛불·기름등 빛(OIL). 장난감처럼 보이지 않게 실물 비례.
// - 체험: 조작 → 눈에 보이는 결과 → 실패하면 까닭(data.ts 의 fail… 문장) → 성공 글. 쉬움/보통, 「시범 보기」. 폰 390×844 에서 모형과 조작 칸이 함께 보이게.
// - 오개념 금지: 전류의 길은 전지 + 극에서 나와 회로를 한 바퀴 돌아 − 극으로(끝까지 잇기), 바늘·클립이 움직이는 까닭이 보이게.
// - 체험 exit() 에서 바꾼 것을 모두 되돌린다(키 듣기·DOM·카메라 제한). 밝은/어두운 두 모드는 c.bright 로 고른다.
// - 다른 폴더(주인 파일·c/·d/·b/·office/)는 고치지 않는다.

//
// ── A 구역 작업자가 지은 것 ──
// volta.ts(볼타 더미 + 나침반) · magnet.ts(전자석 + 클립 + 전지 상자) · needle.ts(다섯 바늘 + 열 칸) · ui.ts(D 구역도 쓰는 체험 창 조각·전류 알갱이) · text.ts(data.ts 에 없는 짧은 글).
// 이 폴더의 화면 글은 data.ts 의 A 묶음이 전부이고, 단추 이름 몇 개와 벽 연표는 text.ts 에 있다.

import * as THREE from 'three';
import { type Ctx, TagBag, Board } from '../common';
import type { Zone } from '../zone';
import { X_A, X_B } from '../zone';
import { TX } from './text';
import { FONT } from '../../../../../musk/kit/text';
import { buildVolta, type Part } from './volta';
import { buildMagnet } from './magnet';
import { buildNeedle } from './needle';

export function buildZoneA(c: Ctx): Zone {
  const tags = new TagBag(0.075);
  const parts: Part[] = [];
  const safe = (f: () => Part, name: string): void => {
    try {
      parts.push(f());
    } catch (e) {
      console.error(`[전신관 A] ${name} 을(를) 짓지 못했어요`, e);
    }
  };
  decor(c);
  safe(() => buildVolta(c, tags), 'volta');
  safe(() => buildMagnet(c, tags), 'magnet');
  safe(() => buildNeedle(c, tags), 'needle');
  tags.flush(c.kit.root, 'telegraph:a:tags');
  timeline(c);
  return {
    stations: 3,
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {}
  };
}

/** 바닥 깔개·벽 선반·상자(1800년대 실험실 분위기) */
function decor(c: Ctx): void {
  const rug = c.P.get('tg:rugA', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb98863 : 0x6b4a33, roughness: 0.95 }));
  const rugEdge = c.P.get('tg:rugAEdge', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8a5a3a : 0x4a3322, roughness: 0.95 }));
  for (const [x, z] of [[-23.5, -6.5], [-20.2, 6.5], [-16.8, -6.5]] as [number, number][]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.006, 2.2), rugEdge);
    e.position.set(x, 0.003, z);
    const r = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.008, 2.0), rug);
    r.position.set(x, 0.004, z);
    c.statics.add(e, r);
  }
  // 남쪽 벽 선반(유리 단지)과 상자
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, 0.4), c.M.woodDark);
  shelf.position.set(-24.6, 1.0, 13.55);
  c.statics.add(shelf);
  c.kit.collider.addBox(-24.6, 13.55, 1.3, 0.3);
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 5; i++) {
      const j = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 14), c.M.glassJar);
      j.position.set(-25.5 + i * 0.4, 0.55 + r * 0.6 + 0.1, 13.28);
      c.statics.add(j);
    }
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 0.38), c.M.woodLight);
    b.position.set(-24.6, 0.45 + r * 0.6, 13.3);
    c.statics.add(b);
  }
  for (const [x, z, s] of [[-25.6, -12.6, 0.7], [-24.8, -12.8, 0.55], [-15.6, 12.8, 0.7]] as [number, number, number][]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), c.M.wood);
    b.position.set(x, s / 2, z);
    b.rotation.y = x * 0.7;
    c.statics.add(b);
    c.kit.collider.addBox(x, z, s * 0.7, s * 0.7);
  }
}

/** 북쪽 벽 연표 그림판(data.ts 의 A 글에서 옮긴 짧은 글) */
function timeline(c: Ctx): void {
  const n = TX.timeline.length;
  const b = new Board(
    2048,
    370,
    8.4,
    1.5,
    (g, w, h) => {
      g.fillStyle = c.bright ? '#efe3c8' : '#1b150d';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#d08a52';
      g.fillRect(0, 0, w, 10);
      g.fillStyle = c.bright ? '#2b1d0e' : '#fff3d6';
      g.font = `900 46px ${FONT}`;
      g.textBaseline = 'top';
      g.fillText(TX.timelineTitle, 36, 26);
      const cw = (w - 72) / n;
      TX.timeline.forEach(([y, t], i) => {
        const x = 36 + i * cw;
        g.fillStyle = '#d08a52';
        g.font = `900 64px ${FONT}`;
        g.fillText(y, x, 100);
        g.fillStyle = c.bright ? '#2b1d0e' : '#fff3d6';
        g.font = `700 29px ${FONT}`;
        let line = '';
        let ly = 188;
        for (const ch of Array.from(t)) {
          if (g.measureText(line + ch).width > cw - 24 && line) {
            g.fillText(line, x, ly);
            ly += 38;
            line = ch === ' ' ? '' : ch;
          } else line += ch;
        }
        g.fillText(line, x, ly);
      });
    },
    0.6
  );
  b.mesh.position.set((X_A + X_B) / 2 + 0.2, 3.35, -13.9);
  c.kit.root.add(b.mesh);
}
