// steel-korea 「우리나라의 시멘트와 아파트」 — 받침 위 아파트 한 동(기둥과 보 뼈대 · 바닥 판 · 계단 · 승강기)과 시멘트 띠 판(1919 · 1942 · 1971).
// 모형: 10층 계획까지 지어 두고 1~6층(실제)과 7~10층(계획)을 나눠 그린다. 6층일 때 위 네 층은 옅은 「처음 계획」으로 보인다(체험 중에만).
//   「떼어 보기」 밀대: 바닥 판 → 승강기 → 기둥과 보 차례로 떨어져 나간다. 승강기 칸은 층 수만큼 높아지고 칸 안 승강대가 오르내린다.
// 체험 「열 층에서 여섯 층으로」: 층 손잡이(10 / 6)와 까닭 카드 셋(맞는 둘 · 틀린 하나). 성공·실패 글은 D_EXP.korea(B2-194, B2-169).
// 그리기 호출(체험 밖): 뼈대 1 · 바닥 판 1 · 승강기 칸 1 · 승강대 1 · 판 1 · 이름표 1 — 체험 중 위 네 층 2 · 움직이는 이름표 1 더.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT, css } from '../../../../../musk/kit/text';
import { type Ctx, type Part, type TagBag, Exp, Board, el, btn, resultLine, levelRow, infoInto, light, plinthFor, photoStand, tagSheet, D_COLOR } from '../common';
import { D_EXP, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { boxG, mergeAll, viewOf, worldOf, tagSeg, exposeState } from '../b/util';

const D = D_EXP.korea;
const T = STATIONS['steel-korea'];
/** 건물 가운데 x · 폭 · 깊이 · 층 높이 · 계획 층 수 */
const BX = -0.5;
const BW = 0.84;
const BD = 0.3;
const FH = 0.085;
const NF = 10;
const REAL = 6;
const SX = BX + BW / 2 + 0.065;
const LX = BX - BW / 2 - 0.07;
/** 시멘트 띠 판 */
const PW = 1024;
const PH = 618;
const BOW = 1.06;
const BOH = (BOW * PH) / PW;
const BOX_X = 0.7;
const BOX_Z = -0.38;
const BOX_Y = 0.06 + BOH / 2;

/** 뼈대(기둥 · 보 · 계단)와 바닥 판을 층 f0 ~ f1 사이로 짓는다 */
function floorsGeo(f0: number, f1: number): { frame: THREE.BufferGeometry; slab: THREE.BufferGeometry } {
  const frame: THREE.BufferGeometry[] = [];
  const slab: THREE.BufferGeometry[] = [];
  const xs = [-0.42, -0.14, 0.14, 0.42].map((v) => BX + v);
  const zs = [-BD / 2, BD / 2];
  const y0 = f0 * FH;
  const y1 = f1 * FH;
  for (const cx of xs) for (const cz of zs) frame.push(boxG(0.022, y1 - y0, 0.022, cx, (y0 + y1) / 2, cz));
  for (let k = f0 + 1; k <= f1; k++) {
    const y = k * FH;
    for (const cz of zs) frame.push(boxG(BW, 0.016, 0.018, BX, y - 0.014, cz));
    for (const cx of xs) frame.push(boxG(0.018, 0.016, BD, cx, y - 0.014, 0));
    slab.push(boxG(BW + 0.03, 0.012, BD + 0.03, BX, y, 0));
  }
  // 계단: 층마다 두 번 꺾어 오르는 계단(오른쪽 끝 계단 칸)
  for (let f = f0; f < f1; f++) {
    for (let i = 0; i < 4; i++) {
      const h = FH / 8;
      frame.push(boxG(0.045, h, 0.05, SX - 0.026, f * FH + (i + 0.5) * h, -0.09 + i * 0.06));
      frame.push(boxG(0.045, h, 0.05, SX + 0.026, f * FH + FH / 2 + (i + 0.5) * h, 0.09 - i * 0.06));
    }
    frame.push(boxG(0.1, 0.008, 0.06, SX, f * FH + FH / 2, 0.13));
  }
  return { frame: mergeAll(frame), slab: mergeAll(slab) };
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > maxW && cur) {
      out.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowD);
  const M = c.M;
  const W = worldOf(s, top);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);

  // ── 땅 판(정적) ──
  {
    const mesh = new THREE.Mesh(boxG(BW + 0.42, 0.012, BD + 0.2, BX - 0.02, 0.006, 0), M.concreteDark);
    mesh.position.set(x, top, z);
    mesh.rotation.y = s.yaw;
    c.statics.add(mesh);
  }
  // ── 아파트(1~6층 실제 · 7~10층 계획) ──
  const ghostMat = new THREE.MeshStandardMaterial({ color: D_COLOR, transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.6 });
  ghostMat.name = 'steel:d:ghost';
  const low = floorsGeo(0, REAL);
  const up = floorsGeo(REAL, NF);
  const lowFrame = new THREE.Mesh(low.frame, M.concreteDark);
  const lowSlab = new THREE.Mesh(low.slab, M.concreteLight);
  const upFrame = new THREE.Mesh(up.frame, M.concreteDark);
  const upSlab = new THREE.Mesh(up.slab, M.concreteLight);
  upFrame.visible = upSlab.visible = false;
  g.add(lowFrame, lowSlab, upFrame, upSlab);
  // 승강기: 유리 칸 + 오르내리는 승강대
  const lift = new THREE.Group();
  lift.position.x = LX;
  g.add(lift);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.1), M.glass);
  lift.add(shaft);
  const car = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.075), M.safety);
  lift.add(car);
  // ── 시멘트 띠 판 ──
  const drawBand = (gx: CanvasRenderingContext2D, w: number, h: number): void => {
    gx.fillStyle = '#16201f';
    gx.fillRect(0, 0, w, h);
    gx.strokeStyle = css(D_COLOR);
    gx.lineWidth = 6;
    gx.strokeRect(8, 8, w - 16, h - 16);
    gx.textBaseline = 'middle';
    gx.textAlign = 'left';
    gx.fillStyle = '#eef5f3';
    gx.font = `800 44px ${FONT}`;
    gx.fillText(D.bandHead, 40, 58);
    const cy = 190;
    gx.strokeStyle = 'rgba(255,255,255,0.35)';
    gx.lineWidth = 6;
    gx.beginPath();
    gx.moveTo(120, cy);
    gx.lineTo(w - 120, cy);
    gx.stroke();
    D.band.forEach((b, i) => {
      const cx = 170 + i * ((w - 340) / 2);
      gx.fillStyle = css(D_COLOR);
      gx.beginPath();
      gx.arc(cx, cy, 70, 0, Math.PI * 2);
      gx.fill();
      gx.fillStyle = '#ffffff';
      gx.textAlign = 'center';
      gx.font = `900 44px ${FONT}`;
      gx.fillText(b.y, cx, cy + 2);
      gx.font = `800 32px ${FONT}`;
      gx.fillStyle = '#eef5f3';
      gx.fillText(b.t, cx, cy + 106);
      gx.font = `700 30px ${FONT}`;
      gx.fillStyle = '#9fd8cf';
      gx.fillText(b.s, cx, cy + 146);
    });
    gx.textAlign = 'left';
    gx.fillStyle = 'rgba(255,255,255,0.16)';
    gx.fillRect(40, 392, w - 80, 3);
    gx.fillStyle = '#eef5f3';
    gx.font = `800 32px ${FONT}`;
    gx.fillText(D.frameHead, 40, 432);
    gx.font = `600 27px ${FONT}`;
    gx.fillStyle = '#d6e4e1';
    wrap(gx, D.frameBody, w - 80).forEach((ln, k) => gx.fillText(ln, 40, 478 + k * 38));
  };
  const board = new Board(PW, PH, BOW, BOH, drawBand, 1);
  board.mesh.position.set(BOX_X, BOX_Y, BOX_Z);
  g.add(board.mesh);
  {
    // 판 뒤판(밝은 나무 — 뒤에서 보아도 검지 않게)과 다리
    const mesh = new THREE.Mesh(mergeAll([boxG(BOW + 0.05, BOH + 0.05, 0.03, BOX_X, BOX_Y, BOX_Z - 0.02), boxG(0.04, 0.06, 0.12, BOX_X - BOW / 2 + 0.1, 0.03, BOX_Z), boxG(0.04, 0.06, 0.12, BOX_X + BOW / 2 - 0.1, 0.03, BOX_Z)]), M.wood);
    mesh.position.set(x, top, z);
    mesh.rotation.y = s.yaw;
    c.statics.add(mesh);
  }
  // ── 이름표(정적) ──
  const LB = T.labels!;
  g.add(
    tagSheet(
      [
        { text: LB.frame!, pos: [BX - 0.16, 2.5 * FH, 0.2], color: D_COLOR },
        { text: LB.slab!, pos: [BX + 0.22, FH + 0.035, 0.22], color: D_COLOR },
        { text: LB.stair!, pos: [SX + 0.02, 4.5 * FH, 0.2], color: D_COLOR },
        { text: LB.lift!, pos: [LX - 0.05, 0.12, 0.2], color: D_COLOR }
      ],
      0.04
    )
  );
  let dyn: THREE.Mesh | null = null;
  const setDyn = (items: { text: string; pos: [number, number, number] }[]): void => {
    if (dyn) {
      dyn.geometry.dispose();
      const mm = dyn.material as THREE.MeshBasicMaterial;
      mm.map?.dispose();
      mm.dispose();
      dyn.removeFromParent();
      dyn = null;
    }
    if (!items.length) return;
    dyn = tagSheet(items.map((it) => ({ ...it, color: D_COLOR })), 0.04);
    g.add(dyn);
  };
  light(c, W(0, 3.6, 1.8), W(-0.1, 0.4, 0), { intensity: 60, angle: 0.46 });

  // ── 체험 상태 ──
  let active = false;
  let easy = true;
  let floors = REAL; // 6 또는 10
  let picked = [false, false];
  let explode = 0;
  let explodeK = 0;
  let liftH = REAL * FH;
  let demo = false;
  let demoT = 0;
  let demoI = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let floorSeg: { el: HTMLElement; set(i: number): void } | null = null;
  let cardBtns: HTMLButtonElement[] = [];

  const paintModel = (): void => {
    const show = active;
    upFrame.visible = upSlab.visible = show;
    const real = floors === NF;
    upFrame.material = real ? M.concreteDark : ghostMat;
    upSlab.material = real ? M.concreteLight : ghostMat;
    // 「6층」 이름표는 여섯 층일 때만(열 층 계획에 붙이면 틀린 말이 된다)
    const six = { text: LB.block!, pos: [BX, REAL * FH + 0.06, 0.17] as [number, number, number] };
    if (!show) setDyn([six]);
    else if (real) setDyn([{ text: D.need10, pos: [LX + 0.24, NF * FH + 0.08, 0.12] }]);
    else setDyn([{ text: D.plan10, pos: [BX, 8.6 * FH, 0.2] }, six]);
  };
  const paint = (): void => {
    floorSeg?.set(floors === NF ? 0 : 1);
    cardBtns.forEach((b, i) => {
      b.classList.toggle('good', i < 2 && picked[i]!);
      b.classList.toggle('sl-blink', easy && i < 2 && !picked[i]);
    });
  };
  const evaluate = (): void => {
    if (!res) return;
    const n = picked.filter(Boolean).length;
    if (n === 2) res.set(floors === REAL ? 'ok' : 'info', floors === REAL ? D.success : D.needLower);
    else if (n === 1) res.set('info', D.oneMore);
  };
  const setFloors = (f: number): void => {
    floors = f;
    paintModel();
    if (f === REAL && !picked.some(Boolean)) res?.set('bad', D.badNoCard);
    else evaluate();
    paint();
  };
  const pickCard = (i: number): void => {
    if (i === 2) {
      const b = cardBtns[2]!;
      b.classList.add('bad');
      setTimeout(() => b.classList.remove('bad'), 1100);
      res?.set('bad', D.badLow);
      return;
    }
    picked[i] = true;
    evaluate();
    paint();
  };
  const reset = (): void => {
    demo = false;
    floors = NF;
    picked = [false, false];
    res?.set('', '');
    paintModel();
    paint();
  };
  // reset 은 시범을 끄므로 차례 안에 넣지 않는다(「시범 보기」가 먼저 부른다)
  const demoSeq: (() => void)[] = [() => pickCard(0), () => pickCard(1), () => setFloors(REAL)];

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: viewOf(s, top, 2.3, 1.0, 0.45, -0.15),
    orbit: [1.0, 5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      easy = true;
      levelRow(p, D.easy, D.normal, (e) => {
        easy = e;
        paint();
      });
      tagSeg(p.body.querySelector('.mk-exp-seg'), 'lv');
      p.text(D.how);
      p.slider({ label: UI.explode, min: 0, max: 1, step: 0.01, value: 0, ends: UI.explodeEnds, format: () => '', onInput: (v) => (explode = v) });
      p.body.appendChild(el('p', 'sl-tip', D.story));
      p.body.appendChild(el('div', 'sl-sec', D.floorsHead));
      floorSeg = p.choices(D.floors, (i) => {
        demo = false;
        setFloors(i === 0 ? NF : REAL);
      });
      tagSeg(floorSeg.el, 'f');
      p.body.appendChild(el('div', 'sl-sec', D.cardsHead));
      const pk = el('div', 'sl-pick');
      cardBtns = D.cards.map((t, i) => {
        const b = btn(t, `card${i}`, () => {
          demo = false;
          pickCard(i);
        }, '');
        pk.appendChild(b);
        return b;
      });
      p.body.appendChild(pk);
      res = resultLine(p.body);
      const row = el('div', 'sl-row');
      row.append(
        btn(UI.demo, 'demo', () => {
          reset();
          demo = true;
          demoT = 0;
          demoI = 0;
          res?.set('info', D.demo);
        }),
        btn(UI.reset, 'reset', reset)
      );
      p.body.appendChild(row);
      reset();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      p.body.appendChild(el('div', 'sl-sec', D.frameHead));
      p.text(D.frameBody);
      p.text(D.more, 'mk-exp-note');
      infoInto(p, T, D_COLOR);
    },
    exit: () => {
      active = false;
      demo = false;
      explode = 0;
      floors = REAL;
      res = null;
      floorSeg = null;
      cardBtns = [];
      paintModel();
    }
  });
  c.kit.station({ id: s.id, title: T.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.4, verb: T.verb ?? UI.try, experience: exp, desc: T.desc });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });
  if (T.part) tags.add(T.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: D_COLOR });
  photoStand(c, s, top, { lx: 0.7, lz: -0.4, width: 0.5, y: 0.95 });
  const unexpose = exposeState('korea', () => ({ floors, picked: [...picked], easy, explode: +explodeK.toFixed(2), kind: res?.kind() ?? '', text: res?.el.textContent ?? '', active }));
  paintModel();

  return {
    update(dt, t) {
      if (demo) {
        demoT += dt;
        if (demoT > demoI * 1.2 + 0.3) {
          demoSeq[demoI]?.();
          demoI++;
          if (demoI >= demoSeq.length) demo = false;
        }
      }
      explodeK += (explode - explodeK) * Math.min(1, dt * 8);
      const e = explodeK;
      const e1 = Math.min(1, Math.max(0, e * 3));
      const e2 = Math.min(1, Math.max(0, e * 3 - 1));
      const e3 = Math.min(1, Math.max(0, e * 3 - 2));
      lowSlab.position.z = upSlab.position.z = 0.36 * e1;
      lift.position.x = LX - 0.2 * e2;
      lowFrame.position.z = upFrame.position.z = -0.14 * e3;
      liftH += ((active ? floors : REAL) * FH + 0.03 - liftH) * Math.min(1, dt * 5);
      shaft.scale.y = liftH;
      shaft.position.y = liftH / 2;
      car.position.y = 0.04 + (0.5 + 0.5 * Math.sin(t * 0.7)) * (liftH - 0.1);
    },
    dispose() {
      unexpose();
      exp.exit();
    }
  };
}
