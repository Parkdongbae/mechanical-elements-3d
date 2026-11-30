// 406 포물선 그리는 장치 — 곧은 자(준선)에 스톡을 댄 직각자를 밀면, 날 끝 매듭에서 연필을 지나 초점 핀으로 가는 실이
// 늘 같은 길이라 연필에서 초점까지 거리 = 연필에서 준선까지 거리 → 포물선. 날이 축을 넘으면 핀에 걸리므로 왼쪽 반을 그린 뒤
// 직각자를 들어 날 긴 축 둘레로 뒤집어 오른쪽 반을 그린다. 18 초 주기.
// 설계표 docs/mm507-sheets/406.md · 키트 kit/k406.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K406, parabolaZ406, span406, square406, state406, traceRibbon406 } from '../kit/k406';
import { paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** a→b 를 잇는 가는 원기둥 */
function tubeGeo(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(r, r, Math.max(len, 1e-5), 8, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
  geo.applyQuaternion(q);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  geo.translate(mid.x, mid.y, mid.z);
  return geo;
}

export default function buildM406(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 제도판·종이
  const board = mesh(new THREE.BoxGeometry(3.8, 0.04, 1.07), wood(0x9a6a40));
  board.name = 'drawingBoard';
  board.position.set(0, 0.2, 0.255);
  const paper = mesh(new THREE.BoxGeometry(3.2, 0.0025, 1.05), paint(0xf4efe2));
  paper.name = 'paper';
  paper.position.set(0, 0.22075, 0.255);
  g.add(board, paper);

  // 인쇄선: 밑변, 점선 축, 꼭짓점 원판
  const lineGeos: THREE.BufferGeometry[] = [];
  const addBox = (x0: number, x1: number, z0: number, z1: number): void => {
    const b = new THREE.BoxGeometry(x1 - x0, 0.0025, z1 - z0);
    b.translate((x0 + x1) / 2, 0.22275, (z0 + z1) / 2);
    lineGeos.push(b);
  };
  addBox(-K406.HALF_BASE, K406.HALF_BASE, K406.BASE_Z - 0.002, K406.BASE_Z + 0.002);
  for (let z = 0.03; z < K406.BASE_Z - 0.001; z += 0.07) addBox(-0.002, 0.002, z, Math.min(z + 0.04, K406.BASE_Z));
  const disc = new THREE.CylinderGeometry(0.01, 0.01, 0.0025, 24);
  disc.translate(0, 0.22275, 0.03);
  lineGeos.push(disc);
  const given = mesh(merge(lineGeos), paint(0x9a9a9a));
  given.name = 'givenLines';
  given.castShadow = false;
  g.add(given);

  // 곧은 자(고정, 앞 변 z −0.12 = 준선)
  const edge = mesh(new THREE.BoxGeometry(2.8, 0.04, 0.13), paint(0x5a3a22));
  edge.name = 'straightEdge';
  edge.position.set(0, 0.248, -0.185);
  g.add(edge);

  // 초점 핀(고정)
  const focus = new THREE.Group();
  focus.name = 'focusPin';
  const pinBody = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.0535, 20), steel());
  pinBody.name = 'focusPinBody';
  pinBody.position.y = (0.2215 + 0.275) / 2;
  const pinHead = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 28), paint(0xc8553d));
  pinHead.name = 'focusPinHead';
  pinHead.position.y = 0.279;
  focus.add(pinBody, pinHead);
  focus.position.set(K406.F[0], 0, K406.F[1]);
  g.add(focus);

  // 직각자 그룹
  const sq = square406();
  sq.name = 'squareGroup';
  g.add(sq);

  // 연필(그룹 원점 = 연필 끝)
  const pencil = new THREE.Group();
  pencil.name = 'pencil';
  const lead = mesh(new THREE.CylinderGeometry(0.012, 0, 0.074, 20), paint(0x333333));
  lead.name = 'pencilTip';
  lead.position.y = 0.037;
  const body = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.326, 20), paint(0xf2c230));
  body.name = 'pencilBody';
  body.position.y = 0.074 + 0.163;
  const cap = mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.02, 20), paint(0xc8553d));
  cap.name = 'pencilCap';
  cap.position.y = 0.4 + 0.009;
  pencil.add(lead, body, cap);
  g.add(pencil);

  // 실(매 프레임 E → P → F 다시 만듦)
  const threadMat = paint(0xff6a1a);
  const thread = mesh(new THREE.BufferGeometry(), threadMat);
  thread.name = 'thread';
  thread.userData.mm = { kind: 'rope', radius: 0.003, closed: false, path: [], ends: [] };
  g.add(thread);

  // 포물선 자취(두 반 + 공유 재질)
  const traceMat = paint(0x1e3a8a);
  traceMat.side = THREE.DoubleSide;
  traceMat.transparent = true;
  const trace = new THREE.Group();
  trace.name = 'trace';
  const traceL = mesh(new THREE.BufferGeometry(), traceMat);
  traceL.name = 'traceLeft';
  const traceR = mesh(new THREE.BufferGeometry(), traceMat);
  traceR.name = 'traceRight';
  trace.add(traceL, traceR);
  g.add(trace);

  g.add(
    leaderTo(tag('곧은 자', v(-0.95, 0.35, -0.2)), 'straightEdge'),
    leaderTo(tag('연필', v(-0.85, 0.5, 0.2)), 'pencilBody'),
    leaderTo(tag('초점 핀', v(0.7, 0.35, 0.02)), 'focusPin'),
    leaderTo(tag('직각자', v(-0.95, 0.3, 0.62)), 'squareBlade'),
    leaderTo(tag('포물선 자취', v(0.8, 0.3, 0.8)), 'trace'),
    leaderTo(tag('실', v(0.75, 0.35, 0.4)), 'thread')
  );

  const setRibbon = (m: THREE.Mesh, r: [number, number] | null): void => {
    if (!r || r[1] - r[0] < 0.002) {
      m.visible = false;
      return;
    }
    const pts: [number, number][] = [];
    for (let x = r[0]; x < r[1] - 0.0005; x += 0.01) pts.push([x, parabolaZ406(x)]);
    pts.push([r[1], parabolaZ406(r[1])]);
    const rb = traceRibbon406(pts);
    m.geometry.dispose();
    m.geometry = rb.geometry;
    m.visible = true;
  };

  const E = new THREE.Vector3();
  const P = new THREE.Vector3();
  const F = v(K406.F[0], 0.248, K406.F[1]);
  const apply = (): void => {
    const s = state406(t);
    sq.position.set(s.e, 0.248 + s.lift, 0);
    sq.rotation.z = s.phi;
    pencil.position.set(s.xe, 0.226 + s.pen, s.zP);
    // 실의 세 점: 매듭 핀(그룹에서 계산) · 연필 끝 위 · 초점 핀
    E.set(K406.OFF, 0, K406.ANCHOR_Z);
    sq.updateMatrix();
    E.applyMatrix4(sq.matrix);
    P.set(s.xe, 0.248 + s.pen, s.zP);
    const geo = merge([tubeGeo(E, P, 0.003), tubeGeo(P, F, 0.003), new THREE.SphereGeometry(0.003, 8, 6).translate(P.x, P.y, P.z)]);
    thread.geometry.dispose();
    thread.geometry = geo;
    const mm = thread.userData.mm as Record<string, unknown>;
    mm.path = [E.clone(), P.clone(), F.clone()];
    mm.ends = [[E.x, E.y, E.z], [F.x, F.y, F.z]];
    const sp = span406(t);
    setRibbon(traceL, sp.left);
    setRibbon(traceR, sp.right);
    traceMat.opacity = sp.opacity;
    trace.visible = sp.opacity > 0.001;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 2.6, 1.5], target: [0, 0.24, 0.27] },
    notes: () => {
      const s = state406(t);
      return [
        { label: '연필→초점', value: s.PF.toFixed(3) },
        { label: '연필→준선', value: (s.zP + 0.12).toFixed(3) },
        { label: '실 길이', value: (s.EP + s.PF).toFixed(3) },
        { label: '메모', value: '실 길이는 날 끝에서 준선까지와 같다. 연필이 실을 날에 붙여 당기면 초점까지 거리와 준선까지 거리가 늘 같아 포물선이 그려진다' },
        { label: '메모', value: '날이 축을 넘으면 초점 핀에 걸리므로 왼쪽 반을 그린 뒤 직각자를 뒤집어 오른쪽 반을 그린다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
