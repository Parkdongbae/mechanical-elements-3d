// 전신관 D 구역 「퍼져 가는 전신」(1849 ~ 1888) + 퀴즈 — 구역 작업자 몫. 지금은 빈 껍데기(주인이 만듦).
//
// ── 지킬 약속(주인이 정함, 지우지 말고 아래에 덧붙인다) ──
// - 꼴: `export function buildZoneD(c: Ctx): Zone` (Ctx 는 ../common.ts, Zone 은 ../zone.ts). stations = 이 구역이 단 본 전시대 수(퀴즈 포함 4).
// - 자리: x 22.7 ~ 31.4, z −13.4 ~ 13.4 (방 64×28×7, 가운데 [0,0], 북쪽 = −z, 시간은 서 → 동). 이 밖에 물체·충돌을 두지 않는다.
//   비워 둘 곳(주인이 쓴다): 가운데 통로 z −2.4 ~ 2.4 / 바닥 띠 x 22 ± 0.7 / 구역 입구 패널 x 22 ~ 23, z 9.0 ~ 11.8 /
//   동쪽 끝 x 30.2 ~ 32 · z −6 ~ 6(전화관 문과 「다음 관으로」 패널) / 천장 y 6.3 위 / 북·남 벽 위쪽 y 4.6 ~ 5.4(관 전체를 따라 걸린 전신 기둥과 선).
//   벽 패널은 y 4.4 아래로.
// - 전시대 id 와 권하는 자리(바꿔도 되지만 통로·빈자리 규칙은 지킨다):
//   telegraph-weather [24.8, -6.8] · telegraph-printing [24.8, 6.8] · telegraph-korea [28.6, -8.6] · telegraph-quiz [28.6, 8.6]
//   등록은 c.kit.station({...}) 로 직접(받침 없는 전시대는 ../common.ts 의 addStation·Exp 를 써도 된다). 가까이 갔을 때 맞는 전시대가 열리게 reach 를 맞춘다.
//   퀴즈 전시대: c.kit.station({ id: QUIZ.id, title: QUIZ.title, …, verb: QUIZ.verb, quiz: QUIZ.items }) — 6문제와 정답 자리는 data.ts 그대로.
// - 글: 화면 글은 모두 ../data.ts 의 `D` 묶음(D.weather·D.printing·D.korea)과 `QUIZ` 에서 읽는다. 이 폴더에 화면 글을 쓰지 않는다.
//   글을 고쳐야 하면 고치지 말고 보고한다.
//   판정: 휴스 전신기는 누름쇠·손잡이 이름표를 쓰지 않는다(D.printing.labels 만, 조작은 「보내기」 단추). 하우스 인쇄 전신기는 쓰지 않는다.
//   한글 모스 부호표는 그림·사진으로도 보이지 않는다(D.korea). 서로전선 완공 달·거리 숫자는 쓰지 않는다. 「첫 일기도」라고 말하지 않는다.
//   관측소 열두 곳·지도는 상징 — note3d('shrunk' 또는 'simple') 와 D.weather.mapNote, D.korea.mapNote 를 붙인다.
// - 공용 부품: 여섯 물음 카드 src/tech/shared/sixCard.ts(D.weather.six·D.korea.six), 분해 보기 src/tech/shared/explode.ts(휴스: 글자 바퀴·찍는 바퀴),
//   꼬리표 src/tech/shared/note.ts, 사진은 src/tech/shared/photo.ts 의 photosFor(COMM_PHOTOS, 전시대 id) 로 걸어 두기만 한다.
// - 재질·도우미: ../common.ts(Ctx·M·roundPlinth·boxPlinth·deskPlinth·light·tagSheet·TagBag·Board·Exp·addStation·pickOn·fitView·rod·wire).
//   common.ts 는 고치지 말고 모자라면 이 폴더에 만든다. 구역 색 D_COLOR(풀빛), 빛 WARM.
//   움직이지 않는 메시는 c.statics 에 넣는다 — 주인이 buildZoneD 뒤에 합친다(mergeStatic + collapseStatics).
//   움직이는 것은 c.kit.root 에 따로 단다. kit.panel 패널·받침·바닥 빛은 주인이 마지막에 합친다.
//   정적 이름표는 TagBag 하나에 모아 구역마다 한 번 flush(그리기 호출 1).
// - 그리기 호출: 이 구역 50 안쪽(위 시점 기준, 관 전체 300 이하). 그림자 조명은 쓰지 않는다. 전시 조명은 light(c, …) 로 4개 안쪽.
// - 분위기: 1850~1880년대 전신국·관청 — 나무와 황동, 전신 기둥, 종이 전보. 우리나라 전신선 지도는 상징(거리 숫자 없음).
// - 체험: 조작 → 눈에 보이는 결과 → 실패하면 까닭(data.ts 의 fail… 문장) → 성공 글. 쉬움/보통, 「시범 보기」. 폰 390×844 에서 모형과 조작 칸이 함께 보이게.
// - 체험 exit() 에서 바꾼 것을 모두 되돌린다. 밝은/어두운 두 모드는 c.bright 로 고른다.
// - 다른 폴더(주인 파일·a/·c/·b/·office/)는 고치지 않는다.

