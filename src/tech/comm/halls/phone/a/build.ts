// phone-build 전화기 속을 열어 보면(기둥 묶음 ② 어떻게 만들었나 · 원리 체험) — 벨 특허 그림 7 의 짜임을 단순하게 그린 모형.
// 보내는 쪽(송화기, 서쪽)과 받는 쪽(수화기, 동쪽): 떨림판 · 떨림판에 붙은 쇳조각 · 전자석(코일) · 전지 · 선 두 줄(값 표 V2-005~007).
// 흐름이 끝까지 이어진다: 목소리의 떨림(입 앞 물결) → 떨림판 → 쇳조각이 전자석 앞에서 떨림 → 코일의 전류 세기가 오르내림(선 위 점의 크기)
//   → 선 → 받는 쪽 전자석 → 받는 쪽 쇳조각·떨림판이 같은 모양으로 떨림 → 소리(귀 쪽 물결). 위 띠판은 이 일곱 단계를 차례로 밝힌다.
// 부품 떼기(선·전자석·전지)를 하면 전류의 세기가 오르내리지 못해 그래프가 평평해진다. 말하는 세기·높낮이 손잡이로 물결 모양이 바뀐다.
// 보통: 이름표를 끄고 흐름 순서 맞히기. 크기는 실제와 다르고(값 표에 치수 없음) 떨림은 크게 키워 보인다.

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  Exp,
  Demo,
  addStation,
  statusLine,
  holdButton,
  levelChoice,
  subHead,
  light,
  hangPhoto,
  panelPhotos,
  woodPlinth,
  rod,
  voice,
  ease,
  frontView,
  tagSheet,
  Board,
  creamBack,
  inkCss,
  A_COLOR,
  CURRENT,
  SOUND,
  OK_COLOR,
  BAD_COLOR,
  type Status
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { SoundRings, ScopeBoard, FlowLoop, testHook, unlit } from './util';
import type { Part } from './index';

const S = TEXT.build;
const SLOT = SLOTS['phone-build']!;
const TOP = 0.78; // 받침 윗면
const CXS = -1.05; // 보내는 쪽 가운데 x
const CXR = 1.05;
const AY = 1.08; // 전자석 축 높이

