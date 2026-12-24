// telegraph-morse-build 「모스 전신기를 뜯어 봐요」 — 분해 가능한 모스 전신기(보내는 쪽 → 선 → 받는 쪽)와 「전건 눌러 보기」.
// 전건을 누르는 동안: 전지 + 극 → 전건 → 전선(기둥 둘) → 받는 쪽 전자석 → 돌아오는 선 → 전지 − 극 으로 빛이 흐르고,
// 전자석이 지렛대의 쇠붙이를 끌어당겨 반대쪽 기록 펜이 태엽 바퀴가 끄는 종이 띠에 닿아 표시를 남긴다. 떼면 끊기고 제자리로.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { Exp, addStation, boxPlinth, light, rod, B_COLOR } from '../common';
import { B } from '../data';
import { KeyModel, RecorderModel, batteryJar, CurrentPath, mergeKey } from './models';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { sixCard } from '../../../../shared/sixCard';
import { noteEl, note3d } from '../../../../shared/note';
import { ensureCss, el, resultLine } from './ui';

const T = B.build;

export function buildMorseBuild(c: Ctx, pos: [number, number]): { update(dt: number): void } {
  const [px, pz] = pos;
  const H = 0.85;
  boxPlinth(c, px, pz, 1.3, 0.62, H, true, c.M.glowB);
  // 모형 묶음: 앞(보는 사람) = 북쪽(−z) → 돌려 둔다
  const g = new THREE.Group();
  g.position.set(px, H, pz);
  g.rotation.y = Math.PI;
  c.kit.root.add(g);
  // 나무 판(모형 바닥)
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 1.05), c.M.wood);
  board.position.y = 0.02;
  g.add(board);
  const y0 = 0.04;
  // 보내는 쪽: 전건
  const key = new KeyModel(c, 2.4);
  key.group.position.set(-0.85, y0, 0.12);
  g.add(key.group);
  // 전지(유리 단지 둘)
  const bat = new THREE.Group();
  const j1 = batteryJar(c, 2.4);
  j1.position.set(-0.12, 0, 0);
  const j2 = batteryJar(c, 2.4);
  j2.position.set(0.12, 0, 0);
  bat.add(j1, j2, rod([-0.12 + 0.034, 0.25, 0], [0.12 - 0.034, 0.25, 0], 0.006, c.M.copper));
  bat.position.set(-0.3, y0, -0.3);
  g.add(bat);
  // 선을 받치는 작은 기둥 둘
  const poles = new THREE.Group();
  for (const x of [-0.05, 0.3]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.5, 8), c.M.woodDark);
    p.position.set(x, y0 + 0.25, -0.42);
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.04, 8), c.M.glassJar);
    ins.position.set(x, y0 + 0.52, -0.42);
    poles.add(p, ins);
  }
  g.add(poles);
  // 받는 쪽: 기록기
  const rec = new RecorderModel(c, 2.3);
  rec.group.position.set(0.62, y0, 0.08);
  g.add(rec.group);
  g.updateMatrixWorld(true);
  // 분해 보기를 위해 기록기 부품을 g 바로 아래로(같은 좌표계)
  for (const o of [rec.magnet, rec.armature, rec.clock]) g.attach(o);
  // 전류가 도는 길(전지 + → 전건 → 전선 → 전자석 → 돌아오는 선 → 전지 −)
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const mag = rec.magnet.position.clone();
  const pts = [
    V(-0.3 + 0.12 + 0.034, y0 + 0.25, -0.3), // + 극(오른쪽 단지 구리 판)
    V(-0.3 + 0.12 + 0.034, y0 + 0.28, -0.3),
    V(-0.62, y0 + 0.2, -0.2),
    V(-0.85, y0 + 0.1, -0.02), // 전건 축 받침
    V(-0.85, y0 + 0.14, 0.12),
    V(-0.85, y0 + 0.1, 0.24), // 전건 앞 닿는 곳
    V(-0.7, y0 + 0.12, 0.34),
    V(-0.42, y0 + 0.35, -0.1),
    V(-0.05, y0 + 0.54, -0.42), // 기둥 1
    V(0.3, y0 + 0.54, -0.42), // 기둥 2
    V(mag.x - 0.05, y0 + 0.3, -0.2),
    V(mag.x - 0.05, y0 + 0.2, 0.0), // 전자석 왼 코일
    V(mag.x + 0.05, y0 + 0.2, 0.0), // 오른 코일
    V(mag.x + 0.05, y0 + 0.06, -0.2),
    V(0.2, y0 + 0.02, -0.48),
    V(-0.42 - 0.034, y0 + 0.02, -0.45),
    V(-0.3 - 0.12 - 0.034, y0 + 0.25, -0.3) // − 극(왼쪽 단지 아연 판)
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
  const wireMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.007, 5, false), c.M.ink);
  g.add(wireMesh);
  const path = new CurrentPath(pts, 0.012);
  g.add(path.mesh);
  // 크기 꼬리표
  const sz = note3d('size', c.bright, 0.06);
  sz.position.set(0.9, 0.08, 0.5);
  g.add(sz);
  // 분해 보기 이름표용 빈 자리(펜·종이 띠·태엽 바퀴는 부모 부품을 따라 움직이게 같은 방향을 준다)
  g.updateMatrixWorld(true);
  const at = (o: THREE.Object3D): THREE.Object3D => {
    const d = new THREE.Object3D();
    const w = new THREE.Vector3();
    o.getWorldPosition(w);
    g.worldToLocal(w);
    d.position.copy(w);
    g.add(d);
    return d;
  };
  const penSpot = at(rec.armature.children[2]!);
  const tapeSpot = at(rec.tape);
  tapeSpot.position.y += 0.05;
  const wireSpot = new THREE.Object3D();
  wireSpot.position.set(0.12, y0 + 0.6, -0.42);
  g.add(wireSpot);
  const clockSpot = new THREE.Object3D();
  clockSpot.position.set(rec.clock.position.x + 0.28, y0 + 0.28, -0.1);
  g.add(clockSpot);
  const ex = new Explode(
    [
      { obj: key.group, dir: [0, 1, 0.3], dist: 0.3, label: T.labels.key },
      { obj: bat, dir: [-0.4, 0.6, -0.4], dist: 0.3, label: T.labels.battery, labelOffset: [0, 0.32, 0] },
      { obj: wireSpot, label: T.labels.wire, labelOffset: [0, 0.04, 0] },
      { obj: rec.magnet, dir: [0, -0.2, 1], dist: 0.35, label: T.labels.magnet, labelOffset: [0, 0.25, 0.05] },
      { obj: rec.armature, dir: [0, 1, 0], dist: 0.3, label: T.labels.lever, labelOffset: [-0.25, 0.06, 0] },
      { obj: penSpot, dir: [0, 1, 0], dist: 0.3, label: T.labels.pen, labelOffset: [0.05, 0.1, 0.08] },
      { obj: rec.clock, dir: [0.3, 0.4, -1], dist: 0.35 },
      { obj: tapeSpot, dir: [0.3, 0.4, -1], dist: 0.35, label: T.labels.tape, labelOffset: [-0.34, 0.12, 0] },
      { obj: clockSpot, dir: [0.3, 0.4, -1], dist: 0.35, label: T.labels.clock, labelOffset: [-0.22, -0.2, 0.12] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.07 }
  );
  g.add(ex.labels);
  // 그리기 호출 줄이기: 움직이는 묶음 안에서 합치고 나머지는 g 에서 합친다
  mergeKey(key);
  mergeStatic(bat);
  mergeStatic(rec.magnet);
  mergeStatic(rec.armature);
  mergeStatic(rec.clock, [rec.tape, rec.gearMesh]);
  mergeStatic(g, [key.group, bat, rec.magnet, rec.armature, rec.clock, path.mesh, wireMesh, sz, ex.labels]);
  light(c, [px - 1.2, 5.6, pz - 2.4], [px, H + 0.2, pz], { intensity: 150, angle: 0.36, lens: 'warm', cone: 0.06 });

  // ── 체험 ──
  let down = false;
  let batteryIn = true;
  let steps: HTMLLIElement[] = [];
  let res: ReturnType<typeof resultLine> | null = null;
  let keyBtn: HTMLButtonElement | null = null;
  let stepT = 0;
  let pressedOnce = false;
  const powered = (): boolean => batteryIn && ex.value < 0.08;
  const press = (v: boolean): void => {
    if (v === down) return;
    down = v;
    key.set(v);
    keyBtn?.classList.toggle('down', v);
    if (v && !powered()) res?.set('bad', T.noBattery);
    else if (v) res?.set('', '');
    stepT = 0;
    if (v) pressedOnce = true;
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    press(e.type === 'keydown');
  };
  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [px + 0.4, 2.35, pz - 2.5], target: [px, H + 0.25, pz] },
    orbit: [1.2, 5],
    build: (x, p) => {
      ensureCss();
      sixCard(p.body, { ...T.six }, { mode: 'tabs', start: 'build', color: B_COLOR });
      keyBtn = el('button', 'tg-key');
      keyBtn.type = 'button';
      keyBtn.append(document.createTextNode(T.press), el('small', '', T.pressHint));
      keyBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        keyBtn!.setPointerCapture(e.pointerId);
        press(true);
      });
      const up = (): void => press(false);
      keyBtn.addEventListener('pointerup', up);
      keyBtn.addEventListener('pointercancel', up);
      keyBtn.addEventListener('lostpointercapture', up);
      p.body.appendChild(keyBtn);
      res = resultLine(p.body);
      const ol = el('ol', 'tg-steps');
      steps = T.steps.map((s) => {
        const li = el('li', '', s);
        ol.appendChild(li);
        return li;
      });
      p.body.appendChild(ol);
      p.text(T.shortLong);
      p.choices([T.battery, T.batteryOut], (i) => {
        batteryIn = i === 0;
        if (!batteryIn) res?.set('info', T.noBattery);
        else res?.set('', '');
      });
      explodeSlider(p, ex);
      p.body.appendChild(noteEl('size'));
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('keyup', onKey, true);
      void x;
    },
    update: (dt) => {
      stepT += dt;
      // 단계 불빛: 누르면 ①→④ 차례로 켜지고(전지가 없으면 ①만), 떼면 잠시 ⑤
      steps.forEach((li, i) => {
        let on = false;
        if (down) on = powered() ? i <= Math.min(3, Math.floor(stepT / 0.18)) : i === 0;
        else on = pressedOnce && i === 4 && stepT < 1.6;
        li.classList.toggle('on', on);
      });
    },
    exit: () => {
      press(false);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
      ex.set(0, true);
      batteryIn = true;
      steps = [];
      pressedOnce = false;
      res = null;
      keyBtn = null;
    }
  });
  addStation(c, { id: T.id, title: T.title, pos: [px, pz - 0.9], exp, reach: 2.6, bubbleY: 2.0 });
  return {
    update(dt: number): void {
      const cur = down && powered();
      key.update(dt);
      rec.setCurrent(cur);
      path.set(cur);
      rec.update(dt);
      path.update(dt);
      ex.update(dt);
      wireMesh.visible = ex.value < 0.08;
      if (!wireMesh.visible) path.mesh.visible = false;
    }
  };
}
