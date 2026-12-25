// wheel-boat-why 노를 젓다가 돛을 달다(작업자 c/) — 네모 받침 위 물 띠 + 작은 배(통나무배 꼴 몸통 · 노 둘 · 돛대와 돛).
// 조작: 「노 젓기」「노를 물 밖에서 젓기」「바람 불기」「돛 펴기」 + 시범 보기 + 처음부터. 사람 힘과 바람 힘 두 막대로 견준다(체험용 숫자).
// 갈래: 노를 물 밖에서 → failAir / 돛을 폈는데 바람이 없음 → failNoWind / 노로 간 뒤 돛으로도 간 뒤 → success.
// 쉬움: 힘 화살표와 이름표가 크게 보인다. 보통: 화살표 없이 배의 움직임으로.
// 사진: 통나무배 둘(받침 뒤 액자). 검증 훅 window.__whBoat.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, plinthFor, light, rigid, tag, tagSheet, el, btn, resultLine, levelRow, infoInto, slotView, setHook, photoOnStand, ease, C_COLOR, WIND } from '../common';
import { BOAT, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { Frame, Arrow, hullGeo, sailGeo, woodDS, box } from './kit';

/** 체험용 힘 값(0~1) */
const F_ROW = 0.35;
const F_WIND = 0.8;
const X0 = -0.65;

export function buildBoat(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const fr = new Frame(c, s, top);
  const wy = top + 0.04; // 물 윗면
  fr.plaque(tags, BOAT.title, BOAT.part, 0.8 + 0.012, C_COLOR);

  // 물 띠 + 양 끝 말뚝(정적)
  fr.stat.add(box(2.3, 0.04, 0.9, M.water, 0, top + 0.02, -0.12));
  for (const x of [-1.0, 1.0]) fr.stat.add(box(0.03, 0.3, 0.03, M.woodDark, x, top + 0.15, 0.3));
  const foam = c.P.get('wh:foam', () => new THREE.MeshStandardMaterial({ color: 0xe9f4fb, roughness: 0.6 }));
  for (const [x, z, w] of [[-0.5, -0.45, 0.3], [0.4, 0.22, 0.26], [0.75, -0.4, 0.2], [-0.2, 0.25, 0.18]] as const) fr.stat.add(box(w, 0.004, 0.012, foam, x, wy + 0.001, z));
  fr.bake();

  // ───── 배 ─────
  const boat = new THREE.Group();
  boat.position.set(X0, wy - 0.015, -0.12);
  fr.root.add(boat);
  const hullG = new THREE.Group();
  const hull = new THREE.Mesh(hullGeo({ L: 0.9, B: 0.3, D: 0.13, flat: 0.35, rise: 0.05, lift: 0.015 }), woodDS(c, 'wh:woodDS', 0x8a5a32));
  hull.rotation.y = -Math.PI / 2;
  hullG.add(hull);
  for (const x of [-0.18, 0.28]) hullG.add(box(0.03, 0.02, 0.26, M.woodLight, x, 0.1, 0));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.56, 8), M.oak);
  mast.position.set(0.12, 0.3, 0);
  const yard = box(0.01, 0.01, 0.46, M.oak, 0.12, 0.575, 0);
  hullG.add(mast, yard);
  rigid([hullG]);
  boat.add(hullG);

  // 노 둘(왼쪽 −z · 오른쪽 +z) — 보는 쪽이 오른쪽(+z)
  const oars: THREE.Group[] = [];
  for (const sg of [-1, 1]) {
    const o = new THREE.Group();
    o.position.set(-0.04, 0.15, sg * 0.14);
    o.rotation.order = 'YXZ';
    o.add(box(0.014, 0.014, 0.5, M.woodLight, 0, 0, sg * 0.25), box(0.055, 0.008, 0.13, M.ash, 0, 0, sg * 0.53));
    rigid([o]);
    boat.add(o);
    oars.push(o);
  }

  // 돛(위 가장자리 고정, 아래로 펴짐)
  const sail = new THREE.Mesh(sailGeo(0.42, 0.4, 0.07), M.canvas);
  sail.position.set(0.12, 0.57, 0);
  boat.add(sail);

  // 바람 줄(배에 붙은 가벼운 줄무늬 — 바람이 불 때만 보임)
  const windG = new THREE.Group();
  const windMat = c.P.get('wh:windline', () => new THREE.MeshBasicMaterial({ color: WIND, transparent: true, opacity: 0.8 }));
  for (const [y, z] of [[0.62, -0.14], [0.45, 0.0], [0.33, 0.15], [0.52, 0.18]] as const) for (let k = 0; k < 2; k++) windG.add(box(0.14, 0.008, 0.008, windMat, -0.5 + k * 0.4, y, z));
  rigid([windG]);
  boat.add(windG);

  // 힘 화살표 + 이름표(쉬움)
  const aHuman = new Arrow(0xe0a040, 0.03);
  aHuman.mesh.position.set(0.3, 0.2, 0.0);
  const aWind = new Arrow(0x5fb8ff, 0.03);
  aWind.mesh.position.set(-0.55, 0.36, 0.0);
  boat.add(aHuman.mesh, aWind.mesh);
  const tOar = tag(BOAT.labels.oar, 0.07, C_COLOR);
  tOar.position.set(0.0, 0.3, 0.55);
  const tSail = tag(BOAT.labels.sail, 0.07, C_COLOR);
  tSail.position.set(0.12, 0.69, 0);
  const tHuman = tag(BOAT.exp.human, 0.06, 0xe0a040);
  tHuman.position.set(0.42, 0.28, 0);
  const tWind = tag(BOAT.exp.windForce, 0.06, 0x5fb8ff);
  tWind.position.set(-0.4, 0.74, 0); // 바람 줄(높이 0.33 ~ 0.62) 위
  boat.add(tOar, tSail, tHuman, tWind);

  photoOnStand(c, s, -0.7, top + 0.78, -0.95, 0.92, 0);
  photoOnStand(c, s, 0.7, top + 0.78, -0.95, 0.92, 1);
  // 어느 나라 배인지 액자 위에 적는다(비봉리 배 사진으로 오해하지 않게) — 한 판
  const photoTag = tagSheet(
    BOAT.photoTags.map((text, i) => ({ text, pos: fr.W(i ? 0.7 : -0.7, top + (i ? 1.25 : 1.2), -0.93), yaw: s.yaw, color: C_COLOR })),
    0.052
  );
  photoTag.name = 'wh:boat:photoTags';
  c.kit.root.add(photoTag);
  light(c, fr.W(0, 5.4, 2.2), fr.W(0, top, 0), { intensity: 150, angle: 0.36 });

  // ───── 상태 ─────
  const E = BOAT.exp;
  let row: 'off' | 'water' | 'air' = 'off';
  let wind = false;
  let sailOn = false;
  let easy = true;
  let fast = 1;
  let x = X0;
  let speed = 0;
  let rowT = 0;
  let sailT = 0;
  let airT = 0;
  let noWindT = 0;
  let rowed = false;
  let sailed = false;
  let outcome = '';
  let result = '';
  let sailK = 0.06;
  let bulgeK = 0.25;
  let oarPhase = 0;
  let tilt = 0;
  let fade = 1;
  let fadeDir = 0;
  let demo = -1;
  let demoT = 0;
  let ui: { res: ReturnType<typeof resultLine>; bars: HTMLElement[]; btns: Record<string, HTMLButtonElement> } | null = null;

  const paintUi = (): void => {
    if (!ui) return;
    ui.btns.row!.classList.toggle('wh-on', row === 'water');
    ui.btns.air!.classList.toggle('wh-on', row === 'air');
    ui.btns.wind!.classList.toggle('wh-on', wind);
    ui.btns.sail!.classList.toggle('wh-on', sailOn);
    const fh = row === 'water' ? F_ROW : 0;
    const fw = sailOn && wind ? F_WIND : 0;
    const bars = ui.bars;
    (bars[0]!.querySelector('b') as HTMLElement).style.width = `${fh * 100}%`;
    (bars[1]!.querySelector('b') as HTMLElement).style.width = `${fw * 100}%`;
    bars[0]!.classList.toggle('most', fh > fw);
    bars[1]!.classList.toggle('most', fw > fh);
    bars[0]!.classList.toggle('off', fh === 0);
    bars[1]!.classList.toggle('off', fw === 0);
  };

  const reset = (): void => {
    row = 'off';
    wind = false;
    sailOn = false;
    x = X0;
    speed = 0;
    rowT = sailT = airT = noWindT = 0;
    rowed = sailed = false;
    outcome = '';
    result = '';
    fade = 1;
    fadeDir = 0;
    demo = -1;
    ui?.res.set('', '');
    paintUi();
  };

  const evalResult = (): void => {
    let kind: 'ok' | 'bad' | '' = '';
    let txt = '';
    let oc = '';
    if (airT > 0.6) {
      kind = 'bad';
      txt = E.failAir;
      oc = 'failAir';
    } else if (noWindT > 0.6) {
      kind = 'bad';
      txt = E.failNoWind;
      oc = 'failNoWind';
    } else if (rowed && sailed) {
      kind = 'ok';
      txt = E.success;
      oc = 'success';
    }
    outcome = oc;
    result = txt;
    ui?.res.set(kind, txt);
  };

  const exp = new Exp({
    title: BOAT.title,
    line: BOAT.line,
    desc: BOAT.desc,
    view: slotView(s, top, 2.3, 1.2),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
      });
      const r1 = el('div', 'wh-row');
      pp.body.appendChild(r1);
      const bRow = btn(r1, E.row, () => {
        row = row === 'water' ? 'off' : 'water';
        paintUi();
      });
      const bAir = btn(r1, E.rowAir, () => {
        row = row === 'air' ? 'off' : 'air';
        paintUi();
      });
      const r2 = el('div', 'wh-row');
      pp.body.appendChild(r2);
      const bWind = btn(r2, E.wind, () => {
        wind = !wind;
        paintUi();
      });
      const bSail = btn(r2, E.sail, () => {
        sailOn = !sailOn;
        paintUi();
      });
      const r3 = el('div', 'wh-row');
      pp.body.appendChild(r3);
      btn(r3, UI.demo, () => {
        reset();
        demo = 0;
        demoT = 0;
      });
      btn(r3, UI.reset, reset);
      const bars = el('div', 'wh-bars');
      const mk = (label: string): HTMLElement => {
        const b = el('div', 'wh-bar off');
        b.append(el('span', '', label), el('i'));
        b.querySelector('i')!.appendChild(el('b'));
        bars.appendChild(b);
        return b;
      };
      const b1 = mk(E.human);
      const b2 = mk(E.windForce);
      pp.body.appendChild(bars);
      const res = resultLine(pp.body);
      ui = { res, bars: [b1, b2], btns: { row: bRow, air: bAir, wind: bWind, sail: bSail } };
      reset();
      setHook('__whBoat', hook);
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      pp.body.appendChild(n);
      pp.text(BOAT.photoNote, 'mk-exp-note');
      infoInto(pp, { ...STATIONS[s.id], desc: [] }, C_COLOR);
    },
    exit: () => {
      ui = null;
      setHook('__whBoat', null);
      reset();
    }
  });

  const hook = {
    state: () => ({ row, wind, sail: sailOn, x: +x.toFixed(3), speed: +speed.toFixed(3), rowed, sailed, outcome, result, demo }),
    set fast(v: number) {
      fast = v;
    },
    setRow: (m: 'off' | 'water' | 'air') => {
      row = m;
      paintUi();
    },
    setWind: (b: boolean) => {
      wind = b;
      paintUi();
    },
    setSail: (b: boolean) => {
      sailOn = b;
      paintUi();
    },
    reset
  };

  addStation(c, { id: s.id, title: BOAT.title, pos: [fr.W(0, 0, 1.3)[0], fr.W(0, 0, 1.3)[2]], exp, reach: 2.6, bubbleY: top + 1.2, verb: '저어 보기' });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.05) * fast;
      // 시범
      if (demo >= 0) {
        demoT += d;
        if (demo === 0 && demoT > 0.3) {
          row = 'water';
          demo = 1;
          paintUi();
        } else if (demo === 1 && demoT > 5) {
          row = 'off';
          wind = true;
          sailOn = true;
          demo = 2;
          paintUi();
        } else if (demo === 2 && demoT > 10.5) demo = -1;
      }
      // 힘과 속도
      const fh = row === 'water' ? F_ROW : 0;
      const fw = sailOn && wind ? F_WIND : 0;
      const v = (fh + fw) * 0.3;
      speed = ease(speed, v, d, 3);
      if (fadeDir === 0) x += speed * d;
      if (x > 0.75 && fadeDir === 0) fadeDir = -1;
      if (fadeDir === -1) {
        fade = Math.max(0, fade - d * 4);
        if (fade <= 0) {
          x = X0;
          fadeDir = 1;
        }
      } else if (fadeDir === 1) {
        fade = Math.min(1, fade + d * 4);
        if (fade >= 1) fadeDir = 0;
      }
      boat.position.x = x;
      boat.scale.setScalar(Math.max(0.001, fade));
      // 노 움직임
      oarPhase += d * (row === 'off' ? 0 : 5);
      const swing = row === 'off' ? 0 : 0.42 * Math.sin(oarPhase);
      // 노 끝이 뒤로 갈 때(cos < 0)는 물속 깊이, 앞으로 되돌아올 때는 물 밖으로 든다 — 뒤로 밀 때만 배가 나아가는 까닭
      const down = row === 'water' ? 0.06 - 0.28 * Math.cos(oarPhase) : row === 'air' ? -0.38 : 0.06;
      oars[0]!.rotation.set(-down, -swing, 0);
      oars[1]!.rotation.set(down, swing, 0);
      // 돛
      sailK = ease(sailK, sailOn ? 1 : 0.06, d, 5);
      bulgeK = ease(bulgeK, sailOn && wind ? 1 : 0.2, d, 4);
      sail.scale.set(bulgeK, sailK, 1);
      windG.visible = wind;
      if (wind) windG.position.x = ((t * 0.3) % 0.4) - 0.1;
      // 배 흔들림
      tilt = ease(tilt, speed * 0.5, d, 3);
      boat.rotation.z = -tilt * 0.4 + Math.sin(t * 2) * 0.012;
      boat.position.y = wy - 0.015 + Math.sin(t * 2.3) * 0.004;
      // 화살표·이름표
      aHuman.set(fh > 0 ? 0.08 + 0.4 * fh : 0);
      aWind.set(fw > 0 ? 0.08 + 0.4 * fw : 0);
      aHuman.mesh.visible = easy && fh > 0;
      aWind.mesh.visible = easy && fw > 0;
      tHuman.visible = easy && fh > 0;
      tWind.visible = easy && fw > 0;
      // 결과 판정
      if (row === 'water') rowT += d;
      else rowT = 0;
      if (rowT > 0.8) rowed = true;
      if (sailOn && wind) sailT += d;
      else sailT = 0;
      if (sailT > 0.8) sailed = true;
      airT = row === 'air' ? airT + d : 0;
      noWindT = sailOn && !wind ? noWindT + d : 0;
      if (ui) {
        evalResult();
        paintUi();
      }
    },
    dispose() {
      setHook('__whBoat', null);
    }
  };
}