//
// ── D 구역 작업자가 지은 것 ──
// weather.ts(날씨 소식 모으기) · printing.ts(휴스 두 바퀴) · korea.ts(전신선 지도) · quiz.ts(퀴즈 받침). 공용 체험 창 조각은 ../a/ui.ts, 짧은 글은 ../a/text.ts.

import * as THREE from 'three';
import { type Ctx, TagBag, Board } from '../common';
import type { Zone } from '../zone';
import { X_D, X_END } from '../zone';
import { TX } from '../a/text';
import { FONT } from '../../../../../musk/kit/text';
import type { Part } from '../a/volta';
import { buildWeather } from './weather';
import { buildPrinting } from './printing';
import { buildKorea } from './korea';
import { buildQuiz } from './quiz';

export function buildZoneD(c: Ctx): Zone {
  const tags = new TagBag(0.075);
  const parts: Part[] = [];
  const safe = (f: () => Part, name: string): void => {
    try {
      parts.push(f());
    } catch (e) {
      console.error(`[전신관 D] ${name} 을(를) 짓지 못했어요`, e);
    }
  };
  decor(c);
  safe(() => buildWeather(c, tags), 'weather');
  safe(() => buildPrinting(c, tags), 'printing');
  safe(() => buildKorea(c, tags), 'korea');
  safe(() => buildQuiz(c, tags), 'quiz');
  tags.flush(c.kit.root, 'telegraph:d:tags');
  timeline(c);
  return {
    stations: 4,
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {}
  };
}

/** 바닥 깔개와 전신 기둥 소품(1850~1880년대 전신국·관청 분위기) */
function decor(c: Ctx): void {
  const rug = c.P.get('tg:rugD', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9fae80 : 0x44502f, roughness: 0.95 }));
  const rugEdge = c.P.get('tg:rugDEdge', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x6f7f55 : 0x2f3a20, roughness: 0.95 }));
  for (const [x, z, w, d] of [[24.8, -6.8, 3.3, 2.2], [24.8, 6.8, 3.5, 2.2], [28.6, -8.6, 2.3, 2.6], [28.6, 8.6, 2.5, 2.5]] as [number, number, number, number][]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.006, d), rugEdge);
    e.position.set(x, 0.003, z);
    const r = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.008, d - 0.2), rug);
    r.position.set(x, 0.004, z);
    c.statics.add(e, r);
  }
  // 전신 기둥 둘(나무 기둥 + 가로대 + 유리 애자 — 동쪽 모서리)
  for (const [x, z] of [[31.0, 12.4], [31.0, -12.4]] as [number, number][]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 4.2, 10), c.M.wood);
    p.position.set(x, 2.1, z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.09), c.M.woodDark);
    arm.position.set(x, 3.9, z);
    c.statics.add(p, arm);
    for (const dx of [-0.45, 0, 0.45]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.1, 8), c.M.glassJar);
      ins.position.set(x + dx, 4.0, z);
      c.statics.add(ins);
    }
    c.kit.collider.addCircle(x, z, 0.3);
  }
  // 종이 전보 상자와 걸상
  for (const [x, z, s] of [[23.6, 12.9, 0.7], [24.4, 13.0, 0.5], [23.4, -12.8, 0.7]] as [number, number, number][]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), c.M.wood);
    b.position.set(x, s / 2, z);
    b.rotation.y = x;
    c.statics.add(b);
    c.kit.collider.addBox(x, z, s * 0.7, s * 0.7);
  }
}

/** 북쪽 벽 연표 그림판(data.ts 의 D 글에서 옮긴 짧은 글) */
function timeline(c: Ctx): void {
  const n = TX.dTimeline.length;
  const b = new Board(
    2048,
    390,
    8.0,
    1.52,
    (g, w, h) => {
      g.fillStyle = c.bright ? '#e6ecd3' : '#161b0f';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#8fb062';
      g.fillRect(0, 0, w, 10);
      g.fillStyle = c.bright ? '#26301a' : '#eef5dd';
      g.font = `900 46px ${FONT}`;
      g.textBaseline = 'top';
      g.fillText(TX.dTimelineTitle, 36, 26);
      const cw = (w - 72) / n;
      TX.dTimeline.forEach(([y, t], i) => {
        const x = 36 + i * cw;
        g.fillStyle = '#6f9a3a';
        g.font = `900 64px ${FONT}`;
        g.fillText(y, x, 100);
        g.fillStyle = c.bright ? '#26301a' : '#eef5dd';
        g.font = `700 30px ${FONT}`;
        let line = '';
        let ly = 190;
        for (const ch of Array.from(t)) {
          if (g.measureText(line + ch).width > cw - 24 && line) {
            g.fillText(line, x, ly);
            ly += 40;
            line = ch === ' ' ? '' : ch;
          } else line += ch;
        }
        g.fillText(line, x, ly);
      });
    },
    0.6
  );
  b.mesh.position.set((X_D + X_END) / 2 - 0.5, 3.5, -13.9);
  c.kit.root.add(b.mesh);
}
