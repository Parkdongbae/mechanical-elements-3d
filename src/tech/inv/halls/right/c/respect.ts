// right-respect 「생각해 보기: 남의 권리를 지켜요」 — 왼쪽 「인터넷 화면」 판(지어낸 화면: 그림 한 장 + 그린 사람 줄), 오른쪽 열쇠 구멍 판과 받침 기둥 위 열쇠, 앞쪽 질문 카드 세 장.
// ㄱ 인터넷에서 찾은 그림: 셋 중 하나를 고른다. 「만든 사람의 저작권이 있는지 생각해요」면 화면에 「만든 사람의 저작권」 열쇠 표시가 뜨고 열쇠가 구멍에 들어가 돈다.
//    「그대로 써요」·「이름만 지워요」는 열쇠가 반짝이며 까닭 글(aWrong·aWrongName). 이름을 지우면 화면의 그린 사람 줄이 지워져도 열쇠 표시는 그대로.
// ㄴ 함께 생각해 볼 것: 답을 정하지 않은 질문 셋(N2-096~098). 카드를 열면 3D 카드가 들리고, 적은 생각은 이 기기에만 남는다.
// 판정 20: 직무발명은 넣지 않는다. 글은 data.ts 의 RESPECT.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type Result, Exp, Board, Timeline, el, resultLine, tabs, row, noteRow, tagPill, thoughtBox, infoInto, setHook, frame, frontView, frontPos, world, toStatic, addStation, box, cyl, rigid, ease, fastK, colorMat, C_COLOR } from '../common';
import { RESPECT, STATIONS, TAGS, UI } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';

