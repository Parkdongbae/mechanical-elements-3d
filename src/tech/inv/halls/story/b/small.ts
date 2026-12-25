// story-small 「작은 발명: 안전핀·지우개 달린 연필·종이 클립」(작업자 b/) — 받침 위 왼쪽에 안전핀 판(뒤판 앞에 철사 한 줄이 휘어 핀이 됨),
// 오른쪽 뒤에 클립 해 카드 셋, 가운데에 줄 쳐진 종이, 앞에 연필 한 자루.
// 체험: 칸 셋(안전핀·연필·클립)을 고른다. 안전핀 = ① 철사를 휘어 핀 만들기(용수철 고리·걸쇠가 생김) ② 핀을 열어 천에 꽂기 ③ 핀 끝을 걸쇠에 끼워 잠그기.
// 실패: 차례 건너뛰기 · 핀 끝을 걸쇠 밖에 두기(끝이 드러남, 붉은 고리 — N1-094). 연필 = 양쪽 끝 깎기, 지우개를 안 깎고 줄 지우기는 실패(N1-100).
// 클립 = 카드 셋을 해 차례로 놓기(틀리면 N1-142·144). 시범 보기는 안전핀. 글은 data.ts 의 SMALL·BX.small. 검증 훅 window.__srB.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, rigid, row, rng, clamp01, canvasTex, focusFit, B_COLOR } from '../common';
import { BX, SMALL, STATIONS, UI, fill } from '../data';
import { sixCard, type SixCardHandle } from '../../../../shared/sixCard';
import type { Slot } from '../zone';
import { frame, panelView, tagAt, box, cyl, stepButtons, Tweens, dropObj, speed } from './base';

const T = SMALL.cells.pin.exp;
const X = BX.small;
/** 핀 가운데(코일 중심) 자리 */
const OX = -0.7;
const OY = 0.28;
const OZ = -0.4;
const PR = 0.05;
const ARM = 0.45;
const WIRE_R = 0.011;
/** 천을 꿰는 자리(팔 위 x) */
const XW = 0.2;

function weaveZ(x: number): number {
  // 천 앞 → 뒤 → 앞(부드럽게)
  const a = clamp01((x - (XW - 0.07)) / 0.03);
  const b = clamp01((x - (XW + 0.04)) / 0.03);
  return 0.017 * (1 - 2 * (a * (1 - b)));
}

/** 핀 가운데 선(열린 각 theta, 천을 꿴 정도 weave) — 끝에서 끝까지 같은 길이로 골고루 나눈 점들 */
function pinLine(theta: number, weave: number, m: number): THREE.Vector3[] {
  const cs = Math.cos(theta);
  const sn = Math.sin(theta);
  const raw: THREE.Vector3[] = [];
  const n1 = 36;
  for (let i = 0; i <= n1; i++) {
    const x = ARM * (1 - i / n1);
    raw.push(new THREE.Vector3(x * cs - PR * sn, x * sn + PR * cs, weaveZ(x) * weave));
  }
  const n2 = 56;
  for (let i = 1; i <= n2; i++) {
    const a = Math.PI / 2 + (i / n2) * 3 * Math.PI;
    raw.push(new THREE.Vector3(PR * Math.cos(a), PR * Math.sin(a), 0.03 * Math.sin((i / n2) * Math.PI)));
  }
  const n3 = 36;
  for (let i = 1; i <= n3; i++) raw.push(new THREE.Vector3(ARM * (i / n3), -PR, 0));
  const len: number[] = [0];
  for (let i = 1; i < raw.length; i++) len.push(len[i - 1]! + raw[i]!.distanceTo(raw[i - 1]!));
  const total = len[len.length - 1]!;
  const out: THREE.Vector3[] = [];
  let j = 1;
  for (let i = 0; i <= m; i++) {
    const d = (total * i) / m;
    while (j < raw.length - 1 && len[j]! < d) j++;
    const t = (d - len[j - 1]!) / Math.max(1e-6, len[j]! - len[j - 1]!);
    out.push(raw[j - 1]!.clone().lerp(raw[j]!, clamp01(t)));
  }
  return out;
}
const WIRE_LEN = (() => {
  const p = pinLine(0, 0, 200);
  let s = 0;
  for (let i = 1; i < p.length; i++) s += p[i]!.distanceTo(p[i - 1]!);
  return s;
})();
const SEG = 90;

