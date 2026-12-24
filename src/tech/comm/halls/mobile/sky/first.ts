// mobile-sat-first 첫 통신 위성들과 텔스타(기둥 묶음: 누가·언제 · 어디에 처음 썼나).
// 받침 위: 에코 1호(거울빛 풍선) · 텔스타 1호(태양 전지로 덮인 공) · 신컴 2호 · 얼리 버드(태양 전지 원통)를 한 줄로 — 크기는 실제와 달라요,
// 부품 이름표 없이 위성 이름과 해만. 뒤판: 「텔스타 1호가 대서양 위를 지날 때」 그림판 — 지구 위 지상국 셋, 길쭉한 낮은 궤도의 위성,
// 세 지상국이 모두 지평선 위로 볼 때만 선이 이어짐(그림에서 계산, 값 표: 한 번에 약 18분). 「방송 보내기」로 방송 카드 셋을 보낸다(카드는 연습용).

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  addStation,
  statusLine,
  light,
  boxPlinth,
  Board,
  skyBack,
  SKY_INK,
  levelChoice,
  Demo,
  addNote,
  hangPhoto,
  panelPhotos,
  testHook,
  localToWorld,
  rod,
  B_COLOR,
  SIGNAL,
  ORBIT,
  OK_COLOR,
  BAD_COLOR
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

const S = TEXT.satFirst;
const SLOT = SLOTS['mobile-sat-first']!;
const TOP = 0.82;
/** 위상 φ(0~1)의 흐름: 화면에 보이는 몫 [0.4, 0.6] 은 4초, 나머지는 2.5초(실제보다 빠르게) */
const VIS_A = 0.4;
const VIS_B = 0.6;
const T_VIS = 5.5;
const T_HID = 2.5;
const CARDS = 3;
const CARD_SEC = 0.5;
/** 그림판(1000×620 캔버스) 위 지구 가운데·반지름, 궤도(길쭉한 원) 반지름 — 단순하게 그린 모형 */
const PW = 1000;
const PH = 620;
const E: [number, number] = [500, 1250];
const ER = 900;
const ORX = 1250;
const ORY = 1110;
/** 위성 자리(그림판 좌표). 위상 0.5 가 대서양 한가운데 위 */
const satAt = (phi: number): [number, number] => {
  const a = Math.PI / 2 - (phi - 0.5) * Math.PI * 2;
  return [E[0] + ORX * Math.cos(a), E[1] - ORY * Math.sin(a)];
};
const stAt = (ang: number): [number, number] => [E[0] + ER * Math.sin(ang), E[1] - ER * Math.cos(ang)];
/** 지상국 셋: 앤도버(서쪽) · 플뢰뫼르보두 · 군힐리 다운스(동쪽) */
const STATIONS = [stAt(-0.26), stAt(0.24), stAt(0.3)];
/** 지상국 s 에서 본 위성 p 의 올려본 각(라디안) — 0 보다 작으면 지평선 아래 */
const elev = (s: [number, number], p: [number, number]): number => {
  const nx = (s[0] - E[0]) / ER;
  const ny = (s[1] - E[1]) / ER;
  const vx = p[0] - s[0];
  const vy = p[1] - s[1];
  return Math.asin((vx * nx + vy * ny) / Math.hypot(vx, vy));
};
/** 세 지상국이 모두 지평선 위(3° 넘게)로 위성을 볼 때만 선이 이어진다 — 그 위상 구간을 그림에서 계산해 둔다 */
const MIN_EL = (3 * Math.PI) / 180;
const seesAll = (phi: number): boolean => STATIONS.every((s) => elev(s, satAt(phi)) > MIN_EL);
let WIN_A = 0.5;
let WIN_B = 0.5;
for (let p = VIS_A; p <= VIS_B; p += 0.0005) {
  if (!seesAll(p)) continue;
  if (WIN_A === 0.5 && WIN_B === 0.5) WIN_A = p;
  WIN_B = p;
}

