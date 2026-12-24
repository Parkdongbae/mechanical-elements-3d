// signal-relay 이어 달리기와 비둘기(파발·역참 + 전서구 한 문장).
// 남쪽 줄의 긴 탁자: 참 일곱 개(작은 기둥과 깃발)를 잇는 길, 그 위를 달리는 말 탄 사람(기발) 또는 뛰는 사람(보발), 문서 가방.
// 탁자 동쪽 끝에는 비둘기 집과 비둘기 — 「먼 곳에서 날리기」를 누르면 제 집 쪽으로 날아간다(일반 원리 한 문장만, 수치 없음).
// 조작: 「한 사람이 끝까지」 / 「참마다 바꾸기」, 기발/보발, 출발·멈추기, 달리는 힘 막대(그림 — 꼬리표).
// 보통: 바꿀 참을 직접 골라야 한다(바꾸지 않은 구간이 길면 힘이 다해 멈춤). 숫자는 값 표에 있는 것만(41참·1,050리·25리·우두머리 1명과 군정 2명).

import * as THREE from 'three';
import { type Ctx, type TagBag, Exp, Demo, addStation, statusLine, light, woodPlinth, frontView, levelChoice, person, subHead, A_COLOR, type Status } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import type { Part } from './index';

const T = TEXT.relay;
const SLOT = SLOTS['signal-relay']!;
const TOP = 0.8;
const HW = 1.95;
const HD = 0.62;
const N = 7; // 참 수(체험용으로 줄인 것)
const SEG_X = (i: number): number => -1.45 + (i * 2.4) / (N - 1); // 탁자 위 참 자리(지역 x)
const LOFT_X = 1.62;
/** 구간 하나를 달리면 줄어드는 힘(체험용 그림) */
const DRAIN = 0.3;