const T = RESPECT.exp;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, RESPECT.title, 1.45);
  const g = f.g;
  const M = c.M;
  const L = RESPECT.labels;

  // ── 정적: 화면 틀, 열쇠 구멍 판, 열쇠 받침 기둥 ──
  const sx = -0.38;
  const sy = 0.52;
  const sz = -0.32;
  const SW = 1.16;
  const SH = 0.76;
  const hx = 0.78;
  const hy = 0.34;
  const hz = -0.22;
  toStatic(
    c,
    f,
    box(M.ink, [SW + 0.06, SH + 0.06, 0.04], [sx, sy, sz - 0.025]),
    box(M.ink, [0.07, 0.14, 0.05], [sx, 0.07, sz - 0.03]),
    box(M.ink, [0.36, 0.02, 0.2], [sx, 0.01, sz - 0.02]),
    box(M.woodDark, [0.34, 0.5, 0.06], [hx, hy, hz]),
    box(M.wood, [0.42, 0.06, 0.16], [hx, 0.03, hz]),
    cyl(M.ink, 0.035, 0.012, [hx, hy + 0.04, hz + 0.031], 'z', 18),
    box(M.ink, [0.03, 0.08, 0.012], [hx, hy - 0.01, hz + 0.031]),
    cyl(M.steel, 0.018, 0.24, [hx, 0.12, 0.28], 'y', 10),
    cyl(M.steel, 0.07, 0.02, [hx, 0.01, 0.28], 'y', 16)
  );
  tags.add(L.web, world(f, [sx, 1.02, sz]), { yaw: s.yaw, color: C_COLOR });
  tags.add(L.hole, world(f, [hx, 0.7, hz]), { yaw: s.yaw, color: C_COLOR });
  tags.add(L.key, world(f, [hx - 0.06, 0.07, 0.5]), { yaw: s.yaw, color: C_COLOR });

  // ── 열쇠(함께 움직이는 묶음, 한 메시) ──
  const keyMat = colorMat(c, 0xd9a441, 0.35, 0.75);
  const key = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 10, 24), keyMat);
  ring.position.set(0, 0, 0.03);
  const shaft = box(keyMat, [0.018, 0.018, 0.2], [0, 0, -0.08]);
  const t1 = box(keyMat, [0.01, 0.035, 0.022], [0, -0.022, -0.15]);
  const t2 = box(keyMat, [0.01, 0.025, 0.018], [0, -0.018, -0.11]);
  key.add(ring, shaft, t1, t2);
  rigid([key]);
  const REST = new THREE.Vector3(hx, 0.28, 0.3);
  const IN = new THREE.Vector3(hx, hy + 0.04, hz + 0.165);
  key.position.copy(REST);
  g.add(key);

  // ── 질문 카드 셋(앞쪽) ──
  const cardMats = [M.folderBlue, M.folderRed, M.folderGreen];
  const qCards = cardMats.map((m, i) => {
    const cm = box(m, [0.26, 0.17, 0.012], [-0.82 + i * 0.32, 0.09, 0.42]);
    cm.rotation.x = -0.35;
    g.add(cm);
    return cm;
  });

  // ── 상태 ──
  let chosen = -1;
  let badge = false;
  let nameGone = false;
  let hand = -1; // 0..1 손이 그림으로 가는 중
  let insertK = 0; // 0 받침 → 1 구멍 → 2 돌림
  let insertTo = 0;
  let blink = 0;
  let openQ = -1;
  const lift = [0, 0, 0];

  // ── 인터넷 화면 판 ──
  const screen = new Board(1024, 672, SW, SH, (x, w, h) => drawScreen(x, w, h));
  screen.mesh.position.set(sx, sy, sz);
  g.add(screen.mesh);
  function drawScreen(x: CanvasRenderingContext2D, w: number, h: number): void {
    x.fillStyle = '#f3f4f8';
    x.fillRect(0, 0, w, h);
    // 창 머리(점 셋 + 빈 주소 칸)
    x.fillStyle = '#d9dce6';
    x.fillRect(0, 0, w, 56);
    ['#e06a5a', '#e0b44a', '#5ab87a'].forEach((col, i) => {
      x.fillStyle = col;
      x.beginPath();
      x.arc(30 + i * 30, 28, 9, 0, Math.PI * 2);
      x.fill();
    });
    x.fillStyle = '#ffffff';
    roundRect(x, 140, 14, w - 300, 28, 14);
    x.fill();
    x.fillStyle = '#7a7f95';
    x.font = `700 20px ${FONT}`;
    x.textBaseline = 'middle';
    x.textAlign = 'right';
    x.fillText(TAGS.madeScreen, w - 18, 28);
    x.textAlign = 'left';
    // 그림(하늘·해·언덕·나무)
    const px = 40;
    const py = 80;
    const pw = 560;
    const ph = 420;
    const sky = x.createLinearGradient(0, py, 0, py + ph);
    sky.addColorStop(0, '#8fc6ee');
    sky.addColorStop(1, '#e8f4fb');
    x.fillStyle = sky;
    x.fillRect(px, py, pw, ph);
    x.fillStyle = '#f2c14e';
    x.beginPath();
    x.arc(px + 440, py + 90, 48, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#7cbf6a';
    x.beginPath();
    x.moveTo(px, py + ph);
    x.quadraticCurveTo(px + 160, py + 220, px + 330, py + ph);
    x.fill();
    x.fillStyle = '#5aa25a';
    x.beginPath();
    x.moveTo(px + 200, py + ph);
    x.quadraticCurveTo(px + 420, py + 250, px + pw, py + 330);
    x.lineTo(px + pw, py + ph);
    x.fill();
    x.fillStyle = '#7a5230';
    x.fillRect(px + 120, py + 250, 18, 90);
    x.fillStyle = '#3f8f4a';
    x.beginPath();
    x.arc(px + 129, py + 240, 50, 0, Math.PI * 2);
    x.fill();
    // 그린 사람 줄
    x.fillStyle = '#333a55';
    x.font = `800 28px ${FONT}`;
    x.fillText('그린 사람: 가', px, py + ph + 40);
    if (nameGone) {
      x.fillStyle = '#f3f4f8';
      x.fillRect(px + 140, py + ph + 18, 60, 44);
      x.strokeStyle = '#d8432f';
      x.lineWidth = 4;
      x.beginPath();
      x.moveTo(px - 4, py + ph + 40);
      x.lineTo(px + 210, py + ph + 40);
      x.stroke();
    }
    // 오른쪽 글 칸(내용 없는 줄)
    x.fillStyle = '#c9cde0';
    for (let i = 0; i < 6; i++) x.fillRect(640, 100 + i * 44, i % 3 === 2 ? 220 : 330, 16);
    // 열쇠 표시
    if (badge) {
      const bxp = 640;
      const byp = 420;
      x.fillStyle = chosen === 1 || chosen < 0 ? '#fff4d6' : '#ffe1dc';
      roundRect(x, bxp, byp, 344, 110, 16);
      x.fill();
      x.strokeStyle = chosen === 1 || chosen < 0 ? '#d9a441' : '#d8432f';
      x.lineWidth = 5;
      x.stroke();
      // 열쇠 그림
      x.strokeStyle = '#b07a1e';
      x.lineWidth = 8;
      x.beginPath();
      x.arc(bxp + 50, byp + 55, 18, 0, Math.PI * 2);
      x.moveTo(bxp + 68, byp + 55);
      x.lineTo(bxp + 112, byp + 55);
      x.moveTo(bxp + 100, byp + 55);
      x.lineTo(bxp + 100, byp + 72);
      x.stroke();
      x.fillStyle = '#5a3a08';
      x.font = `800 26px ${FONT}`;
      x.fillText(T.keyTag, bxp + 126, byp + 55);
    }
    // 손(누르는 점)
    if (hand >= 0) {
      const k = Math.min(1, hand);
      const hx2 = 900 - (900 - (px + 300)) * k;
      const hy2 = 600 - (600 - (py + 200)) * k;
      x.fillStyle = 'rgba(91,111,214,.85)';
      x.beginPath();
      x.arc(hx2, hy2, 22, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = '#ffffff';
      x.lineWidth = 4;
      x.stroke();
    }
  }

  // ── 조작 ──
  const tl = new Timeline();
  let ui: { res: Result; choiceB: HTMLButtonElement[]; qWrap: HTMLElement[] } | null = null;
  const paint = (): void => {
    screen.redraw();
    if (!ui) return;
    ui.choiceB.forEach((b, i) => {
      b.classList.toggle('sel', i === chosen && i === T.ok);
      b.classList.toggle('bad', i === chosen && i !== T.ok);
    });
    ui.qWrap.forEach((w, i) => (w.style.display = i === openQ ? '' : 'none'));
  };
  const choose = (i: number): void => {
    if (!T.choices[i]) return;
    chosen = i;
    badge = true;
    hand = -1;
    if (i === T.ok) {
      nameGone = false;
      insertTo = 2;
      blink = 0;
      ui?.res.set('ok', T.aOk);
    } else {
      nameGone = i === 2;
      insertTo = 0;
      blink = 2.4;
      ui?.res.set('bad', i === 2 ? T.aWrongName : T.aWrong);
    }
    paint();
  };
  const resetA = (): void => {
    tl.cancel();
    chosen = -1;
    badge = false;
    nameGone = false;
    hand = -1;
    insertTo = 0;
    blink = 0;
    ui?.res.set('', '');
    paint();
  };
  const demo = (): void => {
    resetA();
    ui?.res.set('info', T.demo);
    hand = 0;
    tl.add(1.3, () => {
      badge = true;
      screen.redraw();
    });
    tl.add(1.0, () => choose(T.ok));
  };
  const open = (i: number): void => {
    openQ = openQ === i ? -1 : i;
    paint();
  };

  const view = frontView(f, 2.0, 1.2, 0.42);
  const exp = new Exp({
    title: RESPECT.title,
    line: RESPECT.line,
    desc: RESPECT.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      const [pa, pb] = tabs(p, T.tabs, () => {
        tl.cancel();
        hand = -1;
        paint();
      });
      // ㄱ
      pa.appendChild(el('p', '', T.aHow));
      const cw = el('div', 'ir-cards');
      const choiceB = T.choices.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => choose(i));
        cw.appendChild(b);
        return b;
      });
      pa.appendChild(cw);
      const res = resultLine(pa);
      pa.appendChild(el('p', 'ir-sec', T.why));
      thoughtBox(pa, 'respect-why', T.why, UI.saved, UI.save);
      row(pa, [
        [UI.demo, demo],
        [UI.reset, resetA]
      ]);
      const n = noteRow(pa, ['simple']);
      n.append(tagPill(TAGS.madeScreen), tagPill(`그린 사람 가: ${TAGS.made}`));
      // ㄴ
      pb.appendChild(el('p', '', T.bHow));
      pb.appendChild(el('p', 'ir-tip', TAGS.question));
      const qWrap: HTMLElement[] = [];
      T.qs.forEach((q, i) => {
        const box2 = el('div', 'ir-q');
        const head = el('button', 'mk-btn', `${i + 1}. ${q}`);
        head.type = 'button';
        head.style.width = '100%';
        head.style.textAlign = 'left';
        head.addEventListener('click', () => open(i));
        box2.appendChild(head);
        const inner = el('div');
        inner.appendChild(tagPill(T.mine));
        thoughtBox(inner, `respect-q${i + 1}`, UI.write, UI.saved, UI.save);
        box2.appendChild(inner);
        qWrap.push(inner);
        pb.appendChild(box2);
      });
      ui = { res, choiceB, qWrap };
      openQ = -1;
      resetA();
      setHook(RESPECT.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[RESPECT.id]),
    exit: () => {
      tl.cancel();
      ui = null;
      openQ = -1;
      setHook(RESPECT.id, null);
    }
  });
  const hook = {
    state: () => ({ id: RESPECT.id, chosen, badge, nameGone, insert: +insertK.toFixed(2), blink: blink > 0, openQ, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' }),
    choose: (i: number) => choose(Number(i)),
    open: (i: number) => open(Number(i)),
    demo,
    resetA
  };
  addStation(c, { id: RESPECT.id, title: RESPECT.title, pos: frontPos(f, 1.3), exp, desc: RESPECT.desc, bubbleY: f.top + 1.55 });

  const tmp = new THREE.Vector3();
  return {
    update(dt0, t) {
      const dt = dt0 * fastK();
      tl.update(dt);
      // 손이 그림으로
      if (hand >= 0 && hand < 1) {
        hand = Math.min(1, hand + dt / 1.1);
        screen.redraw();
      }
      // 열쇠: 0 받침 → 1 구멍 → 2 돌림
      const step = dt / 0.8;
      if (insertK < insertTo) insertK = Math.min(insertTo, insertK + step);
      else if (insertK > insertTo) insertK = Math.max(insertTo, insertK - step * 1.5);
      const a = Math.min(1, insertK);
      const e = a * a * (3 - 2 * a);
      tmp.lerpVectors(REST, IN, e);
      tmp.y += Math.sin(Math.PI * e) * 0.08;
      key.position.copy(tmp);
      key.rotation.z = Math.max(0, insertK - 1) * (Math.PI / 2);
      // 반짝임
      if (blink > 0) blink = Math.max(0, blink - dt);
      keyMat.emissive.setHex(0xffb020);
      keyMat.emissiveIntensity = blink > 0 ? 0.5 + 0.5 * Math.sin(t * 12) : insertK >= 2 ? 0.35 : 0;
      // 질문 카드 들기
      qCards.forEach((m, i) => {
        lift[i] = ease(lift[i]!, i === openQ ? 1 : 0, dt);
        m.position.y = 0.09 + lift[i]! * 0.14;
        m.rotation.x = -0.35 + lift[i]! * 0.35;
      });
    },
    dispose() {
      setHook(RESPECT.id, null);
      screen.tex.dispose();
      keyMat.dispose();
    }
  };
}
