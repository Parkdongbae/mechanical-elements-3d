// ★ mobile-geo-orbit 정지 궤도 높이 맞추기(기둥 묶음: 어떻게 만들었나).
// 받침 위: 북극을 위로 둔 지구(자전함)와 적도면의 고리 둘(정지 궤도 약 35,786 km · 지피에스 위성 높이 약 20,200 km — 지구와 고리의
// 크기 비율은 실제에 맞춤), 높이를 바꿀 수 있는 위성 하나, 적도 위 「내 집」 표지(접시 안테나)와 집 → 위성 선, 위성이 집에서 벗어난 만큼의 호.
// 뒤판: 「내 집 접시 안테나에서 본 하늘」(동 ↔ 머리 위 ↔ 서 반원에 위성 자리와 지나온 자국) + 한 바퀴 도는 시간(계산한 값).
// 도는 시간은 일반 물리 상수로 케플러 식 T = 2π √(a³ / GM) — 35,786 km 에서 약 23시간 56분(항성일 86,164초와 3초 차이).
// 체험: 높이 손잡이 → 「하루 돌려 보기」(지구 한 바퀴 = 8초) → 낮으면 앞질러 가고, 높으면 뒤처지고, 맞으면 하늘의 한 점에 멈춤.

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
  roundPlinth,
  Board,
  skyBack,
  SKY_INK,
  levelChoice,
  Demo,
  addNote,
  testHook,
  localToWorld,
  ORBIT,
  SIGNAL,
  OK_COLOR,
  BAD_COLOR,
  B_COLOR,
  rod
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, textSprite } from '../../../../../musk/kit/text';
import { emissive } from '../../../../../musk/kit/mats';
import { NOTE } from '../../../../shared/note';
import { globe, commSat, periodSec, hm, EARTH_R_KM, SIDEREAL_DAY, GEO_KM, GPS_KM } from './util';

const S = TEXT.geo;
const SLOT = SLOTS['mobile-geo-orbit']!;
/** 받침 윗면 높이와 모형(적도면) 높이 */
const TOP = 0.5;
const MY = 1.05;
/** 지구 반지름(m) — 고리 반지름은 실제 비율로 (6378 + h) / 6378 × RE */
const RE = 0.3;
const H_MIN = 2000;
const H_MAX = 45000;
/** 하루(지구 한 바퀴)를 몇 초에 보여 주나 */
const DAY_SEC = 8;
/** 맞았다고 보는 높이 차이(km) */
const TOL = 300;
/** 쉬움에서 고리가 빛나기 시작하는 높이 차이(km) */
const NEAR = 1500;

const rOf = (hKm: number): number => ((EARTH_R_KM + hKm) / EARTH_R_KM) * RE;

