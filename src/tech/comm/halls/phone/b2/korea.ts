// phone-korea 우리나라에 온 전화: 1902년 무렵 전화소 한 칸(벽 전화기·요금표·기다리는 자리·한성전화소 간판).
// 체험: 통화 시간을 끌어 보면 5분 50전이 보이고, 기다리는 사람이 있으면 10분에서 멈춰요. 연도를 바꾸면 가입자 막대가 4곳에서 80곳으로 자라요.
// 10분 요금 같은 계산 값은 쓰지 않는다(_rulings.md).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, B_COLOR, creamBack, inkCss, ease, light, statusLine, subHead, Demo, Exp, addStation, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, cyl, loc, mesh, panelView, personGeo, stand } from './util';
import { FONT, css } from '../../../../../musk/kit/text';

const S = TEXT.korea;
const SLOT = SLOTS['phone-korea']!;

export function buildKorea(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8; // 받침 높이
  // 받침을 오른쪽(모형 기준 +x)으로 넓혀 「가입자 수」 판도 받침 위에 서게(전에는 판과 다리가 받침 밖 허공에 떠 있었다)
  {
    const [cx, , cz] = loc(px, 0, pz, SLOT.yaw, 0.22, 0, 0);
    woodPlinth(c, cx, cz, 1.2, 0.68, PH, SLOT.yaw);
  }
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;

  // ── 전화소 한 칸(정적) ──
  box(1.84, 0.03, 1.24, M.woodLight, 0, 0.015, 0, st); // 마룻바닥
  box(1.84, 1.3, 0.06, M.wood, 0, 0.68, -0.6, st); // 뒷벽
  box(0.06, 1.3, 0.62, M.wood, -0.89, 0.68, -0.3, st); // 왼벽(반)
  box(1.9, 0.05, 0.12, M.frame, 0, 1.35, -0.6, st); // 벽 위 테
  // 벽 전화기: 나무 상자 + 황동 종 둘 + 에보나이트 수화기 + 송화구
  const wx = -0.45;
  box(0.2, 0.34, 0.1, M.wood, wx, 0.82, -0.52, st);
  cyl(0.045, 0.045, 0.03, M.brass, wx - 0.05, 0.99, -0.46, st, 14).rotation.x = Math.PI / 2;
  cyl(0.045, 0.045, 0.03, M.brass, wx + 0.05, 0.99, -0.46, st, 14).rotation.x = Math.PI / 2;
  cyl(0.03, 0.03, 0.14, M.ebonite, wx - 0.13, 0.82, -0.5, st, 10);
  cyl(0.035, 0.035, 0.025, M.brass, wx, 0.86, -0.46, st, 12).rotation.x = Math.PI / 2;
  // 요금표 판 틀 + 간판 틀
  box(0.52, 0.6, 0.03, M.frame, 0.4, 0.82, -0.56, st);
  box(1.1, 0.24, 0.03, M.frame, 0, 1.18, -0.56, st);
  // 기다리는 자리: 긴 나무 의자
  box(0.86, 0.05, 0.28, M.woodLight, 0.4, 0.28, 0.1, st);
  box(0.86, 0.3, 0.04, M.woodLight, 0.4, 0.45, -0.04, st);
  for (const lx of [0.02, 0.78]) box(0.05, 0.28, 0.24, M.wood, lx, 0.14, 0.1, st);
  // 통화하는 사람(서 있음)
  const caller = mesh(personGeo(0.78), M.mannequin, -0.12, 0.03, -0.1, st);
  void caller;
  // 천장 등 줄
  cyl(0.008, 0.008, 0.3, M.cord, 0, 1.2, 0.25, st, 5);

  // ── 움직이는 것 ──
  // 간판·요금표·가입자 막대 그림판
  const sign = new Board(512, 128, 1.04, 0.22, (g, w, h) => {
    g.fillStyle = c.bright ? '#2b1c12' : '#120d09';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = css(0xc9a24a);
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#f3e6c4';
    g.font = `800 66px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(S.sign, w / 2, h / 2 + 4);
  });
  sign.mesh.position.set(0, 1.18, -0.535);
  const fee = new Board(256, 308, 0.46, 0.55, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    g.fillStyle = inkCss(c.bright);
    g.textAlign = 'center';
    g.font = `800 34px ${FONT}`;
    g.fillText(T.korea.feeHead, w / 2, 56);
    g.font = `800 48px ${FONT}`;
    g.fillText('5분', w / 2, 130);
    g.fillStyle = '#b8653a';
    g.fillText('50전', w / 2, 192);
    g.fillStyle = inkCss(c.bright);
    g.font = `700 22px ${FONT}`;
    g.fillText(T.korea.feeTag, w / 2, 250);
  });
  fee.mesh.position.set(0.4, 0.82, -0.535);
  dyn.add(sign.mesh, fee.mesh);

  // 가입자 막대 판(옆에 선 작은 판)
  const barBoard = new Board(512, 320, 0.9, 0.56, () => {});
  barBoard.mesh.position.set(0.95, 0.55, 0.52);
  barBoard.mesh.rotation.y = -0.35;
  dyn.add(barBoard.mesh);
  // 판 아래 가는 다리 두 개(정적) — 판 양 끝 바로 뒤, 판 아랫변까지만(전에는 판 앞을 가로질렀다)
  box(0.03, 0.27, 0.03, M.frame, 0.534, 0.135, 0.347, st);
  box(0.03, 0.27, 0.03, M.frame, 1.38, 0.135, 0.655, st);

  // 통화 중 표시등
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x2a1b12, emissive: 0xff4d2e, emissiveIntensity: 0, roughness: 0.5 });
  const lamp = mesh(new THREE.SphereGeometry(0.05, 14, 10), lampMat, -0.78, 1.2, -0.5, dyn);
  void lamp;
  // 기다리는 사람 둘(켜고 끔)
  const waitGeo = personGeo(0.62);
  const waitMat = M.mannequin;
  const wait = new THREE.Group();
  for (const [wx2, wz] of [[0.2, 0.08], [0.55, 0.08]] as [number, number][]) {
    const w = mesh(waitGeo, waitMat, wx2, 0.2, wz, wait);
    w.scale.set(1, 0.72, 1);
  }
  wait.visible = false;
  dyn.add(wait);

  // 정적 이름표(한 판)
  const tp = (x: number, y: number, z: number): [number, number, number] => loc(px, PH, pz, SLOT.yaw, x, y, z);
  const yaw = SLOT.yaw;
  tags.add(S.tags.phone, tp(wx, 1.5, -0.42), { yaw, color: B_COLOR });
  tags.add(S.tags.fee, tp(0.55, 1.5, -0.42), { yaw, color: B_COLOR });
  tags.add(S.tags.wait, tp(0.4, 0.14, 0.45), { yaw, color: B_COLOR });
  light(c, [px + Math.sin(yaw) * -0.2, 3.9, pz + Math.cos(yaw) * 1.6], [px, PH + 0.55, pz], { intensity: 120, angle: 0.36, lens: 'warm' });

  // ── 체험 상태 ──
  let minutes = 5;
  let waiting = false;
  let year = 0;
  let barNow = 0; // 막대 높이(0~1, 4곳 → 80곳)
  let barTo = 0;
  let talk = 0;
  const demo = new Demo();
  let status: ReturnType<typeof statusLine> | null = null;
  let timeSl: { set(v: number): void } | null = null;
  let waitSeg: { set(i: number): void } | null = null;
  let yearSeg: { set(i: number): void } | null = null;
  let readout = '';

  const drawBars = (): void => {
    barBoard.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      g.fillStyle = inkCss(c.bright);
      g.font = `800 30px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.korea.barTitle, w / 2, 48);
      const base = h - 70;
      const maxH = h - 150;
      const bw = 120;
      // 1902년 초 4곳 막대(작게)와 1905년 80곳 막대(자라남)
      const hA = Math.max(8, (4 / 80) * maxH);
      const hB = Math.max(8, hA + (maxH - hA) * barNow);
      g.fillStyle = '#c9a24a';
      g.fillRect(w * 0.27 - bw / 2, base - hA, bw, hA);
      g.fillStyle = '#b8653a';
      g.globalAlpha = barNow > 0.01 ? 1 : 0.18;
      g.fillRect(w * 0.73 - bw / 2, base - hB, bw, hB);
      g.globalAlpha = 1;
      g.fillStyle = inkCss(c.bright);
      g.font = `700 26px ${FONT}`;
      g.fillText(T.korea.yearA, w * 0.27, h - 36);
      g.fillText(T.korea.yearB, w * 0.73, h - 36);
      g.font = `800 28px ${FONT}`;
      g.fillText(S.members(4), w * 0.27, base - hA - 12);
      if (barNow > 0.99) g.fillText(S.members(80), w * 0.73, base - hB - 12);
    });
  };
  drawBars();

  const say = (): void => {
    if (!status) return;
    if (readout) status.set(readout, 'bad');
    else status.set(`${S.fee}${waiting ? ` ${S.limit}` : ''}`, 'info');
  };
  const setMinutes = (v: number): void => {
    readout = '';
    if (waiting && v > 10) {
      v = 10;
      readout = S.limit;
    }
    minutes = v;
    timeSl?.set(v);
    say();
  };
  const setWaiting = (w: boolean): void => {
    waiting = w;
    waitSeg?.set(w ? 1 : 0);
    wait.visible = w;
    if (w && minutes > 10) setMinutes(10);
    else {
      readout = '';
      say();
    }
  };
  const setYear = (y: number): void => {
    year = y;
    yearSeg?.set(y);
    barTo = y;
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    get view() {
      // 오른쪽 「가입자 수」 판까지 창에 가리지 않게(이전 3.0·0.22 에서는 판이 창 밑으로 잘렸다)
      return panelView(px, PH + 0.55, pz, SLOT.yaw, 3.4, 0.6, 0.02);
    },
    six: S.six,
    sixStart: 'first',
    more: S.more,
    notes: ['size'],
    build(x, p) {
      p.card().set('5분 50전', S.fee, S.home);
      status = statusLine(p);
      subHead(p, S.time);
      timeSl = p.slider({
        label: S.time,
        min: 1,
        max: 15,
        step: 1,
        value: minutes,
        format: T.korea.minutes,
        ends: ['1분', '15분'],
        onInput: (v) => {
          demo.stop();
          setMinutes(v);
        }
      });
      subHead(p, T.korea.waitLabel);
      waitSeg = p.choices([T.korea.waitNo, T.korea.waitYes], (i) => {
        demo.stop();
        setWaiting(i === 1);
      }, waiting ? 1 : 0);
      subHead(p, S.year);
      yearSeg = p.choices([T.korea.yearA, T.korea.yearB], (i) => {
        demo.stop();
        setYear(i);
      }, year);
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        dbtn.textContent = TEXT.ui.demoStop;
        setWaiting(false);
        setMinutes(5);
        setYear(0);
        barNow = 0;
        demo.start([
          { at: 0.6, run: () => setYear(1) },
          { at: 3.2, run: () => setWaiting(true) },
          { at: 4.4, run: () => setMinutes(14) },
          { at: 7.0, run: () => { dbtn.textContent = TEXT.ui.demo; status?.set(TEXT.ui.demoEnd, 'ok'); } }
        ]);
      });
      addPhoto(x, S.id);
      say();
    },
    update(dt) {
      demo.update(dt);
      talk = ease(talk, 1, dt, 5);
      lampMat.emissiveIntensity = (c.bright ? 1.4 : 2.6) * talk * (0.85 + 0.15 * Math.sin(performance.now() / 260));
      if (barNow !== barTo) {
        const nb = ease(barNow, barTo, dt, 2.2);
        barNow = Math.abs(nb - barTo) < 0.003 ? barTo : nb;
        drawBars();
      }
    },
    exit() {
      demo.stop();
      talk = 0;
      lampMat.emissiveIntensity = 0;
      wait.visible = false;
      waiting = false;
      minutes = 5;
      year = 0;
      barNow = 0;
      barTo = 0;
      readout = '';
      drawBars();
      status = null;
      timeSl = null;
      waitSeg = null;
      yearSeg = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.0, bubbleY: 2.3 });
  return { stations: 1, update() {} };
}
