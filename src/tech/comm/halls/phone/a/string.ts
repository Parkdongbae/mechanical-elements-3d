// phone-string 실 전화(원리 체험): 말하는 사람과 듣는 사람(얼굴 없는 인형)이 종이컵 두 개를 실로 잇고 선 모습.
// 말하기 → 입 앞 소리 물결 → 말하는 컵 바닥 떨림 → 실을 따라 가는 떨림 물결 → 듣는 컵 바닥 떨림 → 귀 앞 소리 물결.
// 실이 느슨하면 실이 처지고 물결이 중간에서 사라진다. 가운데를 잡으면 잡은 곳에서 멈춘다. 길수록 약해진다(보통에서 길이 조절).
// 숫자(약해지는 정도·들리는 기준)는 체험용으로 정한 모형 값이다.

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
  light,
  hangPhoto,
  panelPhotos,
  person,
  rod,
  ease,
  frontView,
  A_COLOR,
  type Status
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { SoundRings, Bendy, testHook } from './util';
import type { Part } from './index';

const S = TEXT.string;
const SLOT = SLOTS['phone-string']!;
const CY = 1.42; // 컵 높이(입·귀 높이)

export function buildString(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = SLOT.yaw;
  k.root.add(G);

  // 낮은 나무 단(정적)
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = SLOT.yaw;
  c.statics.add(st);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 1.1), c.M.woodLight);
  deck.position.y = 0.04;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.02, 1.14), c.M.brass);
  trim.position.y = 0.085;
  st.add(deck, trim);
  k.collider.addBox(X, Z, 1.75, 0.6);

  // 인형 둘(움직임: 길이에 따라 벌어짐)
  const talker = person(c.M.mannequin, 1.6);
  const listener = person(c.M.mannequin, 1.6);
  talker.rotation.y = Math.PI / 2; // +x 를 봄
  listener.rotation.y = -Math.PI / 2;
  // 팔(공용 인형에는 팔이 없어 컵이 떠 보였다): 한 팔은 컵을 입·귀 앞에 들고, 다른 팔은 아래로. 인형 좌표(앞 = +z, 발 = 원점)
  for (const who of [talker, listener]) {
    const sy = 1.36; // 어깨 높이(인형 키 1.6 m)
    who.add(
      rod([-0.2, sy, 0], [-0.17, 1.12, 0.17], 0.04, c.M.mannequin, 8),
      rod([-0.17, 1.12, 0.17], [-0.03, CY - 0.11, 0.28], 0.035, c.M.mannequin, 8),
      rod([0.2, sy, 0], [0.24, 0.8, 0.03], 0.04, c.M.mannequin, 8)
    );
  }
  G.add(talker, listener);

  // 종이컵(바닥이 서로를 봄 — 바닥에 실이 붙음). 원뿔대: 입구 넓고 바닥 좁음
  const cupMat = c.P.get('ph:cup', () => new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.75, side: THREE.DoubleSide }));
  const cupGeo = new THREE.CylinderGeometry(0.045, 0.034, 0.1, 20, 1, true);
  const bottomGeo = new THREE.CircleGeometry(0.034, 20);
  const mkCup = (dir: 1 | -1): { g: THREE.Group; bottom: THREE.Mesh } => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(cupGeo, cupMat);
    body.rotation.z = (dir * Math.PI) / 2; // 바닥(좁은 쪽)이 dir 방향(+x 또는 −x)
    const bottom = new THREE.Mesh(bottomGeo, c.M.sound);
    bottom.rotation.y = (dir * Math.PI) / 2;
    bottom.position.x = dir * 0.05;
    g.add(body, bottom);
    return { g, bottom };
  };
  const cupA = mkCup(1);
  const cupB = mkCup(-1);
  G.add(cupA.g, cupB.g);
  const strMat = c.P.get('ph:string', () => new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.8 }));
  const str = new Bendy(strMat, 0.004);
  str.mesh.position.y = CY;
  G.add(str.mesh);
  // 손(잡기 단추를 누르면 실 가운데에 나타남)
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), c.M.mannequin);
  hand.visible = false;
  G.add(hand);
  // 소리 물결(입 앞, 귀 앞)
  const ringIn = new SoundRings(c.M.sound, new THREE.Vector3(0, CY, 0), new THREE.Vector3(1, 0, 0), 0.16, 0.02, 3);
  const ringOut = new SoundRings(c.M.sound, new THREE.Vector3(0, CY, 0), new THREE.Vector3(1, 0, 0), 0.16, 0.02, 3);
  G.add(ringIn.mesh, ringOut.mesh);

  // 이름표(정적, 기본 길이 기준)
  const toW = (lx: number, ly: number, lz: number): [number, number, number] => {
    const v = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), SLOT.yaw);
    return [X + v.x, v.y, Z + v.z];
  };
  // 컵 이름표는 컵 아래·실 쪽(위에 두면 말하는 사람 머리와 겹쳤다)
  tags.add(S.tags.cup, toW(-0.42, CY - 0.19, 0.08), { yaw: SLOT.yaw, color: A_COLOR });
  tags.add(S.tags.string, toW(0, CY + 0.14, 0.05), { yaw: SLOT.yaw, color: A_COLOR });
  tags.add(S.tags.talk, toW(-1.25, 1.92, 0), { yaw: SLOT.yaw, color: A_COLOR });
  tags.add(S.tags.listen, toW(1.25, 1.92, 0), { yaw: SLOT.yaw, color: A_COLOR });
  light(c, [X + 1.4, ROOM_H - 0.4, Z + 2.6], [X, 1.2, Z], { intensity: 170, angle: 0.42 });
  hangPhoto(c, S.id, [X - 2.6, 1.7, -11.85], 0, 0.8);

  // ── 상태 ──
  let level: 0 | 1 = 0;
  let tension = 0.9;
  let len = 1.6; // 컵 사이 m
  let talking = false;
  let holding = false;
  let t = 0;
  let recv = 0; // 받는 컵 떨림(0~1)
  let front = 0; // 말을 시작한 뒤 물결 앞머리가 간 거리(0~1)
  let tv = tension; // 보이는 팽팽함(부드럽게)
  let status: Status | null = null;
  let meter: { set(k: number, t?: string): void } | null = null;
  let lenSlider: { el: HTMLElement; set(v: number): void } | null = null;
  let tenSlider: { set(v: number): void } | null = null;
  let holdBtn: HTMLButtonElement | null = null;
  let lastMsg = '';
  const demo = new Demo();

  /** 실을 따라 떨림이 얼마나 남는가(u: 0 말하는 컵 ~ 1 듣는 컵) — 체험용 모형 */
  const keep = (u: number): number => {
    if (holding && u > 0.5) return 0;
    const decay = (1 - tension) * 7 + 0.25 * len;
    return Math.exp(-decay * u);
  };
  const layout = (): void => {
    const h = len / 2;
    cupA.g.position.set(-h, CY, 0);
    cupB.g.position.set(h, CY, 0);
    talker.position.set(-h - 0.33, 0.09, 0);
    listener.position.set(h + 0.33, 0.09, 0);
    str.mesh.scale.x = len - 0.1;
    ringIn.mesh.position.set(-h - 0.22, 0, 0);
    ringOut.mesh.position.set(h + 0.06, 0, 0);
    hand.position.set(0, CY - 0.01, 0.02);
  };
  layout();
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };

  const step = (dt: number): void => {
    t += dt;
    tv = ease(tv, tension, dt, 6);
    front = talking ? Math.min(1, front + dt * 1.2) : Math.max(0, front - dt * 2);
    const a = talking ? 1 : 0;
    const f = 7;
    const sag = Math.pow(1 - tv, 2) * 0.22;
    str.setY((u) => {
      const sagY = -sag * Math.sin(Math.PI * u);
      if (!talking && front <= 0) return sagY;
      const reach = u <= front ? 1 : 0;
      const w = 0.012 * a * keep(u) * reach * Math.sin((u * 6 - t * f) * Math.PI * 2);
      return sagY + w;
    });
    const target = talking && front >= 1 ? keep(1) : 0;
    recv = ease(recv, target, dt, 5);
    // 컵 바닥 떨림
    const vibA = talking ? 0.006 * Math.sin(t * 40) : 0;
    const vibB = 0.006 * recv * Math.sin(t * 40 + 1);
    cupA.bottom.position.x = 0.05 + vibA;
    cupB.bottom.position.x = -0.05 + vibB;
    ringIn.set(talking ? 1 : 0);
    ringOut.set(recv > 0.12 ? recv : 0);
    ringIn.update(dt);
    ringOut.update(dt);
    meter?.set(recv, recv > 0.02 ? `${Math.round(recv * 100)}%` : '');
    if (talking && front >= 1) {
      if (holding) say(S.held, 'bad');
      else if (recv > 0.42) say(S.ok, 'ok');
      else if (tension < 0.55 && recv < 0.2) say(S.slack, 'bad');
      else if (recv < 0.42 && front >= 1 && t > 0) say(recv < 0.15 ? S.slack : S.weak, 'bad');
    }
  };

  const setTension = (v: number): void => {
    tension = v;
    tenSlider?.set(Math.round(v * 100));
  };
  const setLevel = (l: 0 | 1): void => {
    level = l;
    if (l === 0) {
      len = 1.6;
      layout();
    }
    if (lenSlider) lenSlider.el.style.display = l === 0 ? 'none' : '';
    say(l === 0 ? S.easyNote : S.normalNote);
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    notes: ['exp', 'simple'],
    more: S.also,
    view: frontView(X, 1.3, Z, SLOT.yaw, 3.6, 0.5),
    viewPhone: { pos: [X, 2.6, Z + 6.2], target: [X, 0.95, Z] },
    build(_x, p) {
      status = statusLine(p);
      say(S.hint);
      levelChoice(p, (l) => setLevel(l), level);
      tenSlider = p.slider({ label: S.tension, min: 0, max: 100, value: Math.round(tension * 100), format: (v) => `${v}%`, ends: S.tensionEnds, onInput: (v) => (tension = v / 100) });
      lenSlider = p.slider({ label: S.length, min: 12, max: 26, value: Math.round(len * 10), format: (v) => `${(v / 10).toFixed(1)} m`, ends: S.lengthEnds, onInput: (v) => ((len = v / 10), layout()) });
      holdButton(p, S.talk, (d) => {
        demo.stop();
        talking = d;
        if (d) lastMsg = '';
      });
      holdBtn = p.button(S.hold, () => {
        holding = !holding;
        hand.visible = holding;
        holdBtn!.textContent = holding ? S.release : S.hold;
        lastMsg = '';
      });
      meter = p.meter(S.meter);
      p.button(TEXT.ui.demo, () => {
        holding = false;
        hand.visible = false;
        demo.start([
          { at: 0, run: () => (setTension(0.12), say(S.demoSlack), (talking = true)) },
          { at: 2.8, run: () => (talking = false) },
          { at: 3.4, run: () => (setTension(0.92), say(S.demoTight), (lastMsg = '')) },
          { at: 3.8, run: () => (talking = true) },
          { at: 6.8, run: () => ((talking = false), say(TEXT.ui.demoEnd, 'ok')) }
        ]);
      });
      setLevel(level);
      panelPhotos(p, S.id);
    },
    update(dt) {
      demo.update(dt);
      step(dt);
    },
    exit() {
      demo.stop();
      talking = false;
      holding = false;
      hand.visible = false;
      front = 0;
      recv = 0;
      step(0.016);
      status = null;
      meter = null;
      lenSlider = null;
      tenSlider = null;
      holdBtn = null;
      lastMsg = '';
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 1.3], exp, reach: 2.8, bubbleY: 2.3 });
  step(0.016);
  testHook(S.id, {
    fail: () => {
      holding = false;
      setTension(0.1);
      talking = true;
      front = 0;
      lastMsg = '';
    },
    ok: () => {
      setTension(0.95);
      talking = true;
      lastMsg = '';
    }
  });
  return {
    stations: 1,
    update(dt) {
      // 걷는 동안에도 실이 처진 모양은 그대로(체험 밖에서는 멈춘 그림)
      void dt;
    }
  };
}
