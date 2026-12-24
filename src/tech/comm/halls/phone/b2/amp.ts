// phone-amp 먼 곳으로, 증폭: 뉴욕에서 샌프란시스코까지 이은 선 위로 목소리 신호(막대)가 약해지고, 증폭기(진공관)를 놓은 곳에서 다시 커져요.
// 선 위 자리는 여덟 등분의 일곱 곳(피츠버그·오마하·솔트레이크시티는 둘째·넷째·여섯째 자리). 줄어드는 정도와 눈금선은 체험용 숫자이고 실제 값이 아니에요.
// 진공관은 오른쪽 앞의 확대 모형(덮개 → 진공관 → 필라멘트·그리드·판)으로 따로 보여 줘요.

import * as THREE from 'three';
import { type Ctx, type TagBag, B_COLOR, CURRENT, OK_COLOR, BAD_COLOR, ease, light, statusLine, subHead, Demo, Exp, addStation, addNote, levelChoice, woodPlinth, pickOn, focusFit } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, cyl, loc, mergePieces, mesh, panelView, stand, tagGate } from './util';
import { Explode } from '../../../../shared/explode';
import { sfx } from '../../../../../musk/kit/audio';

const S = TEXT.amp;
const SLOT = SLOTS['phone-amp']!;

const XA = -1.35; // 뉴욕 쪽 끝(x)
const XB = 0.95; // 샌프란시스코 쪽 끝
const Z_LINE = -0.3;
const N_BAR = 40;
const BAR_H = 0.6;
const BASE_Y = 0.14;
const THR = 0.3;
/** 체험용 줄어드는 정도(1마일당) — 실제 값이 아니다 */
const K = -Math.log(THR) / 1047;
const NSLOT = 7;
const CITY_SLOT: Record<number, number> = { 2: 0, 4: 1, 6: 2 };
const slotX = (i: number): number => XA + ((XB - XA) * i) / 8;

/** 선 길이 L 마일, 증폭기 자리(1~7)가 켜진 목록 → 표본마다 신호 세기 */
function levels(L: number, placed: boolean[]): number[] {
  const out: number[] = [];
  for (let j = 0; j < N_BAR; j++) {
    const s = (j / (N_BAR - 1)) * L;
    let last = 0;
    for (let i = 1; i <= NSLOT; i++) {
      const pos = (i / 8) * L;
      if (placed[i - 1] && pos <= s + 1e-6) last = Math.max(last, pos);
    }
    out.push(Math.exp(-K * (s - last)));
  }
  return out;
}

/** 쉬움: 이 길이에서 신호가 눈금선 밑으로 내려가지 않게 하는 가장 적은 자리 */
function recommend(L: number): number[] {
  const lim = -Math.log(THR) / K;
  const out: number[] = [];
  let last = 0;
  while (L - last > lim) {
    let best = -1;
    for (let i = 1; i <= NSLOT; i++) {
      const pos = (i / 8) * L;
      if (pos > last + 1e-6 && pos <= last + lim) best = i;
    }
    if (best < 0) break;
    out.push(best);
    last = (best / 8) * L;
  }
  return out;
}