export function buildGeo(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  roundPlinth(c, X, Z, 2.62, TOP);
  const G = new THREE.Group();
  G.position.set(X, MY, Z);
  G.rotation.y = yaw;
  k.root.add(G);

  // ── 지구(자전) + 내 집(적도 위, 지구와 함께 돈다) ──
  const spin = new THREE.Group();
  G.add(spin);
  spin.add(globe(c, RE, 64));
  const house = new THREE.Group();
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.045), c.P.get('mo:house', () => new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.6 })));
  hb.position.y = 0.0175;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.03, 4), c.P.get('mo:roof', () => emissive(0xff8a3d, c.bright ? 1.2 : 2.0)));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.05;
  house.add(hb, roof);
  // 집은 지구 겉(+z 쪽 적도)에 세운다: 집의 위 = 지구 바깥
  house.position.set(0, 0, RE);
  house.rotation.x = Math.PI / 2;
  spin.add(house);
  const houseTag = textSprite(S.tags.house, 0.07, { size: 40, weight: 800, color: '#fff3e0', bg: 'rgba(60,30,10,0.82)', pad: 10, radius: 12 });
  houseTag.position.set(0, 0.1, RE + 0.12);
  spin.add(houseTag);

  // ── 고리 둘(적도면) ──
  const geoMat = c.P.get('mo:geoRing', () => emissive(ORBIT, c.bright ? 1.4 : 2.4)) as THREE.MeshStandardMaterial;
  const okMat = c.P.get('mo:geoRingOk', () => emissive(OK_COLOR, c.bright ? 2.4 : 3.4));
  const geoRing = new THREE.Mesh(new THREE.TorusGeometry(rOf(GEO_KM), 0.008, 6, 180), geoMat);
  geoRing.rotation.x = Math.PI / 2;
  G.add(geoRing);
  const gpsRing = new THREE.Mesh(new THREE.TorusGeometry(rOf(GPS_KM), 0.005, 5, 140), c.P.get('mo:gpsRing', () => emissive(SIGNAL, c.bright ? 1.0 : 1.8)));
  gpsRing.rotation.x = Math.PI / 2;
  G.add(gpsRing);
  // 적도(지구 겉 가는 띠)
  const eq = new THREE.Mesh(new THREE.TorusGeometry(RE * 1.004, 0.0025, 4, 96), c.P.get('mo:eq', () => emissive(0xffffff, c.bright ? 0.8 : 1.4)));
  eq.rotation.x = Math.PI / 2;
  G.add(eq);

  // ── 위성(높이에 따라 반지름이 바뀜) ──
  const satPivot = new THREE.Group();
  G.add(satPivot);
  const sat = commSat(c, 0.05);
  satPivot.add(sat);
  const satTag = textSprite(S.tags.sat, 0.06, { size: 40, weight: 800, color: '#fff6dc', bg: 'rgba(40,30,0,0.8)', pad: 10, radius: 12 });
  satPivot.add(satTag);

  // ── 집 → 위성 선, 벗어난 만큼의 호 ──
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const lineMat = new THREE.LineBasicMaterial({ color: OK_COLOR, transparent: true, opacity: 0.95 });
  const link = new THREE.Line(lineGeo, lineMat);
  link.frustumCulled = false;
  G.add(link);
  const ARC_N = 96;
  const arcGeo = new THREE.BufferGeometry().setFromPoints(new Array(ARC_N).fill(0).map(() => new THREE.Vector3()));
  const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: BAD_COLOR, transparent: true, opacity: 0.9 }));
  arc.frustumCulled = false;
  G.add(arc);

  // ── 받침 위 꾸밈(정적): 모형 기둥 + 북극 쪽 표시 ──
  c.statics.add(rod([X, TOP, Z], [X, MY - RE + 0.01, Z], 0.03, c.M.alu, 10));
  // 뒤판 기둥
  for (const s of [-0.85, 0.85]) c.statics.add(rod(localToWorld(X, Z, yaw, s, TOP, -2.25), localToWorld(X, Z, yaw, s, 2.75, -2.25), 0.025, c.M.alu, 8));

  // ── 하늘 창(뒤판) ──
  let h = 12000;
  let level: 0 | 1 = 0;
  let simT = 0; // 하루 안의 시각(초, 0 ~ SIDEREAL_DAY)
  let running = false;
  let ranOnce = false;
  let ambient = 0; // 걸을 때 천천히 도는 몫(초)
  const trail: number[] = []; // 하늘 창의 지나온 자국(θ, 라디안)
  let result: 'none' | 'ok' | 'low' | 'high' = 'none';
  const earthAng = (t: number): number => (t / SIDEREAL_DAY) * Math.PI * 2;
  const satAng = (t: number): number => (t / periodSec(h)) * Math.PI * 2;
  /** 위성이 집보다 동쪽으로 앞선 각(라디안, −π ~ π) */
  const lead = (t: number): number => {
    let d = satAng(t) - earthAng(t);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return d;
  };
  /** 집 하늘에서 위성 자리: 동쪽 지평선에서 잰 각 θ(0 = 동, π/2 = 머리 위, π = 서), 보이면 visible */
  const skyAt = (d: number): { th: number; vis: boolean } => {
    const a = (EARTH_R_KM + h) / EARTH_R_KM;
    const upC = a * Math.cos(d) - 1;
    const eastC = a * Math.sin(d);
    return { th: Math.atan2(upC, eastC), vis: upC > 0 };
  };
  const sky = new Board(900, 560, 1.6, 1.0, (g, w, hh) => paintSky(g, w, hh), 0.75);
  function paintSky(g: CanvasRenderingContext2D, w: number, hh: number): void {
    skyBack(g, w, hh);
    g.fillStyle = SKY_INK;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.font = `900 34px ${FONT}`;
    g.fillText(S.skyTitle, w / 2, 18, w - 40);
    const cx = w / 2;
    const base = 400;
    const rr = 270;
    // 땅
    g.fillStyle = '#1d3a2a';
    g.fillRect(20, base, w - 40, 60);
    g.strokeStyle = '#9fd3b0';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(20, base);
    g.lineTo(w - 20, base);
    g.stroke();
    // 하늘 반원(점선)
    g.setLineDash([10, 10]);
    g.strokeStyle = 'rgba(200,220,255,0.45)';
    g.beginPath();
    g.arc(cx, base, rr, Math.PI, 0);
    g.stroke();
    g.setLineDash([]);
    g.font = `800 26px ${FONT}`;
    g.fillStyle = SKY_INK;
    g.textBaseline = 'middle';
    g.fillText(S.east, cx + rr + 30, base - 18);
    g.fillText(S.west, cx - rr - 30, base - 18);
    g.fillText(S.up, cx, base - rr - 22);
    // 접시 안테나(가운데 아래)
    g.fillStyle = '#e9edf1';
    g.beginPath();
    g.ellipse(cx, base - 26, 34, 16, 0, Math.PI, 0);
    g.fill();
    g.fillRect(cx - 4, base - 28, 8, 28);
    // 지나온 자국
    g.fillStyle = css(ORBIT);
    for (let i = 0; i < trail.length; i++) {
      const th = trail[i]!;
      if (th <= 0 || th >= Math.PI) continue;
      g.globalAlpha = 0.15 + (0.6 * i) / Math.max(1, trail.length);
      g.beginPath();
      g.arc(cx + Math.cos(th) * rr, base - Math.sin(th) * rr, 5, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // 지금 위성 자리
    const now = skyAt(lead(simT));
    if (now.vis) {
      const px = cx + Math.cos(now.th) * rr;
      const py = base - Math.sin(now.th) * rr;
      g.strokeStyle = css(result === 'ok' ? OK_COLOR : SIGNAL);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx, base - 30);
      g.lineTo(px, py);
      g.stroke();
      g.fillStyle = css(ORBIT);
      g.beginPath();
      g.arc(px, py, 13, 0, Math.PI * 2);
      g.fill();
      g.fillRect(px - 30, py - 3, 60, 6);
    } else {
      g.fillStyle = '#ffb4a8';
      g.font = `800 24px ${FONT}`;
      g.fillText(S.below, cx, base - rr * 0.5, w - 80);
    }
    // 아래 줄: 한 바퀴 도는 시간(계산한 값)
    g.fillStyle = SKY_INK;
    g.textBaseline = 'middle';
    g.font = `800 28px ${FONT}`;
    g.fillText(`${S.height} ${S.km(h)} · ${S.period} ${hm(periodSec(h))}`, cx, base + 32, w - 40);
    g.font = `700 22px ${FONT}`;
    g.fillStyle = '#b9c9e8';
    g.fillText(NOTE.calc, cx, hh - 34);
  }
  const skyPos = localToWorld(X, Z, yaw, 0, 2.2, -2.22);
  sky.mesh.position.set(...skyPos);
  sky.mesh.rotation.y = yaw;
  k.root.add(sky.mesh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.06, 0.03), c.M.frame);
  back.position.set(...localToWorld(X, Z, yaw, 0, 2.2, -2.25));
  back.rotation.y = yaw;
  c.statics.add(back);

  // 이름표(정적)
  tags.add(S.tags.geo, localToWorld(X, Z, yaw, 0, MY + 0.06, rOf(GEO_KM) + 0.02), { yaw, color: ORBIT });
  tags.add(S.tags.gps, localToWorld(X, Z, yaw, -0.55, MY + 0.06, rOf(GPS_KM) * 0.84), { yaw, color: SIGNAL });
  tags.add(S.tags.earth, localToWorld(X, Z, yaw, 0, MY + RE + 0.08, 0), { yaw, color: B_COLOR });
  light(c, [X, ROOM_H - 0.4, Z + 3.2], [X, MY, Z], { intensity: 200, angle: 0.5, lens: 'cool', color: 0xe8f0ff, shadow: true });

  // ── 그리기 ──
  const tmp = new THREE.Vector3();
  const place = (): void => {
    const r = rOf(h);
    spin.rotation.y = earthAng(simT);
    const sa = satAng(simT);
    satPivot.rotation.y = sa;
    sat.position.set(0, 0, r);
    sat.rotation.y = Math.PI;
    satTag.position.set(0, 0.1, r);
    // 집(지구 +z 쪽) → 위성: G 좌표
    const ha = earthAng(simT);
    const hx = Math.sin(ha) * RE;
    const hz = Math.cos(ha) * RE;
    const sx = Math.sin(sa) * r;
    const sz = Math.cos(sa) * r;
    const pos = lineGeo.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, hx, 0.02, hz);
    pos.setXYZ(1, sx, 0, sz);
    pos.needsUpdate = true;
    const d = lead(simT);
    const vis = skyAt(d).vis;
    lineMat.color.set(result === 'ok' || Math.abs(d) < 0.05 ? OK_COLOR : vis ? SIGNAL : BAD_COLOR);
    lineMat.opacity = vis ? 0.95 : 0.35;
    // 호: 집 바로 위(반지름 r, 각 ha) → 위성(각 sa) — 벗어난 만큼
    const ap = arcGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < ARC_N; i++) {
      const u = i / (ARC_N - 1);
      const a = ha + d * u;
      tmp.set(Math.sin(a) * r, 0.004, Math.cos(a) * r);
      ap.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    ap.needsUpdate = true;
    arc.visible = Math.abs(d) > 0.02;
    // 쉬움: 맞는 높이 가까이면 고리가 연두색
    geoRing.material = level === 0 && Math.abs(h - GEO_KM) < NEAR ? okMat : geoMat;
  };
  place();

  // ── 체험 ──
  let status: Status | null = null;
  let readEl: HTMLElement | null = null;
  let slider: { el: HTMLElement; set(v: number): void } | null = null;
  let levelUi: { set(i: number): void } | null = null;
  let dayBtn: HTMLButtonElement | null = null;
  let demoBtn: HTMLButtonElement | null = null;
  const demo = new Demo();
  let tween: { from: number; to: number; t: number; dur: number } | null = null;
  const lapsText = (): string => (SIDEREAL_DAY / periodSec(h)).toFixed(h > 30000 && h < 42000 ? 2 : 1);
  const readout = (): void => {
    if (readEl) readEl.textContent = `${S.period}: ${hm(periodSec(h))} · ${S.laps(lapsText())} (${NOTE.calc})`;
  };
  const verdict = (): 'ok' | 'low' | 'high' => (Math.abs(h - GEO_KM) <= TOL ? 'ok' : h < GEO_KM ? 'low' : 'high');
  const setH = (v: number, fromUi = false): void => {
    h = Math.max(H_MIN, Math.min(H_MAX, v));
    if (!fromUi) slider?.set(h);
    running = false;
    simT = 0;
    trail.length = 0;
    result = 'none';
    if (dayBtn) dayBtn.textContent = ranOnce ? S.dayAgain : S.day;
    readout();
    place();
    sky.redraw();
    if (!demo.running) status?.set(level === 0 && Math.abs(h - GEO_KM) < NEAR ? S.easyNote : S.hint);
  };
  const runDay = (): void => {
    simT = 0;
    trail.length = 0;
    result = 'none';
    running = true;
    ranOnce = true;
    if (dayBtn) dayBtn.textContent = S.dayAgain;
    status?.set(`${S.day} …`);
  };
  const finish = (): void => {
    running = false;
    result = verdict();
    // 맞음 범위 안이면 높이를 정지 궤도(35,786 km)에 붙인다 — 도는 시간도 약 23시간 56분으로 맞춰 보인다.
    // 손잡이 눈금은 50 km 라서 손잡이 값 대신 표시 글만 고쳐 쓴다(다음에 손잡이를 움직이면 손잡이 값으로 돌아간다).
    if (result === 'ok' && h !== GEO_KM) {
      h = GEO_KM;
      slider?.set(GEO_KM);
      const out = slider?.el.querySelector('output');
      if (out) out.textContent = `약 ${S.km(GEO_KM)}`;
      readout();
    }
    const msg = result === 'ok' ? S.ok : result === 'low' ? S.low : S.high;
    status?.set(msg, result === 'ok' ? 'ok' : 'bad');
    place();
    sky.redraw();
  };
  const startDemo = (): void => {
    level = 0;
    levelUi?.set(0);
    setH(8000);
    status?.set(`${TEXT.ui.demo}: ${S.km(8000)}`);
    demo.start([
      { at: 0.4, run: () => runDay() },
      { at: 9.4, run: () => (tween = { from: 8000, to: 42000, t: 0, dur: 2.6 }) },
      { at: 12.4, run: () => runDay() },
      { at: 21.4, run: () => (tween = { from: 42000, to: GEO_KM, t: 0, dur: 2.4 }) },
      { at: 24.2, run: () => runDay() },
      { at: 33.4, run: () => status?.set(TEXT.ui.demoEnd, 'ok') }
    ]);
    if (demoBtn) demoBtn.textContent = TEXT.ui.demoStop;
  };
  const stopDemo = (): void => {
    demo.stop();
    tween = null;
    if (demoBtn) demoBtn.textContent = TEXT.ui.demo;
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: TEXT.satSix,
    sixStart: 'build',
    notes: ['calc', S.calcWhat, S.scaleNote, 'faster'],
    more: S.more,
    view: { pos: [X + 0.6, MY + 4.3, Z + 5.4], target: [X + 0.6, MY + 0.1, Z + 0.1] },
    viewPhone: { pos: [X, MY + 7.4, Z + 6.6], target: [X, MY - 1.2, Z + 0.4] },
    build(_x, p) {
      status = statusLine(p);
      levelUi = levelChoice(
        p,
        (lv) => {
          level = lv;
          stopDemo();
          setH(h);
          status?.set(lv === 0 ? S.easyNote : S.normalNote);
        },
        level
      );
      slider = p.slider({ label: S.height, min: H_MIN, max: H_MAX, step: 50, value: h, format: (v) => S.km(v), ends: S.heightEnds, onInput: (v) => {
        stopDemo();
        setH(v, true);
      } });
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      p.body.appendChild(row);
      dayBtn = p.button(ranOnce ? S.dayAgain : S.day, () => {
        stopDemo();
        runDay();
      }, true);
      const gpsBtn = p.button(S.gpsBtn, () => {
        stopDemo();
        setH(GPS_KM);
        status?.set(S.gpsInfo);
      });
      demoBtn = p.button(TEXT.ui.demo, () => (demo.running ? stopDemo() : startDemo()));
      row.append(dayBtn, gpsBtn, demoBtn);
      readEl = p.text('', 'mk-exp-note');
      addNote(p, 'calc');
      readout();
      status.set(S.hint);
    },
    update(dt) {
      demo.update(dt);
      if (!demo.running && demoBtn && demoBtn.textContent === TEXT.ui.demoStop) demoBtn.textContent = TEXT.ui.demo;
      if (tween) {
        tween.t += dt;
        const u = Math.min(1, tween.t / tween.dur);
        const e = u * u * (3 - 2 * u);
        const v = tween.from + (tween.to - tween.from) * e;
        h = v;
        slider?.set(Math.round(v / 50) * 50);
        readout();
        place();
        sky.redraw();
        if (u >= 1) {
          tween = null;
          setH(Math.round(v));
        }
      }
    },
    exit() {
      stopDemo();
      status = null;
      readEl = null;
      slider = null;
      levelUi = null;
      dayBtn = null;
      demoBtn = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 2.9], exp, reach: 3.0, bubbleY: 2.4 });
  testHook(S.id, {
    low: () => {
      stopDemo();
      setH(9000);
      runDay();
    },
    high: () => {
      stopDemo();
      setH(42000);
      runDay();
    },
    ok: () => {
      stopDemo();
      setH(GEO_KM);
      runDay();
    },
    gps: () => {
      stopDemo();
      setH(GPS_KM);
      runDay();
    },
    demo: () => startDemo()
  });
  // 검산(개발 때만): 35,786 km 의 도는 시간과 항성일
  if (import.meta.env.DEV) {
    const w = window as unknown as { __mobileGeo?: object };
    w.__mobileGeo = { periodGeo: periodSec(GEO_KM), periodGps: periodSec(GPS_KM), sidereal: SIDEREAL_DAY, state: () => ({ h, simT, running, result }) };
  }

  let skyTick = 0;
  return {
    stations: 1,
    update(dt) {
      if (running) {
        simT += (SIDEREAL_DAY / DAY_SEC) * dt;
        if (simT >= SIDEREAL_DAY) {
          simT = SIDEREAL_DAY;
          finish();
        }
      } else if (!ranOnce && !tween) {
        // 걷는 동안: 지금 높이로 천천히(하루 = 40초) 돌려 전시물이 살아 있게
        ambient += dt;
        simT = ((ambient / 40) * SIDEREAL_DAY) % SIDEREAL_DAY;
      }
      place();
      skyTick += dt;
      if (skyTick > (running ? 0.05 : 0.25)) {
        skyTick = 0;
        if (running) {
          const s = skyAt(lead(simT));
          trail.push(s.vis ? s.th : -1);
          if (trail.length > 90) trail.shift();
        }
        sky.redraw();
      }
    }
  };
}