export function buildFirst(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  boxPlinth(c, X, Z, 1.2, 0.5, TOP, yaw);
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = yaw;
  k.root.add(G);

  // ── 위성 넷(한 줄) — 크기는 실제와 달라요 ──
  const xs = [-0.82, -0.27, 0.27, 0.8];
  const posts = new THREE.Group();
  for (const x of xs) posts.add(rod([x, TOP, 0.1], [x, TOP + 0.3, 0.1], 0.012, c.M.alu, 6));
  const echo = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), c.M.mirror);
  echo.position.set(xs[0]!, TOP + 0.5, 0.1);
  const telstar = new THREE.Group();
  const tb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), c.M.solar);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.123, 0.123, 0.03, 24), c.M.alu);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), c.M.alu);
  ant.position.y = 0.15;
  telstar.add(tb, band, ant);
  telstar.position.set(xs[1]!, TOP + 0.45, 0.1);
  const drum = (r: number, h: number, x: number): THREE.Group => {
    const g = new THREE.Group();
    const side = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20, 1, true), c.M.solar);
    const caps = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.12, 20), c.M.alu);
    caps.position.y = h / 2;
    const caps2 = caps.clone();
    caps2.position.y = -h / 2;
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 6), c.M.alu);
    a.position.y = h / 2 + 0.04;
    g.add(side, caps, caps2, a);
    g.position.set(x, TOP + 0.38, 0.1);
    return g;
  };
  const syncom = drum(0.1, 0.13, xs[2]!);
  const bird = drum(0.1, 0.1, xs[3]!);
  G.add(posts, echo, telstar, syncom, bird);

  // ── 뒤판: 텔스타 그림판 ──
  let phi = 0.2;
  let sentN = 0;
  let sending = -1; // 보내는 중인 카드의 남은 시간(초), −1 = 쉬는 중
  let level: 0 | 1 = 0;
  let flash = 0;
  let flashBad = false;
  const linked = (): boolean => phi >= WIN_A && phi <= WIN_B;
  const satXY = (): [number, number] | null => (phi < VIS_A - 0.03 || phi > VIS_B + 0.03 ? null : satAt(phi));
  const stations = STATIONS;
  const board = new Board(PW, PH, 1.7, 1.05, (g, w, h) => {
    skyBack(g, w, h);
    // 지구(아래 호)
    g.fillStyle = '#1b4f7a';
    g.beginPath();
    g.arc(E[0], E[1], ER, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4f7a46';
    g.beginPath();
    g.arc(E[0], E[1], ER, -Math.PI / 2 - 0.62, -Math.PI / 2 - 0.22);
    g.lineTo(E[0], E[1]);
    g.fill();
    g.beginPath();
    g.arc(E[0], E[1], ER, -Math.PI / 2 + 0.22, -Math.PI / 2 + 0.6);
    g.lineTo(E[0], E[1]);
    g.fill();
    // 궤도(점선)
    g.setLineDash([12, 12]);
    g.strokeStyle = 'rgba(255,209,102,0.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(E[0], E[1], ORX, ORY, 0, Math.PI + 0.3, Math.PI * 2 - 0.3);
    g.stroke();
    g.setLineDash([]);
    // 지상국
    g.font = `800 22px ${FONT}`;
    g.textBaseline = 'top';
    stations.forEach(([x, y], i) => {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x, y, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = SKY_INK;
      g.textAlign = i === 0 ? 'left' : i === 1 ? 'right' : 'left';
      g.fillText(S.stations[i]!, x + (i === 1 ? -14 : 14), y + (i === 2 ? 14 : -30));
    });
    // 위성과 선
    const sp = satXY();
    if (sp) {
      if (linked()) {
        g.strokeStyle = css(sending >= 0 ? SIGNAL : OK_COLOR);
        g.lineWidth = sending >= 0 ? 6 : 3;
        g.beginPath();
        g.moveTo(stations[0]![0], stations[0]![1]);
        g.lineTo(sp[0], sp[1]);
        g.lineTo(stations[1]![0], stations[1]![1]);
        g.moveTo(sp[0], sp[1]);
        g.lineTo(stations[2]![0], stations[2]![1]);
        g.stroke();
      }
      g.fillStyle = css(ORBIT);
      g.beginPath();
      g.arc(sp[0], sp[1], 16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = SKY_INK;
      g.font = `800 24px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(S.sats[1]!.name, sp[0], sp[1] - 22);
    }
    // 위 띠
    g.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(g, 16, 16, w - 32, 60, 12);
    g.fill();
    g.fillStyle = SKY_INK;
    g.font = `900 30px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(S.boardTitle, 34, 46, w * 0.62);
    g.textAlign = 'right';
    g.fillStyle = css(linked() ? OK_COLOR : BAD_COLOR);
    g.fillText(linked() ? S.linked : S.unlinked, w - 34, 46);
    // 쉬움: 이어진 시간 막대
    if (level === 0) {
      const bx = 40;
      const by = h - 64;
      const bw = w - 80;
      g.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(g, bx, by, bw, 22, 10);
      g.fill();
      const wa = bx + ((WIN_A - VIS_A) / (VIS_B - VIS_A)) * bw;
      const wb = bx + ((WIN_B - VIS_A) / (VIS_B - VIS_A)) * bw;
      g.fillStyle = css(OK_COLOR);
      g.globalAlpha = 0.6;
      g.fillRect(wa, by, wb - wa, 22);
      g.globalAlpha = 1;
      const px = bx + Math.max(0, Math.min(1, (phi - VIS_A) / (VIS_B - VIS_A))) * bw;
      g.fillStyle = css(ORBIT);
      g.fillRect(px - 3, by - 6, 6, 34);
      g.fillStyle = SKY_INK;
      g.font = `700 20px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(S.window, (wa + wb) / 2, by - 6);
    }
    // 보낸 카드
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `800 24px ${FONT}`;
    for (let i = 0; i < CARDS; i++) {
      g.fillStyle = i < sentN ? css(OK_COLOR) : 'rgba(255,255,255,0.2)';
      roundRect(g, 40 + i * 76, 96, 64, 40, 8);
      g.fill();
    }
    if (flash > 0) {
      g.fillStyle = css(flashBad ? BAD_COLOR : OK_COLOR);
      g.globalAlpha = Math.min(0.35, flash);
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
  }, 0.8);
  board.mesh.position.set(...localToWorld(X, Z, yaw, 0, TOP + 1.35, -0.38));
  board.mesh.rotation.y = yaw;
  k.root.add(board.mesh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.11, 0.03), c.M.frame);
  back.position.set(...localToWorld(X, Z, yaw, 0, TOP + 1.35, -0.41));
  back.rotation.y = yaw;
  c.statics.add(back);
  for (const s of [-0.7, 0.7]) c.statics.add(rod(localToWorld(X, Z, yaw, s, TOP, -0.42), localToWorld(X, Z, yaw, s, TOP + 0.85, -0.42), 0.02, c.M.alu, 6));
  tags.add(S.tags.echo, localToWorld(X, Z, yaw, xs[0]!, TOP + 0.13, 0.42), { yaw, color: B_COLOR });
  tags.add(S.tags.telstar, localToWorld(X, Z, yaw, xs[1]!, TOP + 0.2, 0.36), { yaw, color: B_COLOR });
  tags.add(S.tags.syncom, localToWorld(X, Z, yaw, xs[2]!, TOP + 0.13, 0.42), { yaw, color: B_COLOR });
  tags.add(S.tags.bird, localToWorld(X, Z, yaw, xs[3]!, TOP + 0.2, 0.36), { yaw, color: B_COLOR });
  light(c, [X, ROOM_H - 0.4, Z + 2.8], [X, TOP + 0.6, Z], { intensity: 170, angle: 0.5, lens: 'cool', color: 0xe8f0ff });
  hangPhoto(c, S.id, [X - 2.2, 1.8, -11.86], 0, 0.8);

  // ── 체험 ──
  let status: Status | null = null;
  let countEl: HTMLElement | null = null;
  let levelUi: { set(i: number): void } | null = null;
  let demoBtn: HTMLButtonElement | null = null;
  const demo = new Demo();
  const paintCount = (): void => {
    if (countEl) countEl.textContent = S.sent(sentN, CARDS);
  };
  const press = (): void => {
    if (sentN >= CARDS || sending >= 0) return;
    if (!linked()) {
      flash = 0.6;
      flashBad = true;
      status?.set(S.notLinked, 'bad');
      return;
    }
    sending = CARD_SEC;
    status?.set(S.sending);
  };
  const reset = (): void => {
    sentN = 0;
    sending = -1;
    paintCount();
    status?.set(S.hint);
  };
  const startDemo = (): void => {
    reset();
    levelUi?.set(0);
    level = 0;
    phi = 0.3;
    // φ 0.3 → 0.4 는 감춘 몫(0.1 × T_HID / 0.8 …) — 이어지는 때에 맞춰 누름
    const toWin = ((VIS_A - 0.3) / (1 - (VIS_B - VIS_A))) * T_HID + ((WIN_A - VIS_A) / (VIS_B - VIS_A)) * T_VIS;
    demo.start([
      { at: 0.4, run: () => press() },
      { at: toWin + 0.1, run: () => press() },
      { at: toWin + 0.1 + CARD_SEC + 0.1, run: () => press() },
      { at: toWin + 0.1 + (CARD_SEC + 0.1) * 2, run: () => press() },
      { at: toWin + 4.2, run: () => status?.set(`${S.ok} ${TEXT.ui.demoEnd}`, 'ok') }
    ]);
    if (demoBtn) demoBtn.textContent = TEXT.ui.demoStop;
  };
  const stopDemo = (): void => {
    demo.stop();
    if (demoBtn) demoBtn.textContent = TEXT.ui.demo;
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: TEXT.satSix,
    sixStart: 'who',
    notes: ['size', 'faster', 'practice'],
    more: S.more,
    view: { pos: [X, 2.3, Z + 3.1], target: [X, 1.55, Z - 0.2] },
    viewPhone: { pos: [X, 2.9, Z + 4.9], target: [X, 1.25, Z - 0.2] },
    build(_x, p) {
      status = statusLine(p);
      levelUi = levelChoice(p, (lv) => {
        stopDemo();
        level = lv;
        status?.set(lv === 0 ? S.easyNote : S.normalNote);
        board.redraw();
      }, level);
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      p.body.appendChild(row);
      row.append(
        p.button(S.send, () => {
          stopDemo();
          press();
        }, true),
        (demoBtn = p.button(TEXT.ui.demo, () => (demo.running ? stopDemo() : startDemo()))),
        p.button(TEXT.ui.reset, () => {
          stopDemo();
          reset();
        })
      );
      countEl = p.text('', 'mk-exp-note');
      addNote(p, 'practice');
      panelPhotos(p, S.id);
      paintCount();
      status.set(S.hint);
    },
    update(dt) {
      demo.update(dt);
      if (!demo.running && demoBtn && demoBtn.textContent === TEXT.ui.demoStop) demoBtn.textContent = TEXT.ui.demo;
    },
    exit() {
      stopDemo();
      status = null;
      countEl = null;
      levelUi = null;
      demoBtn = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 1.6], exp, reach: 2.8, bubbleY: 2.4 });
  testHook(S.id, {
    // 창이 거의 닫힐 때 누르기 → 카드 한 장(CARD_SEC)을 다 보내기 전에 위성이 지나가 끊김
    cut: () => {
      reset();
      phi = WIN_B - 0.002;
      press();
    },
    miss: () => {
      phi = 0.25;
      press();
    },
    ok: () => {
      reset();
      phi = WIN_A + 0.002;
      sentN = CARDS - 1;
      paintCount();
      press();
    },
    demo: () => startDemo()
  });

  let tick = 0;
  return {
    stations: 1,
    update(dt) {
      const vis = phi >= VIS_A && phi <= VIS_B;
      phi += dt * (vis ? (VIS_B - VIS_A) / T_VIS : (1 - (VIS_B - VIS_A)) / T_HID);
      if (phi >= 1) phi -= 1;
      telstar.rotation.y += dt * 0.5;
      if (flash > 0) flash = Math.max(0, flash - dt);
      if (sending >= 0) {
        if (!linked()) {
          sending = -1;
          flash = 0.6;
          flashBad = true;
          status?.set(S.cut, 'bad');
        } else {
          sending -= dt;
          if (sending < 0) {
            sentN++;
            paintCount();
            flash = 0.4;
            flashBad = false;
            if (sentN >= CARDS) status?.set(S.ok, 'ok');
            else status?.set(S.sent(sentN, CARDS));
          }
        }
      }
      tick += dt;
      if (tick > 0.06) {
        tick = 0;
        board.redraw();
      }
    }
  };
}