/** 카드 앞면 그림(해 + 모양) */
function cardTex(kind: 0 | 1 | 2): THREE.CanvasTexture {
  return canvasTex(256, 340, (g) => {
    g.fillStyle = '#f3ead6';
    g.fillRect(0, 0, 256, 340);
    g.strokeStyle = '#c99a2e';
    g.lineWidth = 8;
    g.strokeRect(6, 6, 244, 328);
    g.fillStyle = '#4a3418';
    g.textAlign = 'center';
    g.font = 'bold 54px sans-serif';
    const [big, sub] = X.clip.faces[kind]!;
    g.fillText(big, 128, 90);
    g.font = 'bold 34px sans-serif';
    g.fillText(sub, 128, 140);
    g.strokeStyle = '#555b61';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    if (kind === 0) {
      // 철사를 감아 만든 집게(감은 꼴)
      g.moveTo(70, 270);
      g.lineTo(70, 190);
      g.bezierCurveTo(70, 160, 130, 160, 130, 190);
      g.bezierCurveTo(130, 220, 90, 220, 90, 195);
      g.moveTo(128, 200);
      g.lineTo(186, 270);
    } else if (kind === 1) {
      g.moveTo(80, 270);
      g.lineTo(80, 180);
      g.lineTo(170, 180);
      g.lineTo(170, 250);
      g.lineTo(110, 250);
      g.lineTo(110, 215);
    } else {
      g.moveTo(90, 270);
      g.lineTo(90, 185);
      g.arc(125, 185, 35, Math.PI, 0);
      g.lineTo(160, 255);
      g.arc(140, 255, 20, 0, Math.PI);
      g.lineTo(120, 205);
    }
    g.stroke();
  });
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  // 제목이 길어(1.8 m쯤) 뒤판 위 왼쪽에 둔다 — 체험 창에 가리지 않게
  const f = frame(c, s, SMALL.title, 0.84, -0.42, OZ - 0.06);
  const g = f.g;
  const M = c.M;
  const P = c.P;
  const marker = new Marker(0.07);
  const tw = new Tweens();

  // ───────── 정적: 뒤판 · 줄 친 종이 · 카드 자리 ─────────
  const st = new THREE.Group();
  g.add(st);
  st.add(box(M.woodDark, [1.56, 0.7, 0.03], [-0.5, 0.35, OZ - 0.06]));
  st.add(box(M.wood, [1.6, 0.04, 0.12], [-0.5, 0.02, OZ - 0.02]));
  st.add(box(M.paper, [0.72, 0.012, 0.3], [0.82, 0.006, 0.25]));
  for (let i = 0; i < 9; i++) st.add(box(M.dark, [0.68, 0.004, 0.006], [0.82, 0.014, 0.12 + i * 0.03]));
  for (let i = 0; i < 3; i++) st.add(box(M.dark, [0.27, 0.004, 0.35], [0.55 + i * 0.3, 0.002, -0.28]));
  rigid([st]);
  const patch = box(M.paper, [0.2, 0.007, 0.2], [0.9, 0.0155, 0.25]);
  patch.visible = false;
  g.add(patch);

  // ───────── 안전핀 ─────────
  const wire = new THREE.Mesh(new THREE.BufferGeometry(), M.steel);
  wire.position.set(OX, OY, OZ);
  g.add(wire);
  const claspG = new THREE.Group();
  claspG.position.set(OX + ARM - 0.02, OY - PR, OZ);
  claspG.add(box(M.brass, [0.09, 0.014, 0.06], [0.0, -0.005, 0]));
  claspG.add(box(M.brass, [0.014, 0.17, 0.06], [0.038, 0.075, 0]));
  claspG.add(box(M.brass, [0.07, 0.17, 0.012], [0.0, 0.075, 0.024]));
  claspG.add(box(M.brass, [0.07, 0.17, 0.012], [0.0, 0.075, -0.024]));
  rigid([claspG]);
  g.add(claspG);
  const cloth = box(M.clothBlue, [0.22, 0.17, 0.012], [0, 0, 0]);
  g.add(cloth);
  let pinK = 0;
  let theta = 0;
  let pinned = 0;
  let pinStage = 0;
  let tipOut = false;
  const drawPin = (): void => {
    const q = pinLine(theta, pinned, SEG);
    const pts = q.map((p, i) => {
      const sx = 0.22 - WIRE_LEN / 2 + (WIRE_LEN * i) / SEG;
      return new THREE.Vector3(sx + (p.x - sx) * pinK, p.y * pinK, p.z * pinK);
    });
    wire.geometry.dispose();
    wire.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, WIRE_R, 6, false);
    claspG.visible = pinK > 0.9;
    claspG.scale.setScalar(Math.max(0.01, clamp01((pinK - 0.9) / 0.1)));
    // 천: 꿰기 전에는 팔 위에 떠 있고, 꿴 뒤에는 팔을 따라 움직인다
    const cs = Math.cos(theta);
    const sn = Math.sin(theta);
    const ax = XW * cs - PR * sn;
    const ay = XW * sn + PR * cs;
    cloth.position.set(OX + ax, OY + ay + (1 - pinned) * 0.3 + 0.0, OZ);
    cloth.rotation.z = theta * pinned;
  };
  const tipPos = (): [number, number, number] => [OX + ARM * Math.cos(theta) - PR * Math.sin(theta), OY + ARM * Math.sin(theta) + PR * Math.cos(theta) + 0.03, OZ + 0.03];

  // ───────── 연필 ─────────
  const pen = new THREE.Group();
  pen.position.set(0.82, 0.04, 0.6);
  g.add(pen);
  const penBody = new THREE.Group();
  // N1-098 「연필 한쪽 끝에 홈을 파고 그 안에 고무 지우개를 넣었다」 — 쇠 테로 잇지 않고 나무 속에 든 꼴로 그린다
  penBody.add(cyl(M.note, 0.03, 0.42, [-0.01, 0, 0], 'x', 6));
  rigid([penBody]);
  pen.add(penBody);
  const leadStub = new THREE.Group();
  leadStub.add(cyl(M.woodLight, 0.03, 0.04, [-0.24, 0, 0], 'x', 6));
  leadStub.add(cyl(M.dark, 0.011, 0.045, [-0.246, 0, 0], 'x', 8));
  rigid([leadStub]);
  pen.add(leadStub);
  const leadCone = new THREE.Group();
  {
    const w = new THREE.ConeGeometry(0.03, 0.1, 6);
    w.rotateZ(Math.PI / 2);
    const wood = new THREE.Mesh(w, M.woodLight);
    wood.position.set(-0.05, 0, 0);
    const l = new THREE.ConeGeometry(0.011, 0.05, 8);
    l.rotateZ(Math.PI / 2);
    const lead = new THREE.Mesh(l, M.dark);
    lead.position.set(-0.1, 0, 0);
    leadCone.add(wood, lead);
    rigid([leadCone]);
    leadCone.position.x = -0.22;
  }
  leadCone.visible = false;
  pen.add(leadCone);
  const eraStub = new THREE.Group();
  eraStub.add(cyl(M.woodLight, 0.03, 0.04, [0.22, 0, 0], 'x', 6));
  eraStub.add(cyl(M.red, 0.018, 0.045, [0.226, 0, 0], 'x', 12));
  rigid([eraStub]);
  pen.add(eraStub);
  const eraCone = new THREE.Group();
  {
    // 깎은 나무(잘린 원뿔) 끝으로 지우개가 뾰족하게 나옴
    const w = new THREE.CylinderGeometry(0.018, 0.03, 0.05, 6);
    w.rotateZ(-Math.PI / 2);
    const wood = new THREE.Mesh(w, M.woodLight);
    wood.position.set(0.025, 0, 0);
    const e = new THREE.ConeGeometry(0.018, 0.06, 12);
    e.rotateZ(-Math.PI / 2);
    const tip = new THREE.Mesh(e, M.red);
    tip.position.set(0.08, 0, 0);
    eraCone.add(wood, tip);
    rigid([eraCone]);
    eraCone.position.x = 0.2;
    eraCone.visible = false;
  }
  pen.add(eraCone);
  let sharpL = false;
  let sharpE = false;
  let erased = false;

  // ───────── 클립 카드 ─────────
  const cardMats = [0, 1, 2].map((i) => P.get(`sr:b:card${i}`, () => new THREE.MeshStandardMaterial({ map: cardTex(i as 0 | 1 | 2), roughness: 0.7 })));
  const cards = cardMats.map((m) => new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.014), m));
  const cardHome = (k: number): THREE.Vector3 => new THREE.Vector3(0.55 + k * 0.3, 0.18, -0.62);
  /** 카드 번호(0 = 1867, 1 = 1901, 2 = 오늘날)가 뒤판 앞 줄에 놓인 자리 */
  let slotOf: number[] = [0, 1, 2];
  const slotPos = (k: number): THREE.Vector3 => new THREE.Vector3(0.55 + k * 0.3, 0.18, -0.28);
  for (const m of cards) g.add(m);
  let placed: number[] = [];

  // ───────── 이름표 ─────────
  tagAt(tags, f, s, SMALL.cells.pin.labels.coil, [OX - 0.08, OY - 0.2, OZ + 0.04]);
  tagAt(tags, f, s, SMALL.cells.pin.labels.pin, [OX + 0.22, OY - 0.2, OZ + 0.04]);
  tagAt(tags, f, s, SMALL.cells.pin.labels.clasp, [OX + 0.47, OY - 0.2, OZ + 0.04]);
  tagAt(tags, f, s, SMALL.cells.pencil.labels.lead, [0.47, 0.045, 0.75]);
  tagAt(tags, f, s, SMALL.cells.pencil.labels.body, [0.76, 0.045, 0.75]);
  tagAt(tags, f, s, SMALL.cells.pencil.labels.groove, [0.99, 0.045, 0.75]);
  tagAt(tags, f, s, SMALL.cells.pencil.labels.eraser, [1.18, 0.045, 0.75]);
  // 클립 카드의 이름은 카드 앞면에 그려져 있다
  tagAt(tags, f, s, X.models, [-0.45, 0.045, 0.2]);

  // ───────── 상태·창 ─────────
  let easy = true;
  let demo = false;
  let tab = 0;
  let xctx: ExperienceCtx | null = null;
  let ui: { res: ResultLine; steps: ReturnType<typeof stepButtons>; secs: HTMLElement[]; seg: { set(i: number): void }; six: HTMLElement; count: HTMLElement; clipBtns: HTMLButtonElement[]; penBtns: HTMLButtonElement[] } | null = null;
  let sixH: SixCardHandle | null = null;
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => {
    ui?.res.set(k, t);
  };
  const paint = (): void => {
    if (!ui) return;
    ui.steps.mark(pinStage >= 3 ? -1 : pinStage, [pinStage > 0, pinStage > 1, pinStage > 2], easy && !demo && tab === 0);
    ui.count.textContent = fill(X.clip.left, { 수: placed.length });
  };
  const cellViews = (): { pos: [number, number, number]; target: [number, number, number] }[] => [
    panelView(f, 1.7, 0.85, 0.28, -0.5),
    panelView(f, 1.5, 0.95, 0.03, 0.8),
    panelView(f, 1.6, 1.0, 0.02, 0.8)
  ];
  const showTab = (i: number, moveCam = true): void => {
    tab = i;
    marker.hide();
    ui?.secs.forEach((e, k) => (e.style.display = k === i ? '' : 'none'));
    ui?.seg.set(i);
    if (ui) {
      const cells = [SMALL.cells.pin, SMALL.cells.pencil, SMALL.cells.clip];
      ui.six.replaceChildren();
      sixH = sixCard(ui.six, cells[i]!.six, { mode: 'tabs', color: B_COLOR });
      const e = [T.how, SMALL.cells.pencil.exp.how, SMALL.cells.clip.exp.how][i]!;
      say('info', e);
    }
    if (moveCam && xctx) focusFit(xctx, cellViews()[i]!, 0.8);
    paint();
  };

  // ───────── 안전핀 단계 ─────────
  const pinStep = (i: number): void => {
    if (tw.busy) return;
    marker.hide();
    if (pinStage >= 3) return say('info', BX.again);
    if (i !== pinStage) return say('bad', fill(BX.order, { 단계: X.pin.names[pinStage]! }));
    if (i === 0) {
      tw.add(1.6, (k) => {
        pinK = k;
        drawPin();
      }, () => {
        pinStage = 1;
        say('info', X.pin.made);
        paint();
      });
    } else if (i === 1) {
      tw.add(0.7, (k) => {
        theta = k * 0.5;
        drawPin();
      });
      tw.add(0.7, (k) => {
        pinned = k;
        drawPin();
      }, () => {
        pinStage = 2;
        tipOut = false;
        say('info', X.pin.open);
        paint();
      });
    } else {
      tw.add(0.9, (k) => {
        theta = (tipOut ? 0.22 : 0.5) * (1 - k);
        drawPin();
      }, () => {
        pinStage = 3;
        tipOut = false;
        say('ok', demo ? X.pin.demoDone : T.ok);
        demo = false;
        paint();
      });
    }
  };
  const pinLeave = (): void => {
    if (tw.busy) return;
    marker.hide();
    if (pinStage !== 2) return say('bad', fill(BX.order, { 단계: X.pin.names[Math.min(pinStage, 2)]! }));
    const from = theta;
    tw.add(0.7, (k) => {
      theta = from + (0.22 - from) * k;
      drawPin();
    }, () => {
      tipOut = true;
      marker.at(g, tipPos());
      say('bad', T.fail);
    });
  };

  // ───────── 연필 ─────────
  const penSharp = (end: 'l' | 'e'): void => {
    if (tw.busy) return;
    marker.hide();
    if (end === 'l') {
      if (sharpL) return;
      leadCone.visible = true;
      leadCone.scale.set(0.01, 1, 1);
      leadStub.visible = false;
      tw.add(0.5, (k) => leadCone.scale.set(Math.max(0.01, k), 1, 1), () => {
        sharpL = true;
        say(sharpE ? 'ok' : 'info', sharpE ? SMALL.cells.pencil.exp.ok : X.pencil.leadDone);
        paint();
      });
    } else {
      if (sharpE) return;
      eraCone.visible = true;
      eraCone.scale.set(0.01, 1, 1);
      eraStub.visible = false;
      tw.add(0.5, (k) => eraCone.scale.set(Math.max(0.01, k), 1, 1), () => {
        sharpE = true;
        say(sharpL ? 'ok' : 'info', sharpL ? SMALL.cells.pencil.exp.ok : X.pencil.eraserDone);
        paint();
      });
    }
  };
  const penErase = (): void => {
    if (tw.busy) return;
    marker.hide();
    if (!sharpE) {
      marker.at(g, [1.03, 0.1, 0.62]);
      return say('bad', SMALL.cells.pencil.exp.fail);
    }
    // 뾰족한 지우개 끝이 줄 사이로 가서 지운다
    const from = pen.position.clone();
    const to = new THREE.Vector3(0.82, 0.07, 0.34);
    tw.add(0.6, (k) => pen.position.lerpVectors(from, to, k));
    tw.add(0.5, (k) => {
      pen.position.x = 0.82 + Math.sin(k * 6 * Math.PI) * 0.03;
    }, () => {
      patch.visible = true;
      erased = true;
      say('ok', X.pencil.erased);
    });
    tw.add(0.5, (k) => pen.position.lerpVectors(to, from, k));
  };

  // ───────── 클립 카드 ─────────
  const clipOrder: number[] = [0, 1, 2];
  const shuffleClip = (seed: number): void => {
    const r = rng(seed);
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [clipOrder[i], clipOrder[j]] = [clipOrder[j]!, clipOrder[i]!];
    }
    if (clipOrder[0] === 0 && clipOrder[1] === 1) [clipOrder[0], clipOrder[2]] = [clipOrder[2]!, clipOrder[0]!];
    // clipOrder[k] = 뒤줄 k 번째 자리에 서 있는 카드 번호
    slotOf = [0, 0, 0];
    clipOrder.forEach((card, k) => (slotOf[card] = k));
    cards.forEach((m, card) => m.position.copy(cardHome(slotOf[card]!)));
  };
  const clipPick = (card: number): void => {
    if (tw.busy || placed.includes(card)) return;
    const idx = placed.length;
    placed.push(card);
    const from = cards[card]!.position.clone();
    const to = slotPos(idx);
    tw.add(0.7, (k) => {
      cards[card]!.position.lerpVectors(from, to, k);
      cards[card]!.position.y += Math.sin(k * Math.PI) * 0.12;
    }, () => {
      paint();
      if (placed.length < 3) return say('info', fill(X.clip.left, { 수: placed.length }));
      if (placed[0] === 0 && placed[1] === 1 && placed[2] === 2) return say('ok', SMALL.cells.clip.exp.ok);
      // 틀림 → 카드가 제자리로
      marker.at(g, [0.85, 0.2, -0.28]);
      say('bad', SMALL.cells.clip.exp.fail);
      const back = placed.slice();
      placed = [];
      back.forEach((cd, n) => {
        const a = cards[cd]!.position.clone();
        const b = cardHome(slotOf[cd]!);
        tw.add(n === 0 ? 1.1 : 0.01, (k) => cards[cd]!.position.lerpVectors(a, b, k), n === 2 ? () => (marker.hide(), paint()) : undefined);
      });
    });
    paint();
  };

  // ───────── 처음부터 · 시범 ─────────
  const resetAll = (): void => {
    tw.clear();
    demo = false;
    marker.hide();
    pinK = 0;
    theta = 0;
    pinned = 0;
    pinStage = 0;
    tipOut = false;
    drawPin();
    sharpL = false;
    sharpE = false;
    erased = false;
    leadCone.visible = false;
    leadStub.visible = true;
    eraCone.visible = false;
    eraStub.visible = true;
    patch.visible = false;
    pen.position.set(0.82, 0.04, 0.6);
    placed = [];
    shuffleClip(7 + Math.floor(Math.random() * 40));
    ui?.res.set('info', [T.how, SMALL.cells.pencil.exp.how, SMALL.cells.clip.exp.how][tab]!);
    paint();
  };
  let demoTimer = -1;
  let demoK = 0;
  const startDemo = (): void => {
    resetAll();
    showTab(0);
    demo = true;
    demoK = 0;
    say('info', X.pin.demo);
    demoTimer = 0.6;
  };
  const demoTick = (): void => {
    if (!demo) return;
    if (tw.busy) {
      demoTimer = 0.2;
      return;
    }
    if (demoK < 3) {
      pinStep(demoK++);
      demoTimer = 0.5;
    }
  };

  // ───────── 체험 창 ─────────
  const view = panelView(f, 1.8, 0.9, 0.28, -0.45);
  const exp = new Exp({
    title: SMALL.title,
    line: SMALL.line,
    desc: SMALL.desc,
    view,
    orbit: [0.9, 4],
    build: (x: ExperienceCtx, p) => {
      xctx = x;
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      const seg = p.choices(X.tabs, (i) => showTab(i));
      const res = resultLine(p.body);
      // 칸 1: 안전핀
      const secPin = el('div');
      const steps = stepButtons(secPin, X.pin.steps, (i) => {
        if (!demo) pinStep(i);
      });
      row(secPin, [[X.pin.leave, () => !demo && pinLeave()]]);
      // 칸 2: 연필
      const secPen = el('div');
      const penBtns = row(secPen, [
        [X.pencil.lead, () => !demo && penSharp('l')],
        [X.pencil.eraser, () => !demo && penSharp('e')],
        [X.pencil.erase, () => !demo && penErase()]
      ]);
      // 칸 3: 클립
      const secClip = el('div');
      const count = el('p', 'sr-count');
      secClip.appendChild(count);
      const order = [0, 1, 2].sort((a, b) => ((a * 7 + 3) % 5) - ((b * 7 + 3) % 5));
      const clipBtns: HTMLButtonElement[] = [];
      const cw = el('div', 'sr-col');
      for (const k of order) {
        const b = el('button', 'mk-btn', X.clip.cards[k]!);
        b.type = 'button';
        b.addEventListener('click', () => !demo && clipPick(k));
        cw.appendChild(b);
        clipBtns.push(b);
      }
      secClip.appendChild(cw);
      p.body.append(secPin, secPen, secClip);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      const six = el('div');
      ui = { res, steps, secs: [secPin, secPen, secClip], seg, six, count, clipBtns, penBtns };
      resetAll();
      showTab(0, false);
      setHook('__srB', hook);
    },
    after: (_x, p) => {
      if (ui) p.body.appendChild(ui.six);
      const t = STATIONS[SMALL.id];
      infoInto(p, { ...t, six: undefined }, B_COLOR);
    },
    exit: () => {
      resetAll();
      ui = null;
      xctx = null;
      sixH = null;
      setHook('__srB', null);
    }
  });
  const hook = {
    get fast() {
      return speed.v;
    },
    set fast(v: number) {
      speed.v = v;
    },
    tab: (i: number) => showTab(i),
    step: (i: number) => pinStep(i),
    leave: () => pinLeave(),
    sharp: (e: string) => penSharp(e === 'e' ? 'e' : 'l'),
    erase: () => penErase(),
    card: (i: number) => clipPick(i),
    demo: () => startDemo(),
    state: () => ({ id: SMALL.id, tab, easy, demo, pinStage, tipOut, theta: +theta.toFixed(2), sharpL, sharpE, erased, placed: placed.join(','), busy: tw.busy, marker: marker.mesh.visible, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '', six: sixH?.current() ?? '' })
  };
  c.kit.station({ id: SMALL.id, title: SMALL.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[SMALL.id].desc });
  resetAll();

  return {
    update(dt0, t) {
      const dt = dt0 * speed.v;
      tw.update(dt);
      marker.update(t);
      if (demoTimer >= 0) {
        demoTimer -= dt;
        if (demoTimer < 0) demoTick();
      }
    },
    dispose() {
      setHook('__srB', null);
      dropObj(wire);
    }
  };
}