export function buildRelay(c: Ctx, tags: TagBag): Part {
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw; // π: 북쪽(통로)을 봄 → 지역 +z 가 통로 쪽이 되도록 rotation.y = yaw
  woodPlinth(c, X, Z, HW, HD, TOP, 0);
  const G = new THREE.Group();
  G.position.set(X, TOP, Z);
  G.rotation.y = yaw;
  c.kit.root.add(G);

  // 길(흙 띠) + 참 일곱(기둥·깃발) — 정적
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.copy(G.rotation);
  c.statics.add(st);
  const road = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.02, 0.22), c.M.earth);
  road.position.set(-0.25, 0.01, 0.12);
  st.add(road);
  const grass = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 - 0.1, 0.012, HD * 2 - 0.1), c.M.grass);
  grass.position.y = 0.006;
  st.add(grass);
  const chamPos: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const x = SEG_X(i);
    const hut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), c.M.hanji);
    hut.position.set(x, 0.07, -0.16);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.08, 4), c.M.roof);
    roof.position.set(x, 0.16, -0.16);
    roof.rotation.y = Math.PI / 4;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), c.M.wood);
    pole.position.set(x + 0.1, 0.15, -0.06);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.004), c.M.cloth);
    flag.position.set(x + 0.14, 0.27, -0.06);
    st.add(hut, roof, pole, flag);
    chamPos.push(new THREE.Vector3(x, 0, 0.12));
  }
  // 비둘기 집(동쪽 끝, 지역 +x)
  const loftPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), c.M.wood);
  loftPole.position.set(LOFT_X, 0.25, -0.2);
  const loft = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.2), c.M.woodLight);
  loft.position.set(LOFT_X, 0.58, -0.2);
  const loftRoof = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.12, 4), c.M.roof);
  loftRoof.position.set(LOFT_X, 0.73, -0.2);
  loftRoof.rotation.y = Math.PI / 4;
  st.add(loftPole, loft, loftRoof);

  // 움직이는 것: 달리는 사람(보발) / 말 탄 사람(기발), 문서 가방, 비둘기
  const runner = new THREE.Group();
  G.add(runner);
  const walker = person(c.M.clothDark, 0.2);
  runner.add(walker);
  const horse = new THREE.Group();
  const hb = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.12, 3, 8), c.M.woodDark);
  hb.rotation.z = Math.PI / 2;
  hb.position.y = 0.1;
  const hh = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.05, 3, 8), c.M.woodDark);
  hh.position.set(0.1, 0.15, 0);
  hh.rotation.z = -0.7;
  horse.add(hb, hh);
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of [[-0.06, 0.025], [-0.06, -0.025], [0.06, 0.025], [0.06, -0.025]] as const) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.08, 6), c.M.woodDark);
    l.position.set(lx, 0.04, lz);
    legs.push(l);
    horse.add(l);
  }
  const rider = person(c.M.clothDark, 0.13);
  rider.position.set(-0.01, 0.1, 0);
  horse.add(rider);
  runner.add(horse);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.02), c.M.brass);
  runner.add(bag);
  // 참에서 바꾸면 옷 색이 바뀌어 새 사람·말이 이어 달리는 것이 보이게(말 몸빛도 함께)
  let fresh = 0;
  const crew: THREE.Mesh[] = [];
  for (const o of [walker, rider]) o.traverse((m) => (m as THREE.Mesh).isMesh && crew.push(m as THREE.Mesh));
  const horseBody = [hb, hh, ...legs];
  const setCrew = (k: number): void => {
    fresh = k;
    for (const m of crew) m.material = k % 2 ? c.M.cloth : c.M.clothDark;
    for (const m of horseBody) m.material = k % 2 ? c.M.wood : c.M.woodDark;
  };
  const pigeon = new THREE.Group();
  const pb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), c.M.hanji);
  pb.scale.set(1.4, 0.9, 0.9);
  const wings: THREE.Mesh[] = [];
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.004, 0.06), c.M.hanji);
    w.position.set(0, 0.01, 0.035 * s);
    wings.push(w);
    pigeon.add(w);
  }
  pigeon.add(pb);
  G.add(pigeon);
  const PIG_HOME = new THREE.Vector3(LOFT_X - 0.16, 0.54, -0.08);
  const PIG_FAR = new THREE.Vector3(-1.6, 0.12, 0.42);
  pigeon.position.copy(PIG_HOME);

  tags.add(T.title, [X, TOP + 1.2, Z + HD - 0.1], { yaw, color: A_COLOR });
  light(c, [X, 4.4, Z - 2.0], [X, TOP + 0.2, Z], { intensity: 150, angle: 0.55, color: 0xffe0b8 });

  // 상태
  let lv: 0 | 1 = 0;
  let mode = 1; // 0 = 한 사람이 끝까지, 1 = 참마다 바꾸기
  let ride = 0; // 0 = 기발, 1 = 보발
  let picks = new Set<number>([2, 4]); // 보통: 바꿀 참(1~5)
  let running = false;
  let pos = 0; // 0 ~ N−1 (참 사이 위치)
  let power = 1;
  let lastCham = 0;
  let stEl: Status | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;
  let pickRow: HTMLElement | null = null;
  let goBtn: HTMLButtonElement | null = null;
  let pigK = -1; // −1 집, 0~1 날아가는 중
  let pigAt: 'home' | 'far' = 'home';
  let lastNow = 0;
  const demo = new Demo();
  let demoBtn: HTMLButtonElement | null = null;
  let lvCh: { set(i: number): void } | null = null;
  let modeCh: { set(i: number): void } | null = null;
  let rideCh: { set(i: number): void } | null = null;
  const stopDemo = (): void => {
    demo.stop();
    if (demoBtn) demoBtn.textContent = TEXT.ui.demo;
  };
  const flyPigeon = (): void => {
    if (pigK >= 0) return;
    if (pigAt === 'home') {
      pigeon.position.copy(PIG_FAR);
      pigAt = 'far';
    }
    pigK = 0;
  };

  const place = (): void => {
    const i = Math.min(N - 2, Math.floor(pos));
    const u = pos - i;
    const a = chamPos[i]!;
    const b = chamPos[i + 1]!;
    runner.position.set(a.x + (b.x - a.x) * u, 0.02, a.z);
    walker.visible = ride === 1;
    horse.visible = ride === 0;
    bag.position.set(0, ride === 0 ? 0.2 : 0.14, 0.03);
  };
  const resetRun = (): void => {
    running = false;
    pos = 0;
    power = 1;
    lastCham = 0;
    setCrew(0);
    place();
    meter?.set(1, '100%');
    if (goBtn) goBtn.textContent = T.go;
  };
  place();

  const swapsAt = (i: number): boolean => mode === 1 && (lv === 0 || picks.has(i));
  const paintPicks = (): void => {
    if (!pickRow) return;
    pickRow.style.display = lv === 1 && mode === 1 ? 'flex' : 'none';
    [...pickRow.querySelectorAll('button')].forEach((b, k) => {
      const on = picks.has(k + 1);
      b.style.background = on ? '#d9823a' : '';
      b.style.color = on ? '#1a120c' : '';
    });
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: frontView(X, TOP + 0.25, Z, yaw, 3.7, 1.7),
    // 좁은 화면: 긴 길을 비스듬히 내려다보아 길이 깊이 쪽으로 놓이게(아래 절반은 창이 가림)
    viewPhone: (() => {
      const v = frontView(X, TOP + 0.25, Z, yaw + 1.0, 3.4, 2.4);
      v.target = [X, TOP - 0.7, Z];
      return v;
    })(),
    build(_x, p) {
      lvCh = levelChoice(p, (l) => {
        stopDemo();
        lv = l;
        resetRun();
        paintPicks();
        stEl?.set(T.hint, 'info');
      }, lv);
      modeCh = p.choices(T.modes, (i) => {
        stopDemo();
        mode = i;
        resetRun();
        paintPicks();
      }, mode);
      rideCh = p.choices(T.ride, (i) => {
        stopDemo();
        ride = i;
        resetRun();
      }, ride);
      pickRow = document.createElement('div');
      Object.assign(pickRow.style, { flexWrap: 'wrap', gap: '6px', margin: '4px 0' });
      const ph = document.createElement('div');
      ph.textContent = T.pickCham;
      Object.assign(ph.style, { width: '100%', font: `700 13px ${FONT}`, opacity: '0.85' });
      pickRow.appendChild(ph);
      for (let i = 1; i <= N - 2; i++) {
        const b = p.button(T.chamBtn(i), () => {
          if (picks.has(i)) picks.delete(i);
          else picks.add(i);
          paintPicks();
          resetRun();
        });
        pickRow.appendChild(b);
      }
      p.body.appendChild(pickRow);
      paintPicks();
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      goBtn = p.button(T.go, () => {
        stopDemo();
        if (running) {
          running = false;
          if (goBtn) goBtn.textContent = T.go;
          return;
        }
        if (pos >= N - 1 || power <= 0) resetRun();
        running = true;
        if (goBtn) goBtn.textContent = T.stop;
        stEl?.set(T.running, 'info');
      }, true);
      row.appendChild(goBtn);
      demoBtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          stopDemo();
          return;
        }
        // 시범: 참마다 바꾸는 이어 달리기(기발)가 마지막 참에 닿고 → 비둘기가 제 집으로
        lv = 0;
        mode = 1;
        ride = 0;
        lvCh?.set(0);
        modeCh?.set(1);
        rideCh?.set(0);
        paintPicks();
        resetRun();
        demo.start([
          { at: 0, run: () => ((running = true), goBtn && (goBtn.textContent = T.stop), stEl?.set(T.demoSteps[0]!, 'info')) },
          { at: 6, run: () => (flyPigeon(), stEl?.set(T.demoSteps[1]!, 'info')) },
          { at: 9.2, run: () => (stEl?.set(`${T.ok} ${T.pigeonOneWay} ${TEXT.ui.demoEnd}`, 'ok'), demoBtn && (demoBtn.textContent = TEXT.ui.demo)) }
        ]);
        demoBtn!.textContent = TEXT.ui.demoStop;
      });
      row.appendChild(demoBtn);
      row.appendChild(p.button(TEXT.ui.reset, () => {
        stopDemo();
        resetRun();
        stEl?.set(T.hint, 'info');
      }));
      p.body.appendChild(row);
      meter = p.meter(T.power);
      meter.set(power, `${Math.round(power * 100)}%`);
      stEl = statusLine(p);
      stEl.set(T.hint, 'info');
      // 비둘기
      subHead(p, T.tags.pigeon);
      p.button(T.pigeonFar, () => {
        stopDemo();
        flyPigeon();
      });
      p.body.appendChild(document.createElement('div'));
      // 숫자 카드(값 표)
      const card = document.createElement('div');
      Object.assign(card.style, { border: '2px solid #c9a24a', borderRadius: '12px', padding: '10px 12px', margin: '10px 0', font: `600 14px ${FONT}`, lineHeight: '1.55' });
      card.innerHTML = `<div style="font-weight:800;margin-bottom:4px">${T.numbers.title}</div>${T.numbers.rows.map((r) => `<div>· ${r}</div>`).join('')}`;
      p.body.appendChild(card);
    },
    notes: ['simple', T.powerNote, T.numbers.ri],
    more: `${T.also} ${T.more}`,
    update(dt0, t) {
      demo.update(dt0);
      // 프레임이 느려도 같은 빠르기로(실제 시계)
      const now = performance.now();
      const dt = Math.min(0.25, (now - (lastNow || now)) / 1000);
      lastNow = now;
      // 다리 흔들기(달릴 때)
      const sw = running ? Math.sin(t * 18) * 0.5 : 0;
      legs.forEach((l, k) => (l.rotation.z = k % 2 ? sw : -sw));
      walker.rotation.x = running ? Math.sin(t * 16) * 0.08 : 0;
      if (running) {
        const speed = (ride === 0 ? 1.5 : 1.0) * (0.25 + 0.75 * Math.max(0, power));
        pos = Math.min(N - 1, pos + dt * speed);
        power -= dt * speed * DRAIN;
        const cham = Math.floor(pos + 1e-6);
        if (cham > lastCham) {
          lastCham = cham;
          if (cham < N - 1 && swapsAt(cham)) {
            power = 1;
            setCrew(fresh + 1);
            stEl?.set(T.swapAt(cham), 'info');
          }
        }
        if (mode === 0) power = Math.max(0.05, power);
        if (power <= 0) {
          power = 0;
          running = false;
          if (goBtn) goBtn.textContent = T.go;
          stEl?.set(T.badGap, 'bad');
        } else if (pos >= N - 1) {
          running = false;
          if (goBtn) goBtn.textContent = T.go;
          stEl?.set(mode === 0 ? T.bad : T.ok, mode === 0 ? 'bad' : 'ok');
        }
        meter?.set(Math.max(0, power), `${Math.round(Math.max(0, power) * 100)}%`);
        place();
      }
      // 비둘기: 먼 곳 → 집(제 집 쪽으로만)
      if (pigK >= 0) {
        pigK = Math.min(1, pigK + dt / 2.6);
        const e = pigK * pigK * (3 - 2 * pigK);
        pigeon.position.lerpVectors(PIG_FAR, PIG_HOME, e);
        pigeon.position.y += Math.sin(pigK * Math.PI) * 0.45;
        pigeon.rotation.y = 0;
        wings.forEach((w, k) => (w.rotation.x = (k ? 1 : -1) * Math.sin(t * 22) * 0.7));
        if (pigK >= 1) {
          pigK = -1;
          pigAt = 'home';
          wings.forEach((w) => (w.rotation.x = 0));
          stEl?.set(`${T.pigeonHome} ${T.pigeonOneWay}`, 'ok');
        }
      }
    },
    exit() {
      lastNow = 0;
      resetRun();
      pigK = -1;
      pigAt = 'home';
      pigeon.position.copy(PIG_HOME);
      stEl = null;
      meter = null;
      pickRow = null;
      goBtn = null;
      stopDemo();
      demoBtn = null;
      lvCh = modeCh = rideCh = null;
    }
  });
  void picks;
  picks = new Set(picks);
  addStation(c, { id: T.id, title: T.title, pos: [X, Z - 0.5], exp, reach: 3.0, bubbleY: 2.0 });
  return { stations: 1, update() {} };
}
