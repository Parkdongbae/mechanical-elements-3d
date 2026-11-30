// 497 원심 송풍기 — 날개차가 반시계로 한 바퀴 3 초. 공기 점 90 알갱이가 ①앞뒤 구멍으로 들어옴 ②날개 사이를 함께 돌며
// 바깥으로 밀려남 ③둥근 벽을 따라 돌며 눌림 ④주둥이로 뿜어 나감, 의 네 단계(전부 t 의 닫힌 식).
// 설계표 docs/mm507-sheets/497.md · 키트 kit/k497.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { glow } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { setMM } from '../kit/mm';
import { K497, airDot497, casing497, rotor497, state497 } from '../kit/k497';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;

export default function buildM497(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());
  g.add(casing497());
  const rotor = rotor497();
  g.add(rotor);

  // ── 공기 점 90(점마다 재질 따로 — 매 프레임 color·emissive 를 함께 바꿈) ──
  const airDots = new THREE.Group();
  airDots.name = 'airDots';
  airDots.position.set(K497.W[0], K497.W[1], 0);
  setMM(airDots, { kind: 'flow' });
  const dotMats: THREE.MeshStandardMaterial[] = [];
  for (let j = 0; j < K497.N; j++) {
    const dot = mesh(new THREE.SphereGeometry(0.036, 14, 10), glow(0x39c6f0, 0.55));
    airDots.add(dot);
    const mat = dot.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) throw new Error('공기 점 재질이 표준이 아님');
    dotMats.push(mat);
  }
  g.add(airDots);

  // ── 들어오는 화살표 넷: 앞 구멍 앞에서 안쪽(−z)으로, 각 45°·135°·225°·315° 반지름 0.37 ──
  const inArrows = new THREE.Group();
  inArrows.name = 'inArrows';
  inArrows.position.set(K497.W[0], K497.W[1], 0);
  setMM(inArrows, { kind: 'arrow' });
  for (const aDeg of [45, 135, 225, 315]) {
    const mat = glow(0x39c6f0, 0.8);
    const arrow = new THREE.Group();
    const coneGeo = new THREE.ConeGeometry(0.035, 0.09, 16);
    coneGeo.rotateX(-Math.PI / 2); // 꼭짓점 −z
    coneGeo.translate(0, 0, 0.285);
    const stemGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.19, 12);
    stemGeo.rotateX(Math.PI / 2);
    stemGeo.translate(0, 0, 0.425);
    arrow.add(mesh(coneGeo, mat), mesh(stemGeo, mat));
    const a = aDeg * D2R;
    arrow.position.set(Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0);
    inArrows.add(arrow);
  }
  g.add(inArrows);

  // ── 나가는 화살표: 주둥이 밖 +x (축 가운데 좌표 x 1.95~2.20, y −0.875, z 0.10) ──
  const outArrow = new THREE.Group();
  outArrow.name = 'outArrow';
  outArrow.position.set(K497.W[0], K497.W[1], 0);
  setMM(outArrow, { kind: 'arrow' });
  {
    const mat = glow(0x0a2f9e, 0.8);
    const stemGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.15, 12);
    stemGeo.rotateZ(Math.PI / 2);
    stemGeo.translate(2.025, -0.875, 0.1);
    const coneGeo = new THREE.ConeGeometry(0.045, 0.1, 16);
    coneGeo.rotateZ(-Math.PI / 2); // 꼭짓점 +x
    coneGeo.translate(2.15, -0.875, 0.1);
    outArrow.add(mesh(stemGeo, mat), mesh(coneGeo, mat));
  }
  g.add(outArrow);

  // ── 회전 화살표(반시계) ──
  const turnArrow = rotArrow(0.7, true);
  turnArrow.position.set(K497.W[0], K497.W[1], 0.24);
  g.add(turnArrow);

  // 공기 점·화살표는 표시일 뿐이라 그늘을 만들지 않는다(뒤 옆판의 얼룩 방지)
  const noShadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, colorWrite: false, depthWrite: false });
  for (const o of [airDots, inArrows, outArrow, turnArrow]) {
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      c.castShadow = false;
      c.customDepthMaterial = noShadow;
    });
  }

  // ── 이름표 7 (이름표 표의 자리·leaderTo 대상) ──
  g.add(
    leaderTo(tag('송풍기 날개', v(1.15, 2.7, 0.3)), 'blades'),
    leaderTo(tag('날개 팔', v(1.52, 2.1, 0.3)), 'arms'),
    leaderTo(tag('축', v(1.25, 1.62, 0.3)), 'shaftMark'),
    leaderTo(tag('공기 들어오는 구멍', v(-0.1, 3.28, 0.3)), 'inletFront'),
    leaderTo(tag('둥근 몸통', v(-1.5, 3.0, 0.3)), 'casingWall'),
    leaderTo(tag('주둥이', v(1.6, 0.22, 0.3)), 'spoutFlange'),
    leaderTo(tag('베어링 다리', v(-1.45, 0.45, 0.3)), 'bearingLegs')
  );

  let outCount = 0; // 지금 ④ 단계에 있는 점 수

  // 절대 시각 tm 의 자세를 전부 다시 계산(역회전·seek 에도 같은 값)
  const apply = (): void => {
    rotor.rotation.z = state497(tm).theta;
    let outN = 0;
    for (let j = 0; j < K497.N; j++) {
      const d = airDot497(j, tm);
      const dot = airDots.children[j];
      if (!dot) continue;
      dot.visible = d.visible;
      if (d.visible) dot.position.set(d.x, d.y, d.z);
      const mat = dotMats[j];
      if (mat) {
        mat.color.setHex(d.color);
        mat.emissive.setHex(d.color);
      }
      if (d.visible && d.stage === 4) outN++;
    }
    outCount = outN;
  };
  apply();

  const mod360 = (x: number): number => ((x % 360) + 360) % 360;

  return {
    group: g,
    notes: () => [
      { label: '날개차 각', value: mod360(56 + 120 * tm).toFixed(0) + '°' },
      { label: '회전 빠르기', value: '1 분에 20 바퀴(실제 송풍기는 수백 ~ 수천 바퀴)' },
      { label: '지금 나가는 공기 점', value: `${outCount} 알갱이` },
      { label: '원리', value: '날개가 공기를 바깥으로 밀어내면 가운데 압력이 낮아져, 양쪽 옆면의 둥근 구멍으로 새 공기가 들어온다' },
      { label: '눌린 공기', value: '밀려난 공기는 둥근 벽을 따라 돌며 눌리고(짙은 색) 주둥이로 세게 나간다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.35, 2.0, 5.9], target: [0.05, 1.7, 0] }
  };
}
