// mobile-near 가까운 무선의 닿는 거리 줄자 — 스마트폰을 줄자 위에서 움직여 근거리 무선 통신(4센티미터보다 가까이, 13.56메가헤르츠)·블루투스(1미터 안쪽 ~ 1킬로미터 넘게, 기기와 장소에 따라 다름)·
// 무선 랜(1997년 첫 국제 표준, 거리 숫자 없음)을 견준다. 줄자 눈금은 로그 눈금이라 고르지 않다(NOTE.scale). 값 표 V3-119~125, 보류된 거리 숫자는 쓰지 않는다.
import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, D_COLOR, Demo, Exp, addStation, boxPlinth, levelChoice, light, localToWorld, panelPhotos, pickOn, statusLine, testHook } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';
import { T } from './text';
import { box, cyl, mesh, stand, standView } from '../cell/util';

const S = TEXT.near;
const SLOT = SLOTS['mobile-near']!;

const PW = 1150;
const PHn = 650;
const PPM = 500;
const X0 = 50;
const X1 = 1100;
const LOGMAX = Math.log10(2e5); // 1센티미터 ~ 2킬로미터
const Lof = (cm: number): number => Math.log10(Math.max(1, cm)) / LOGMAX;
const px_ = (L: number): number => X0 + L * (X1 - X0);
const ROW_TOP = [30, 190, 350];
const ROW_C = ROW_TOP.map((y) => y + 92);
const AXIS_Y = 520;