export function buildBuild(c: Ctx, _tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  k.root.add(G);
  const st = new THREE.Group();
  st.position.set(X, 0, Z);
  c.statics.add(st);
  woodPlinth(c, X, Z, 1.75, 0.55, TOP);

  /** 전화기 한 대: o = 바깥쪽 방향(보내는 쪽 −1, 받는 쪽 +1). 움직이는 것(떨림판·쇳조각·전자석)은 dyn 에, 나머지는 st 에 */
  const unit = (cx: number, o: 1 | -1, dyn: boolean) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.3), c.M.wood);
    base.position.set(cx, TOP + 0.03, 0);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.03), c.M.brass);
    post.position.set(cx - o * 0.12, TOP + 0.24, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.03), c.M.brass);
    arm.position.set(cx - o * 0.0, TOP + 0.41, 0);
    st.add(base, post, arm);
    // 떨림판을 잡는 황동 테 + 입·귀를 대는 나팔(에보나이트)
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 8, 28), c.M.brass);
    ringM.rotation.y = Math.PI / 2;
    ringM.position.set(cx + o * 0.11, AY, 0);
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.09, 24, 1, true), c.M.ebonite);
    horn.rotation.z = (-o * Math.PI) / 2; // 넓은 쪽이 바깥
    horn.position.set(cx + o * 0.165, AY, 0);
    const hornStand = new THREE.Mesh(new THREE.BoxGeometry(0.02, AY - TOP - 0.06, 0.02), c.M.brass);
    hornStand.position.set(cx + o * 0.11, (AY + TOP) / 2 - 0.03, 0);
    st.add(ringM, horn, hornStand);
    // 전자석: 쇠심 + 감은 코일
    const mag = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.17, 12), c.M.iron);
    core.rotation.z = Math.PI / 2;
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.11, 20), c.M.coil);
    coil.rotation.z = Math.PI / 2;
    mag.add(core, coil);
    mag.position.set(cx - o * 0.01, AY, 0);
    // 쇳조각(떨림판에 붙음) · 떨림판
    const iron = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.07, 0.05), c.M.iron);
    iron.position.set(cx + o * 0.088, AY, 0);
    const dia = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.004, 28), c.P.get('ph:membrane', () => new THREE.MeshStandardMaterial({ color: 0xc9b27a, roughness: 0.55, metalness: 0.1 })));
    dia.rotation.z = Math.PI / 2;
    dia.position.set(cx + o * 0.1, AY, 0);
    if (dyn) G.add(mag, iron, dia);
    else st.add(mag);
    if (!dyn) G.add(iron, dia);
    return { mag, iron, dia, irestX: iron.position.x, drestX: dia.position.x };
  };
  const snd = unit(CXS, -1, true);
  const rcv = unit(CXR, 1, false);

  // 전지(유리병 전지)
  const bat = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 18), c.M.glass);
  jar.position.y = 0.09;
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.12, 18), c.P.get('ph:batLiquid', () => new THREE.MeshStandardMaterial({ color: 0x6f8fa0, roughness: 0.3 })));
  liquid.position.y = 0.065;
  const zn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), c.M.iron);
  zn.position.set(-0.03, 0.14, 0);
  const cu = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), c.M.copper);
  cu.position.set(0.03, 0.14, 0);
  bat.add(jar, liquid, zn, cu);
  bat.position.set(-0.05, TOP, -0.3);
  G.add(bat);

  // 선: 닫힌 고리(전지 + → 받는 쪽 코일 → 위쪽 선 → 보내는 쪽 코일 → 전지 −). 위쪽 긴 선은 떼어 낼 수 있게 따로
  const P = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const loop = [
    P(-0.02, TOP + 0.27, -0.3),
    P(0.3, TOP + 0.05, -0.32),
    P(CXR - 0.2, TOP + 0.05, -0.2),
    P(CXR - 0.02, AY - 0.05, -0.05),
    P(CXR - 0.02, AY + 0.05, -0.05),
    P(CXR - 0.2, 1.32, -0.14),
    P(0, 1.36, -0.14),
    P(CXS + 0.2, 1.32, -0.14),
    P(CXS + 0.02, AY + 0.05, -0.05),
    P(CXS + 0.02, AY - 0.05, -0.05),
    P(CXS + 0.2, TOP + 0.05, -0.2),
    P(-0.4, TOP + 0.05, -0.32),
    P(-0.08, TOP + 0.27, -0.3)
  ];
  const wireCurve = new THREE.CatmullRomCurve3(loop, true, 'catmullrom', 0.05);
  // 위쪽 선(5 → 7번 점 근처)과 나머지를 나눠 관으로
  const tubeOf = (u0: number, u1: number): THREE.TubeGeometry => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) pts.push(wireCurve.getPointAt(u0 + ((u1 - u0) * i) / 40));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.006, 6, false);
  };
  const U_LINE0 = 0.42;
  const U_LINE1 = 0.66;
  st.add(new THREE.Mesh(tubeOf(0, U_LINE0), c.M.cord), new THREE.Mesh(tubeOf(U_LINE1, 1), c.M.cord));
  const lineWire = new THREE.Mesh(tubeOf(U_LINE0, U_LINE1), c.M.cord);
  G.add(lineWire);
  // 선 받침 기둥(황동)
  for (const x of [-0.5, 0.5]) st.add(rod([x, TOP, -0.14], [x, 1.36, -0.14], 0.008, c.M.brass, 6));

  // 전류 점(고리를 따라 흐름, 크기 = 전류의 세기)
  const flow = new FlowLoop(c, loop, 46, 0.013);
  G.add(flow.mesh);
  // 소리 물결: 입 앞(서쪽에서 들어옴) · 귀 쪽(동쪽으로 나감)
  const ringIn = new SoundRings(c.M.sound, P(CXS - 0.42, AY, 0), P(1, 0, 0), 0.22, 0.03, 3);
  const ringOut = new SoundRings(c.M.sound, P(CXR + 0.2, AY, 0), P(1, 0, 0), 0.22, 0.03, 3);
  G.add(ringIn.mesh, ringOut.mesh);

  // 위 띠판: 일곱 단계
  const steps = S.steps;
  let lit = 0;
  let broken = -1; // 끊긴 단계(그 뒤는 빨갛게)
  const strip = new Board(1400, 170, 2.9, 0.352, () => {}, c.bright ? 0.4 : 0.7);
  if (c.bright) unlit(strip);
  // 띠판은 그래프판(1.13~1.99) 위로 띄워 그래프 윗부분을 가리지 않게
  strip.mesh.position.set(0, 2.21, -0.38);
  G.add(strip.mesh);
  const drawStrip = (): void =>
    strip.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      const n = steps.length;
      const bw = (w - 40) / n;
      steps.forEach((s, i) => {
        const x = 20 + i * bw;
        const on = i < lit;
        const bad = broken >= 0 && i >= broken;
        g.fillStyle = bad ? css(BAD_COLOR) + '33' : on ? css(i === 0 || i === n - 1 ? SOUND : i >= 2 && i <= 4 ? CURRENT : A_COLOR) : c.bright ? '#e4d6ba' : '#3a2e22';
        roundRect(g, x + 8, 26, bw - 40, h - 52, 14);
        g.fill();
        g.fillStyle = on && !bad ? '#1c130c' : inkCss(c.bright);
        g.font = `800 ${s.length > 6 ? 26 : 30}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(s, x + bw / 2 - 12, h / 2, bw - 48);
        if (i < n - 1) {
          g.fillStyle = inkCss(c.bright);
          g.beginPath();
          g.moveTo(x + bw - 26, h / 2 - 12);
          g.lineTo(x + bw - 8, h / 2);
          g.lineTo(x + bw - 26, h / 2 + 12);
          g.fill();
        }
      });
    });
  drawStrip();
  // 그래프판(가운데 뒤)
  const scope = new ScopeBoard(c.bright, [
    [S.graphSend, SOUND],
    [S.graph, CURRENT],
    [S.graphRecv, SOUND]
  ], 1.0, 0.86, 140);
  scope.board.mesh.position.set(0, 1.56, -0.46);
  G.add(scope.board.mesh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.92, 0.03), c.M.wood);
  back.position.set(0, 1.56, -0.48);
  st.add(back);
  st.add(rod([0, TOP, -0.48], [0, 1.1, -0.48], 0.02, c.M.brass, 8));
  st.add(rod([-1.4, TOP, -0.4], [-1.4, 2.4, -0.4], 0.018, c.M.brass, 8), rod([1.4, TOP, -0.4], [1.4, 2.4, -0.4], 0.018, c.M.brass, 8));

  // 이름표(쉬움: 켜 둠 / 보통: 끔) — 한 판
  const tagMesh = tagSheet(
    [
      { text: S.tags.send, pos: [CXS, 1.47, 0.05], color: A_COLOR },
      { text: S.tags.recv, pos: [CXR, 1.47, 0.05], color: A_COLOR },
      { text: S.tags.diaphragm, pos: [CXS - 0.12, AY + 0.17, 0.12], color: A_COLOR },
      { text: S.tags.iron, pos: [CXS - 0.02, AY - 0.13, 0.14], color: A_COLOR },
      { text: S.tags.magnet, pos: [CXS + 0.12, AY + 0.1, 0.16], color: A_COLOR },
      { text: S.tags.battery, pos: [-0.05, TOP + 0.36, -0.2], color: A_COLOR },
      { text: S.tags.line, pos: [0.78, 1.1, -0.1], color: A_COLOR } // 그래프판 아래(판을 가리지 않게)
    ],
    0.042
  );
  G.add(tagMesh);
  // 떼어 보기(보내는 쪽 부품 + 전지)
  const ex = new Explode(
    [
      { obj: snd.dia, dir: [-1, 0, 0.2], dist: 0.3, label: S.tags.diaphragm },
      { obj: snd.iron, dir: [-0.5, -0.6, 0.4], dist: 0.2, label: S.tags.iron, labelOffset: [0, -0.08, 0] },
      { obj: snd.mag, dir: [0, 1, 0.4], dist: 0.22, label: S.tags.magnet },
      { obj: bat, dir: [0, 0, 1], dist: 0.45, label: S.tags.battery, labelOffset: [0, 0.32, 0] }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.05 }
  );
  G.add(ex.labels);
  light(c, [X + 1.0, ROOM_H - 0.4, Z + 2.8], [X, 1.2, Z], { intensity: 200, angle: 0.42, shadow: true });
  hangPhoto(c, S.id, [X - 2.6, 1.7, -11.85], 0, 0.8);

  // ── 상태 ──
  let loud = 0.7;
  let pitch = 0.4;
  let talking = false;
  let removed = 0; // 0 다 붙임 · 1 선 · 2 전자석 · 3 전지
  let t = 0;
  let stepT = 0;
  let amp = 0; // 보내는 쪽 떨림 크기(부드럽게)
  let level: 0 | 1 = 0;
  let status: Status | null = null;
  let lastMsg = '';
  let okT = 0;
  let orderBox: HTMLElement | null = null;
  let orderNext = 0;
  const demo = new Demo();
  const hist: number[] = new Array(40).fill(0); // 선을 따라 가는 늦음(점 크기용)
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };
  const circuitOk = (): boolean => removed === 0;
  const applyRemoved = (): void => {
    lineWire.visible = removed !== 1;
    snd.mag.visible = removed !== 2;
    bat.visible = removed !== 3;
    broken = removed === 0 ? -1 : removed === 3 ? 2 : removed === 1 ? 3 : 2;
    drawStrip();
    lastMsg = '';
  };
  const labelsOn = (): boolean => level === 0;

  let tick = 0;
  const step = (dt: number): void => {
    t += dt;
    amp = ease(amp, talking ? loud : 0, dt, 10);
    const s = voice(t, amp, pitch); // 보내는 쪽 소리(−1~1 정도)
    const cur = circuitOk() ? s * 0.9 : 0; // 전류 세기의 오르내림
    hist.pop();
    hist.unshift(cur);
    const r = circuitOk() ? hist[hist.length - 1]! : 0; // 받는 쪽은 조금 늦게
    // 떨림(크게 키워 보임)
    const ds = s * 0.012;
    snd.dia.position.x = snd.drestX + ds;
    snd.iron.position.x = snd.irestX + ds;
    rcv.dia.position.x = rcv.drestX + r * 0.012;
    rcv.iron.position.x = rcv.irestX + r * 0.012;
    // 전류 점: 전지가 있고 고리가 닫혔을 때만 흐름, 크기 = 바탕 전류 + 오르내림(선을 따라 늦게 퍼짐)
    flow.on = circuitOk();
    flow.size = (u) => 1 + 0.9 * (hist[Math.min(hist.length - 1, Math.floor(u * hist.length))] ?? 0);
    flow.speed = 0.1;
    flow.update(dt);
    ringIn.set(talking ? amp : 0);
    ringOut.set(circuitOk() && talking ? amp : 0);
    ringIn.update(dt, 1 + pitch);
    ringOut.update(dt, 1 + pitch);
    // 그래프(두 칸에 한 번)
    tick++;
    if (tick % 2 === 0) {
      scope.push([s, cur, r]);
      scope.draw();
    }
    // 단계 밝히기
    if (talking) {
      stepT += dt;
      const want = Math.min(steps.length, 1 + Math.floor(stepT / 0.35));
      const cap = broken >= 0 ? broken : steps.length;
      const nl = Math.min(want, cap);
      if (nl !== lit) {
        lit = nl;
        drawStrip();
      }
      if (stepT > 0.4) {
        if (removed === 3) say(S.noBattery, 'bad');
        else if (removed) say(S.cut, 'bad');
        else if (stepT > 1.6) {
          okT += dt;
          say(S.ok, 'ok');
        }
      }
    } else if (lit !== 0 && !talking) {
      stepT = 0;
      lit = 0;
      drawStrip();
    }
    ex.update(dt);
    tagMesh.visible = labelsOn() && ex.value < 0.12;
  };

  const buildOrder = (p: { body: HTMLElement }): void => {
    orderBox?.remove();
    if (level === 0) return;
    const box = document.createElement('div');
    orderBox = box;
    const h = document.createElement('p');
    h.textContent = S.orderHint;
    h.className = 'mk-exp-note';
    box.appendChild(h);
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px' });
    box.appendChild(row);
    const msg = document.createElement('p');
    box.appendChild(msg);
    orderNext = 0;
    const order = [3, 0, 5, 2, 6, 1, 4]; // 섞은 차례(늘 같게)
    for (const i of order) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.textContent = steps[i]!;
      b.addEventListener('click', () => {
        if (i === orderNext) {
          b.disabled = true;
          b.style.background = css(OK_COLOR);
          b.style.color = '#10160f';
          orderNext++;
          lit = orderNext;
          broken = -1;
          drawStrip();
          msg.textContent = orderNext >= steps.length ? S.orderOk : S.orderNext(orderNext, steps.length);
          if (orderNext >= steps.length) say(S.orderOk, 'ok');
        } else {
          msg.textContent = S.orderBad(steps[orderNext]!);
          say(S.orderBad(steps[orderNext]!), 'bad');
        }
      });
      row.appendChild(b);
    }
    p.body.insertBefore(box, status?.el.nextSibling ?? null);
  };

  let removeSeg: { set(i: number): void } | null = null;
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: S.six,
    notes: ['simple', 'size', 'bigger'],
    more: S.more,
    view: frontView(X + 0.35, 1.4, Z, 0, 3.4, 0.55),
    viewPhone: { pos: [X, 2.7, Z + 6.0], target: [X, 1.05, Z] },
    build(_x, p) {
      status = statusLine(p);
      say(S.hint);
      levelChoice(
        p,
        (l) => {
          level = l;
          buildOrder(p);
        },
        level
      );
      holdButton(p, S.talk, (d) => {
        demo.stop();
        talking = d;
        if (d) {
          stepT = 0;
          lastMsg = '';
        }
      });
      p.slider({ label: S.loud, min: 10, max: 100, value: Math.round(loud * 100), format: (v) => `${v}%`, ends: S.loudEnds, onInput: (v) => (loud = v / 100) });
      p.slider({ label: S.pitch, min: 0, max: 100, value: Math.round(pitch * 100), format: (v) => `${v}%`, ends: S.pitchEnds, onInput: (v) => (pitch = v / 100) });
      subHead(p, S.remove);
      removeSeg = p.choices(S.removeOpts, (i) => {
        removed = i;
        applyRemoved();
      }, removed);
      explodeSlider(p, ex, TEXT.ui.explode);
      p.button(TEXT.ui.demo, () => {
        removed = 0;
        removeSeg?.set(0);
        applyRemoved();
        demo.start([
          { at: 0, run: () => ((talking = true), (stepT = 0), (lastMsg = '')) },
          { at: 3.6, run: () => ((talking = false), say(TEXT.ui.demoEnd, 'ok')) }
        ]);
      });
      buildOrder(p);
      panelPhotos(p, S.id);
    },
    update(dt) {
      demo.update(dt);
      step(dt);
    },
    exit() {
      demo.stop();
      talking = false;
      removed = 0;
      applyRemoved();
      ex.set(0, true);
      lit = 0;
      drawStrip();
      scope.clear();
      scope.draw();
      status = null;
      orderBox = null;
        removeSeg = null;
      lastMsg = '';
      void okT;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 1.35], exp, reach: 2.8, bubbleY: 2.5 });
  flow.update(0);
  testHook(S.id, {
    ok: () => {
      removed = 0;
      applyRemoved();
      talking = true;
      stepT = 0;
    },
    fail: () => {
      removed = 3;
      removeSeg?.set(3);
      applyRemoved();
      talking = true;
      stepT = 0;
    }
  });
  return {
    stations: 1,
    update(dt) {
      // 체험 밖에서도 바탕 전류가 천천히 흐르는 모습(움직이는 까닭이 보이게)
      if (!status) {
        flow.on = true;
        flow.size = () => 1;
        flow.update(dt * 0.6);
      }
    }
  };
}