export function buildAmp(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.9, 0.72, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;

  // ── 정적: 길·전신주·선·두 도시 ──
  box(3.7, 0.04, 1.3, M.woodLight, 0, 0.02, 0, st);
  const wireY = 0.82;
  for (let i = 0; i <= 12; i++) {
    const x = XA + ((XB - XA) * i) / 12;
    box(0.025, 0.8, 0.025, M.wood, x, 0.42, Z_LINE - 0.18, st);
    box(0.16, 0.02, 0.02, M.wood, x, wireY - 0.01, Z_LINE - 0.18, st);
  }
  box(XB - XA + 0.1, 0.008, 0.008, M.copper, (XA + XB) / 2, wireY, Z_LINE - 0.18, st);
  // 뉴욕(왼쪽)·샌프란시스코(오른쪽) 전화 건물
  for (const [bx, w] of [[XA - 0.32, 0.4], [XB + 0.32, 0.4]] as [number, number][]) {
    box(w, 0.7, 0.34, M.frame, bx, 0.38, Z_LINE - 0.1, st);
    box(w + 0.05, 0.04, 0.38, M.brass, bx, 0.75, Z_LINE - 0.1, st);
    box(0.1, 0.18, 0.02, M.ink, bx, 0.14, Z_LINE + 0.08, st);
  }
  // 눈금선(들릴 만큼): 가는 막대 + 칸 틀
  const thrY = BASE_Y + BAR_H * THR;
  box(XB - XA + 0.04, 0.008, 0.01, M.brass, (XA + XB) / 2, thrY, Z_LINE + 0.02, st);
  box(XB - XA + 0.04, 0.012, 0.18, M.ebonite, (XA + XB) / 2, BASE_Y - 0.01, Z_LINE, st);

  // ── 움직이는 것: 신호 막대(한 번에 하나로) ──
  const barMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.1, emissive: 0x222222 });
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), barMat, N_BAR);
  bars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N_BAR * 3), 3);
  dyn.add(bars);
  const packetMat = new THREE.MeshStandardMaterial({ color: 0x2a1b12, emissive: 0xffb347, emissiveIntensity: 3, roughness: 0.4 });
  const packet = mesh(new THREE.SphereGeometry(0.05, 14, 10), packetMat, XA, BASE_Y + 0.12, Z_LINE, dyn);
  packet.visible = false;

  // 증폭기 자리 일곱 곳: 자리 표시 판(비었을 때) · 증폭기(놓았을 때)
  const markMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, emissive: 0xffb347, emissiveIntensity: 0.7, roughness: 0.5, transparent: true, opacity: 0.85 });
  const recMat = new THREE.MeshStandardMaterial({ color: 0x1c3a2a, emissive: OK_COLOR, emissiveIntensity: 1.8, roughness: 0.5, transparent: true, opacity: 0.95 });
  const ampGeo = mergePieces([
    { geo: new THREE.BoxGeometry(0.16, 0.12, 0.14), p: [0, 0.06, 0] },
    { geo: new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), p: [0, 0.18, 0] }
  ]);
  const slotMark: THREE.Mesh[] = [];
  const slotAmp: THREE.Mesh[] = [];
  const markGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.02, 20);
  for (let i = 1; i <= NSLOT; i++) {
    const m = mesh(markGeo, markMat, slotX(i), 0.04, Z_LINE + 0.36, dyn);
    m.userData.slot = i - 1;
    const a = mesh(ampGeo, M.brass, slotX(i), 0.04, Z_LINE + 0.36, dyn);
    a.userData.slot = i - 1;
    a.visible = false;
    slotMark.push(m);
    slotAmp.push(a);
  }
  // 자리와 선을 잇는 가는 선(정적)
  for (let i = 1; i <= NSLOT; i++) box(0.01, 0.01, 0.54, M.cord, slotX(i), 0.05, Z_LINE + 0.1, st);

  // ── 진공관 확대 모형(오른쪽 앞) ──
  const unit = new THREE.Group();
  unit.position.set(1.52, 0.04, 0.4);
  unit.scale.setScalar(1.35);
  dyn.add(unit);
  const chassis = mesh(new THREE.BoxGeometry(0.34, 0.06, 0.24), M.wood, 0, 0.03, 0, unit);
  void chassis;
  const power = mesh(new THREE.BoxGeometry(0.1, 0.12, 0.2), M.frame, -0.26, 0.06, 0, unit);
  const cover = mesh(new THREE.BoxGeometry(0.3, 0.3, 0.2), M.glass, 0, 0.21, 0, unit);
  const bulb = mesh(new THREE.SphereGeometry(0.085, 16, 12), M.glass, 0, 0.19, 0, unit);
  bulb.scale.set(1, 1.5, 1);
  const filament = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 6), M.copper, 0, 0.16, 0, unit);
  const hel: THREE.Vector3[] = [];
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    hel.push(new THREE.Vector3(Math.cos(t * Math.PI * 14) * 0.03, 0.11 + t * 0.12, Math.sin(t * Math.PI * 14) * 0.03));
  }
  const grid = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hel), 100, 0.003, 4), M.brass, 0, 0, 0, unit);
  const plate = mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.13, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0x5d6168, metalness: 0.75, roughness: 0.45, side: THREE.DoubleSide }), 0, 0.17, 0, unit);
  const ex = new Explode(
    [
      { obj: cover, dir: [0, 1, 0], dist: 0.34 },
      { obj: power, dir: [-1, 0, 0.4], dist: 0.14 },
      { obj: bulb, dir: [0, 1, 0], dist: 0.2, label: S.tags.tube, labelOffset: [0, 0.18, 0] },
      { obj: plate, dir: [1, 0.5, 0.2], dist: 0.12, label: S.tags.plate, labelOffset: [0.06, 0.1, 0] },
      { obj: grid, dir: [-1, 0.5, 0.2], dist: 0.1, label: S.tags.grid, labelOffset: [-0.05, 0.28, 0] },
      { obj: filament, dir: [0, 0, 0], dist: 0, label: S.tags.filament, labelOffset: [0.03, -0.1, 0.05] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.06 }
  );
  unit.add(ex.labels);

  // 이름표(정적 한 판)
  const yaw = SLOT.yaw;
  const tp = (x: number, y: number, z: number): [number, number, number] => loc(px, PH, pz, yaw, x, y, z);
  tags.add(S.ends[0], tp(XA - 0.32, 0.95, Z_LINE + 0.1), { yaw, color: B_COLOR });
  tags.add(S.ends[1], tp(XB + 0.34, 0.95, Z_LINE + 0.1), { yaw, color: B_COLOR });
  tags.add(S.tags.line, tp(XA + 0.55, 1.0, Z_LINE - 0.1), { yaw, color: B_COLOR });
  tags.add(S.tags.amp, tp(slotX(1), 0.2, Z_LINE + 0.6), { yaw, color: B_COLOR });
  tags.add(S.tags.bar, tp(XA + 0.4, 0.8, Z_LINE + 0.1), { yaw, color: B_COLOR });
  tags.add(T.amp.thr, tp(XB - 0.25, thrY + 0.1, Z_LINE + 0.1), { yaw, color: B_COLOR });
  for (const k of [2, 4, 6]) tags.add(S.cities[CITY_SLOT[k]!]!, tp(slotX(k), 0.42, Z_LINE + 0.55), { yaw, color: B_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.4, pz], { intensity: 170, angle: 0.62, lens: 'warm' });

  // ── 체험 상태 ──
  const gate = tagGate(c, 'phone:b2tags');
  const demo = new Demo();
  const st2 = {
    level: 0 as 0 | 1,
    L: 3400,
    placed: Array.from({ length: NSLOT }, () => false),
    running: false,
    p: 0,
    stopAt: 2,
    result: '' as '' | 'ok' | 'bad'
  };
  let status: ReturnType<typeof statusLine> | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;
  let lenSl: { set(v: number): void } | null = null;
  let slotBtns: HTMLButtonElement[] = [];
  let stopPick: (() => void) | null = null;
  const col = new THREE.Color();
  const dm = new THREE.Object3D();

  const lv = (): number[] => levels(st2.L, st2.placed);
  const paintBars = (): void => {
    const ls = lv();
    ls.forEach((v, j) => {
      const w = (XB - XA) / N_BAR;
      dm.position.set(XA + (j + 0.5) * w, BASE_Y + (BAR_H * v) / 2, Z_LINE);
      dm.scale.set(w * 0.78, Math.max(0.004, BAR_H * v), 0.07);
      dm.updateMatrix();
      bars.setMatrixAt(j, dm.matrix);
      col.set(v >= THR ? 0x47c7ff : 0xe0574a);
      bars.setColorAt(j, col);
    });
    bars.instanceMatrix.needsUpdate = true;
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
    const rec = st2.level === 0 ? recommend(st2.L) : [];
    for (let i = 0; i < NSLOT; i++) {
      slotAmp[i]!.visible = st2.placed[i]!;
      slotMark[i]!.visible = !st2.placed[i];
      slotMark[i]!.material = rec.includes(i + 1) ? recMat : markMat;
      const b = slotBtns[i];
      if (b) {
        b.setAttribute('aria-pressed', String(st2.placed[i]));
        b.classList.toggle('mk-btn-primary', !!st2.placed[i]);
        b.style.outline = rec.includes(i + 1) && !st2.placed[i] ? '3px solid #4cc47a' : '';
      }
    }
  };
  const arrive = (): number => lv()[N_BAR - 1]!;
  const refreshMeter = (): void => {
    const a = arrive();
    meter?.set(a, a >= THR ? T.amp.meterOk : T.amp.meterLow);
  };
  const stopRun = (): void => {
    st2.running = false;
    st2.p = 0;
    packet.visible = false;
  };
  const toggle = (i: number): void => {
    stopRun();
    st2.result = '';
    st2.placed[i] = !st2.placed[i];
    sfx('blip', 0.5);
    paintBars();
    refreshMeter();
    status?.set(st2.placed[i] ? T.amp.placed(i + 1) : T.amp.removed(i + 1), 'info');
  };
  const send = (): void => {
    stopRun();
    st2.running = true;
    st2.p = 0;
    st2.result = '';
    const ls = lv();
    const jf = ls.findIndex((v) => v < THR);
    st2.stopAt = jf < 0 ? 2 : jf / (N_BAR - 1);
    packet.visible = true;
    status?.set(T.amp.sending, 'info');
  };
  const memorial = (): boolean => st2.L >= 3400 && [2, 4, 6].every((k) => st2.placed[k - 1]);
  const finishRun = (ok: boolean): void => {
    st2.running = false;
    st2.result = ok ? 'ok' : 'bad';
    if (ok) {
      status?.set(memorial() ? `${S.ok} ${S.bell} ${S.watson}` : S.ok, 'ok');
      sfx('ok', 0.6);
    } else {
      status?.set(S.weak, 'bad');
      sfx('wrong', 0.5);
    }
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    get view() {
      return panelView(px, PH + 0.35, pz, SLOT.yaw, 4.4, 0.95, 0.1);
    },
    six: {
      why: T.amp.six.why,
      who: T.amp.six.who,
      build: T.amp.six.build,
      use: T.amp.six.use,
      first: T.amp.six.first,
      after: T.amp.six.after,
      also: S.also,
      next: T.amp.six.next
    },
    sixStart: 'why',
    notes: [S.model, 'exp', 'simple', 'size'],
    more: S.more,
    orbit: [2.4, 6.4],
    build(x, p) {
      levelChoice(
        p,
        (l) => {
          demo.stop();
          st2.level = l;
          paintBars();
          status?.set(l === 0 ? T.amp.hintEasy : T.amp.hintNormal, 'info');
        },
        st2.level
      );
      status = statusLine(p);
      subHead(p, T.amp.lenLabel);
      lenSl = p.slider({
        label: T.amp.lenLabel,
        min: 200,
        max: 3400,
        step: 100,
        value: st2.L,
        format: T.amp.lenFmt,
        ends: [T.amp.lenShort, T.amp.lenLong],
        onInput: (v) => {
          demo.stop();
          stopRun();
          st2.L = v;
          st2.result = '';
          paintBars();
          refreshMeter();
        }
      });
      addNote(p, 'calc');
      subHead(p, T.amp.slotLabel);
      const row = document.createElement('div');
      // 세 칸(minmax 0): 「솔트레이크시티」처럼 긴 이름 때문에 칸이 창 밖으로 밀려 반쯤 가리던 것을 막는다
      Object.assign(row.style, { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px', margin: '6px 0' });
      slotBtns = [];
      for (let i = 0; i < NSLOT; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        const city = CITY_SLOT[i + 1];
        b.textContent = city !== undefined ? S.cities[city]! : T.amp.slotName(i + 1);
        Object.assign(b.style, { fontSize: '13px', padding: '8px 2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'clip', minWidth: '0' });
        b.addEventListener('click', () => {
          demo.stop();
          toggle(i);
        });
        row.appendChild(b);
        slotBtns.push(b);
      }
      p.body.appendChild(row);
      meter = p.meter(T.amp.meterLabel);
      p.button(T.amp.sendBtn, () => {
        demo.stop();
        send();
      }, true);
      p.button(T.amp.clearBtn, () => {
        demo.stop();
        stopRun();
        st2.placed.fill(false);
        st2.result = '';
        paintBars();
        refreshMeter();
        status?.set(T.amp.cleared, 'info');
      });
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          stopRun();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        dbtn.textContent = TEXT.ui.demoStop;
        stopRun();
        st2.L = 3400;
        lenSl?.set(3400);
        st2.placed.fill(false);
        paintBars();
        refreshMeter();
        demo.start([
          { at: 0.5, run: send },
          { at: 4.8, run: () => { st2.placed[1] = st2.placed[3] = st2.placed[5] = true; paintBars(); refreshMeter(); status?.set(T.amp.demoPlace, 'info'); } },
          { at: 6.2, run: send },
          { at: 11.4, run: () => { dbtn.textContent = TEXT.ui.demo; } }
        ]);
      });
      // 떼어 보기: 진공관 확대 모형이 오른쪽 끝·창 뒤에 있어 작게 보이므로, 떼기 시작하면 카메라가 그 모형 앞으로 가고 붙이면 돌아온다
      let near = false;
      const [ux, uy, uz] = loc(px, PH, pz, SLOT.yaw, 1.52, 0.25, 0.4);
      const exS = p.slider({
        label: '떼어 보기',
        min: 0,
        max: 100,
        step: 1,
        value: Math.round(ex.value * 100),
        format: (v) => `${v}%`,
        ends: ['붙임', '떼어 냄'],
        onInput: (v) => {
          ex.set(v / 100);
          const want = v > 0;
          if (want !== near) {
            near = want;
            focusFit(x, want ? panelView(ux, uy, uz, SLOT.yaw, 1.9, 0.45, 0.3) : panelView(px, PH + 0.35, pz, SLOT.yaw, 4.4, 0.95, 0.1));
          }
        }
      });
      void exS;
      p.text(T.amp.power, 'mk-exp-note');
      addPhoto(x, S.id);
      stopPick = pickOn(c, [...slotMark, ...slotAmp], (hit) => {
        const i = hit.object.userData.slot as number | undefined;
        if (i !== undefined) toggle(i);
      });
      paintBars();
      refreshMeter();
      status.set(st2.level === 0 ? T.amp.hintEasy : T.amp.hintNormal, 'info');
    },
    update(dt, t) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
      if (st2.running) {
        st2.p += dt / 3.4;
        const pEnd = Math.min(1, st2.p);
        const stopAt = st2.stopAt;
        const cur = Math.min(pEnd, stopAt <= 1 ? stopAt : 1);
        const ls = lv();
        const j = Math.min(N_BAR - 1, Math.round(cur * (N_BAR - 1)));
        packet.position.set(XA + (XB - XA) * cur, BASE_Y + BAR_H * ls[j]! + 0.07, Z_LINE);
        if (st2.p >= stopAt && stopAt <= 1) finishRun(false);
        else if (st2.p >= 1) finishRun(true);
      } else if (st2.result) {
        packet.visible = true;
        packetMat.emissive.set(st2.result === 'ok' ? OK_COLOR : BAD_COLOR);
        packetMat.emissiveIntensity = 2.4 + 0.8 * Math.sin(t * 6);
      }
      if (st2.running) {
        packetMat.emissive.set(0xffb347);
        packetMat.emissiveIntensity = 3;
      }
    },
    exit() {
      demo.stop();
      ex.set(0, true);
      gate(true);
      stopPick?.();
      stopPick = null;
      stopRun();
      st2.result = '';
      st2.placed.fill(false);
      st2.L = 3400;
      st2.level = 0;
      paintBars();
      status = null;
      meter = null;
      lenSl = null;
      slotBtns = [];
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.4, bubbleY: 2.4 });
  paintBars();
  void CURRENT;
  void ease;
  void cyl;
  return { stations: 1, update() {} };
}