export function buildNearRuler(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.78;
  boxPlinth(c, px, pz, 1.5, 0.8, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  box(3.0, 0.04, 1.6, M.woodLight, 0, 0.02, 0, st); // 책상 판

  const BX = 0.2;
  const BZ = -0.05;
  const wx = (pxl: number): number => BX + (pxl - PW / 2) / PPM;
  const wz = (pyl: number): number => BZ + (pyl - PHn / 2) / PPM;

  const st2 = { level: 0 as 0 | 1, u: 6, sawNfc: false, cut: false, bt: false, done: false, prevOn: true };
  const dOf = (u: number): number => Math.pow(10, (u / 100) * LOGMAX);

  const draw = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    const ink = c.bright ? '#2a2118' : '#f3ead8';
    g.fillStyle = c.bright ? '#e4d8bd' : '#241d14';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = c.bright ? '#b08a3e' : '#c9a24a';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    const showNum = st2.level === 0;
    const d = dOf(st2.u);
    const mx = px_(st2.u / 100);
    // 눈금(로그)
    g.strokeStyle = ink;
    g.fillStyle = ink;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(X0, AXIS_Y);
    g.lineTo(X1, AXIS_Y);
    g.stroke();
    const ticks = [1, 10, 100, 1000, 10000, 100000];
    ticks.forEach((cm, i) => {
      const x = px_(Lof(cm));
      g.beginPath();
      g.moveTo(x, AXIS_Y - 14);
      g.lineTo(x, AXIS_Y + 14);
      g.stroke();
      if (showNum) {
        g.font = `700 26px ${FONT}`;
        g.textAlign = i === 0 ? 'left' : 'center';
        g.fillText(T.near.ticks[i]!, x, AXIS_Y + 56);
      }
    });
    for (let k = 2; k < 10; k++) {
      for (let dec = 0; dec < 5; dec++) {
        const x = px_(Lof(k * Math.pow(10, dec)));
        g.beginPath();
        g.moveTo(x, AXIS_Y);
        g.lineTo(x, AXIS_Y + 7);
        g.stroke();
      }
    }
    if (!showNum) {
      g.font = `700 34px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.near.hidden, (X0 + X1) / 2, AXIS_Y + 58);
    }
    // 줄 이름
    const names = [T.near.nfcName, T.near.btName, T.near.wlanName];
    names.forEach((nm, i) => {
      g.fillStyle = ink;
      g.font = `800 40px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(nm, X0, ROW_TOP[i]! + 34);
    });
    const barH = 22;
    const bar = (i: number): void => {
      g.fillStyle = c.bright ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.14)';
      g.beginPath();
      g.roundRect(X0, ROW_C[i]! - barH / 2, X1 - X0, barH, 11);
      g.fill();
    };
    [0, 1, 2].forEach(bar);
    // ① 근거리 무선 통신: 0 ~ 4센티미터
    const nx = px_(Lof(4));
    const on = d <= 4;
    g.fillStyle = on ? '#2fbf71' : 'rgba(47,191,113,0.4)';
    g.beginPath();
    g.roundRect(X0, ROW_C[0]! - 24, nx - X0, 48, 14);
    g.fill();
    g.strokeStyle = '#2a8a56';
    g.setLineDash([8, 6]);
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(nx, ROW_TOP[0]! + 36);
    g.lineTo(nx, AXIS_Y);
    g.stroke();
    g.setLineDash([]);
    if (showNum) {
      g.fillStyle = '#2a8a56';
      g.font = `800 36px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(T.near.markNfc, nx + 44, ROW_C[0]! + 12);
    }
    g.textAlign = 'right';
    g.font = `800 40px ${FONT}`;
    g.fillStyle = on ? '#2a8a56' : '#c0392b';
    g.fillText(on ? '이어졌어요' : '끊겼어요', X1, ROW_TOP[0]! + 34);
    if (!on) {
      g.strokeStyle = '#c0392b';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(nx + 6, ROW_C[0]! - 22);
      g.lineTo(nx + 34, ROW_C[0]! + 22);
      g.moveTo(nx + 34, ROW_C[0]! - 22);
      g.lineTo(nx + 6, ROW_C[0]! + 22);
      g.stroke();
    }
    // ② 블루투스: 1미터 안쪽 ~ 1킬로미터 넘게(넓은 띠, 양쪽 끝이 열려 있어요)
    const bl = px_(Lof(100));
    const br = px_(Lof(100000));
    const grad = g.createLinearGradient(bl - 60, 0, br + 60, 0);
    grad.addColorStop(0, 'rgba(232,168,60,0)');
    grad.addColorStop(0.1, 'rgba(232,168,60,0.75)');
    grad.addColorStop(0.9, 'rgba(232,168,60,0.75)');
    grad.addColorStop(1, 'rgba(232,168,60,0)');
    g.fillStyle = grad;
    g.fillRect(bl - 60, ROW_C[1]! - 34, br - bl + 120, 68);
    g.strokeStyle = '#a56a10';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(bl - 50, ROW_C[1]! - 34);
    g.lineTo(bl - 50, ROW_C[1]! + 34);
    g.moveTo(br + 50, ROW_C[1]! - 34);
    g.lineTo(br + 50, ROW_C[1]! + 34);
    g.stroke();
    g.fillStyle = c.bright ? '#2a1d08' : '#fff2cf';
    g.font = `800 38px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(T.near.btRange, (bl + br) / 2, ROW_C[1]! + 12);
    if (showNum) {
      g.font = `700 30px ${FONT}`;
      g.fillText('1미터 안쪽', bl - 6, ROW_C[1]! + 62);
      g.fillText('1킬로미터 넘게', br + 6, ROW_C[1]! + 62);
    }
    // ③ 무선 랜: 거리 숫자 없음
    g.fillStyle = ink;
    g.textAlign = 'left';
    g.font = `700 31px ${FONT}`;
    g.fillText(T.near.wlan, X0, ROW_C[2]! + 4);
    // 스마트폰 자리 표시선
    g.strokeStyle = '#e0574a';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(mx, ROW_TOP[0]!);
    g.lineTo(mx, AXIS_Y + 16);
    g.stroke();
    g.fillStyle = '#e0574a';
    g.beginPath();
    g.moveTo(mx - 12, AXIS_Y + 30);
    g.lineTo(mx + 12, AXIS_Y + 30);
    g.lineTo(mx, AXIS_Y + 12);
    g.fill();
    if (showNum) {
      g.font = `800 36px ${FONT}`;
      g.textAlign = mx > X1 - 160 ? 'right' : 'left';
      const lab = d < 100 ? T.near.cm(d) : d < 100000 ? T.near.m(d / 100) : T.near.km(d / 100000);
      g.fillText(lab, mx + (mx > X1 - 160 ? -12 : 12), ROW_C[0]! - 40);
    }
  };
  const board = new Board(PW, PHn, PW / PPM, PHn / PPM, draw, 0.3);
  board.mesh.rotation.x = -Math.PI / 2;
  board.mesh.position.set(BX, 0.045, BZ);
  dyn.add(board.mesh);

  // ── 물건들(왼쪽 끝): 태그 · 이어폰 · 공유기 ──
  const white = c.P.get('mo:nearWhite', () => new THREE.MeshStandardMaterial({ color: 0xeceff2, roughness: 0.4, metalness: 0.05 }));
  const tagX = -1.22;
  box(0.28, 0.014, 0.18, white, tagX, 0.052, wz(ROW_C[0]!), st);
  for (const k of [0.07, 0.1, 0.13]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(k - 0.006, k, 28), M.alu);
    ring.rotation.x = -Math.PI / 2;
    ring.scale.set(1.0, 0.62, 1);
    ring.position.set(tagX, 0.0605, wz(ROW_C[0]!));
    st.add(ring);
  }
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x103018, emissive: 0x2fbf71, emissiveIntensity: 0, roughness: 0.4 });
  mesh(new THREE.SphereGeometry(0.018, 10, 8), ledMat, tagX + 0.1, 0.07, wz(ROW_C[0]!) - 0.06, dyn);
  const ez = wz(ROW_C[1]!);
  box(0.16, 0.05, 0.1, white, -1.22, 0.065, ez, st);
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.024, 12, 10), white, -1.22 + s * 0.035, 0.115, ez - 0.01, st);
    cyl(0.007, 0.007, 0.05, white, -1.22 + s * 0.035, 0.085, ez + 0.012, st, 8);
  }
  const rz = wz(ROW_C[2]!);
  box(0.3, 0.04, 0.2, M.ink, -1.2, 0.065, rz, st);
  for (const s of [-1, 0, 1]) {
    const r = cyl(0.006, 0.006, 0.17, M.alu, -1.2 + s * 0.1, 0.17, rz - 0.08, st, 8);
    r.rotation.z = -s * 0.2;
  }
  box(0.2, 0.006, 0.02, M.glowD, -1.2, 0.087, rz + 0.07, st);

  // ── 스마트폰(줄자 앞 가장자리에서 미끄러져요) ──
  const phone = new THREE.Group();
  box(0.24, 0.014, 0.12, M.ink, 0, 0.007, 0, phone);
  mesh(new THREE.PlaneGeometry(0.21, 0.098), M.glowD, 0, 0.0145, 0, phone).rotation.x = -Math.PI / 2;
  phone.position.set(0, 0.045, 0.66);
  dyn.add(phone);

  const tp = (lx: number, ly: number, lz: number): [number, number, number] => localToWorld(px, pz, yaw, lx, PH + ly, lz);
  tags.add(S.tags.tag, tp(tagX - 0.05, 0.2, wz(ROW_C[0]!) - 0.12), { yaw, color: D_COLOR });
  tags.add(S.tags.earbuds, tp(-1.22, 0.2, ez - 0.1), { yaw, color: D_COLOR });
  tags.add(S.tags.router, tp(-1.2, 0.3, rz + 0.12), { yaw, color: D_COLOR });
  tags.add(S.tags.ruler, tp(0.2, 0.18, 0.78), { yaw, color: D_COLOR });
  light(c, [px - Math.sin(yaw) * 0.3, 3.9, pz + Math.cos(yaw) * 1.4], [px, PH + 0.1, pz], { intensity: 90, angle: 0.6, color: 0xfff0d8 });

  // ── 체험 ──
  const demo = new Demo();
  let status: ReturnType<typeof statusLine> | null = null;
  let slider: { el: HTMLElement; input: HTMLInputElement; set(v: number): void } | null = null;
  let todo: HTMLElement | null = null;
  let note: HTMLElement | null = null;
  let stopPick: (() => void) | null = null;

  const place = (): void => {
    phone.position.x = wx(px_(st2.u / 100));
    ledMat.emissiveIntensity = dOf(st2.u) <= 4 ? 3 : 0;
    board.redraw();
  };
  const apply = (u: number, announce: boolean): void => {
    st2.u = Math.min(100, Math.max(0, u));
    const d = dOf(st2.u);
    const on = d <= 4;
    place();
    if (st2.prevOn && !on) {
      st2.cut = true;
      if (announce) sfx('wrong', 0.45);
      status?.set(S.nfcCut, 'bad');
    } else if (on) {
      status?.set(T.near.nfcOn, 'ok');
    }
    if (!on && d >= 100) st2.bt = true;
    st2.prevOn = on;
    if (!on && d >= 100 && !st2.done) {
      status?.set(d > 100000 ? T.near.btBeyond : T.near.btNear, 'info');
    }
    if (st2.cut && st2.bt && !st2.done) {
      st2.done = true;
      status?.set(S.ok, 'ok');
      if (announce) sfx('ok', 0.6);
    }
    if (todo) todo.textContent = st2.done ? '' : !st2.cut ? T.near.todoNfc : !st2.bt ? T.near.todoBt : '';
  };
  const label = (v: number): string => {
    if (st2.level === 1) return T.near.hidden;
    const d = dOf(v);
    return d < 100 ? T.near.cm(d) : d < 100000 ? T.near.m(d / 100) : T.near.km(d / 100000);
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, S.also],
    get view() {
      return standView(px, PH, pz, yaw, 2.3, 2.9, 0.26, 0.0);
    },
    viewPhone: { pos: localToWorld(px, pz, yaw, 0.1, PH + 3.4, 3.2), target: localToWorld(px, pz, yaw, 0.1, PH - 0.15, 0.1) },
    notes: ['scale', 'size'],
    more: undefined,
    orbit: [2.2, 6],
    build(x, p) {
      void x;
      levelChoice(
        p,
        (lv) => {
          demo.stop();
          st2.level = lv;
          if (note) note.textContent = lv === 0 ? T.near.easyNote : T.near.normalNote;
          slider?.set(st2.u);
          place();
        },
        st2.level
      );
      note = p.text(st2.level === 0 ? T.near.easyNote : T.near.normalNote);
      status = statusLine(p);
      todo = p.text(T.near.todoNfc);
      slider = p.slider({
        label: T.near.track,
        min: 0,
        max: 100,
        step: 0.5,
        value: st2.u,
        format: label,
        ends: T.near.trackEnds,
        onInput: (v) => {
          demo.stop();
          apply(v, true);
        }
      });
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        dbtn.textContent = TEXT.ui.demoStop;
        const go = (u: number): (() => void) => () => {
          slider?.set(u);
          apply(u, false);
        };
        demo.start([
          { at: 0.3, run: go(6) },
          { at: 1.4, run: go(9) },
          { at: 2.4, run: go(12) },
          { at: 3.4, run: go(30) },
          { at: 4.6, run: go(52) },
          { at: 5.8, run: go(75) },
          { at: 7.0, run: go(92) },
          { at: 8.6, run: () => { dbtn.textContent = TEXT.ui.demo; status?.set(TEXT.ui.demoEnd, 'ok'); } }
        ]);
      });
      p.button(TEXT.ui.reset, () => {
        demo.stop();
        dbtn.textContent = TEXT.ui.demo;
        st2.cut = false;
        st2.bt = false;
        st2.done = false;
        st2.prevOn = true;
        slider?.set(6);
        apply(6, false);
        status?.set(T.near.start, 'info');
      });
      p.text(T.near.modelNote, 'mk-exp-note');
      panelPhotos(p, S.id);
      stopPick = pickOn(c, [board.mesh], (hit) => {
        if (!hit.uv) return;
        const L = (hit.uv.x * PW - X0) / (X1 - X0);
        const u = Math.min(100, Math.max(0, L * 100));
        demo.stop();
        slider?.set(u);
        apply(u, true);
      });
      status.set(T.near.start, 'info');
      apply(st2.u, false);
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      stopPick?.();
      stopPick = null;
      st2.level = 0;
      st2.u = 6;
      st2.cut = false;
      st2.bt = false;
      st2.done = false;
      st2.prevOn = true;
      place();
      status = null;
      slider = null;
      todo = null;
      note = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.4 });
  place();
  testHook(S.id, {
    far: () => apply(70, true),
    nfcCut: () => apply(30, true)
  });
  return { stations: 1, update() {} };
}
