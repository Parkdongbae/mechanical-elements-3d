// 스페이스X 관 — 귀환·착륙 체험 구역. 북쪽 벽 앞 [-2, -14] 에 전시대 하나:
// 조종석 콘솔 + 1/40 축척 모형(무인선에 선 팰컨 9 1단, 젓가락 팔에 붙잡힌 슈퍼 헤비) + 돌아오는 길을 그리는 빛 점.
// [E] 하면 전용 장면(체험)으로: experience.ts.

import * as THREE from 'three';
import type { HallKit } from '../../../kit/hallkit';
import { FlowDots, Flame, glowSprite } from '../../../kit/fx';
import { darkMetal, emissive, gloss } from '../../../kit/mats';
import { FONT, css, textPlane } from '../../../kit/text';
import { mergeStatic } from '../../../kit/merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LANDING_TEXT as T } from './data';
import { MISSIONS } from './sim';
import { buildBooster, buildDroneShip, buildFalcon, buildTower } from './models';
import { LandingExperience } from './experience';

export interface Zone {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

const POS: [number, number] = [-2, -14];
const SCALE = 1 / 30;

/** 조종석 화면 그림(궤적·계기) */
function screenTexture(kind: number, color: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d')!;
  const col = css(color);
  const bg = g.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#071224');
  bg.addColorStop(1, '#030812');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 320);
  g.strokeStyle = 'rgba(110,168,255,0.18)';
  g.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 320);
    g.stroke();
  }
  for (let y = 0; y <= 320; y += 32) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }
  g.lineWidth = 5;
  g.strokeStyle = col;
  g.shadowColor = col;
  g.shadowBlur = 14;
  if (kind === 0) {
    // 위로 올라갔다 돌아와 배에 내려앉는 궤적
    g.beginPath();
    g.moveTo(60, 290);
    g.bezierCurveTo(120, 40, 300, 10, 380, 120);
    g.bezierCurveTo(430, 190, 440, 250, 440, 285);
    g.stroke();
    g.fillStyle = '#ffd166';
    g.shadowColor = '#ffd166';
    g.fillRect(400, 288, 80, 10);
  } else if (kind === 1) {
    // 감속 곡선(높이-속도)
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const k = i / 40;
      const x = 40 + k * 440;
      const y = 40 + Math.sqrt(k) * 240;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#7dffb0';
    g.shadowColor = '#7dffb0';
    g.beginPath();
    g.arc(260, 40 + Math.sqrt(220 / 440) * 240, 10, 0, Math.PI * 2);
    g.fill();
  } else {
    // 탑과 두 팔
    g.strokeStyle = '#cfd8e6';
    g.shadowColor = '#cfd8e6';
    g.strokeRect(220, 40, 60, 270);
    g.strokeStyle = col;
    g.beginPath();
    g.moveTo(160, 150);
    g.lineTo(220, 150);
    g.moveTo(280, 150);
    g.lineTo(340, 150);
    g.stroke();
    g.fillStyle = '#ffd166';
    g.shadowColor = '#ffd166';
    g.fillRect(236, 70, 28, 120);
  }
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.font = `800 22px ${FONT}`;
  g.fillText(['F9', 'ΔV', 'TWR'][kind]!, 16, 30);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 조종석 콘솔(곡면 책상 + 화면 3 + 조종간·추력 손잡이). 앞면이 +z(관람객 쪽) */
function consoleModel(color: number): { group: THREE.Group; screens: THREE.MeshBasicMaterial[] } {
  const g = new THREE.Group();
  const body = gloss(0x1b2130, 0.35);
  const trim = emissive(color, 2.4);
  // 옆에서 본 단면(뒤가 높고 앞으로 비스듬한 책상)을 x 로 밀어 만든다
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.62, 0);
  s.lineTo(0.62, 0.74);
  s.quadraticCurveTo(0.6, 0.9, 0.4, 0.96);
  s.lineTo(-0.05, 1.14);
  s.lineTo(-0.12, 1.1);
  s.lineTo(-0.12, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  geo.translate(0, 0, -1.2);
  geo.rotateY(-Math.PI / 2); // 단면 x(앞) → +z
  const desk = new THREE.Mesh(geo, body);
  g.add(desk);
  // 빛 띠(책상 앞 가장자리)
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.025, 0.03), trim);
  strip.position.set(0, 0.76, 0.63);
  g.add(strip);
  // 화면 3개(비스듬히 선 판)
  const screens: THREE.MeshBasicMaterial[] = [];
  [-0.82, 0, 0.82].forEach((x, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: screenTexture(i, color), toneMapped: false });
    screens.push(mat);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), mat);
    scr.position.set(x, 1.2, -0.02);
    scr.rotation.x = -0.32;
    scr.rotation.y = -x * 0.35;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.5, 0.04), darkMetal());
    frame.position.copy(scr.position);
    frame.rotation.copy(scr.rotation);
    frame.translateZ(-0.025);
    g.add(frame, scr);
  });
  // 조종간과 추력 손잡이(책상 위)
  const stickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 20), darkMetal());
  stickBase.position.set(-0.45, 0.93, 0.3);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 12), darkMetal({ color: 0x555b63 }));
  stick.position.set(-0.45, 1.04, 0.3);
  stick.rotation.x = -0.15;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), emissive(0xff6b4a, 1.6));
  knob.position.set(-0.45, 1.14, 0.29);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), darkMetal({ color: 0x555b63 }));
  lever.position.set(0.45, 1.0, 0.3);
  lever.rotation.x = 0.4;
  const leverHead = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.06), emissive(0xffb347, 1.6));
  leverHead.position.set(0.45, 1.08, 0.27);
  g.add(stickBase, stick, knob, lever, leverHead);
  // 앞판 글씨: 이름 + 축척
  const sign = textPlane(T.consoleSign, 0.13, { color: '#eaf1ff', glow: css(color), weight: 900 });
  sign.position.set(0, 0.5, 0.655);
  const scale = textPlane(T.scale, 0.075, { color: '#9fb0c6', weight: 700 });
  scale.position.set(0, 0.33, 0.655);
  g.add(sign, scale);
  return { group: g, screens };
}

/**
 * 1/30 모형은 부품마다 색만 다른 금속 재질이 30개 넘는다 → 그림 없는 불투명 금속 재질은
 * 색을 정점 색으로 옮기고 (금속성·거칠기)가 비슷한 것끼리 한 메시로 합친다(그리기 호출 줄이기).
 */
function mergeByVertexColor(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, { metal: number; rough: number; geos: THREE.BufferGeometry[] }>();
  const drop: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || !m.visible) return;
    const a = m.material as THREE.MeshStandardMaterial;
    if (a.type !== 'MeshStandardMaterial' || a.map || a.transparent || a.emissive.getHex() !== 0 || a.vertexColors) return;
    const metal = Math.round(a.metalness * 5) / 5;
    const rough = Math.round(a.roughness * 10) / 10;
    const key = `${metal}|${rough}|${a.roughnessMap ? a.roughnessMap.uuid : '-'}`;
    const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    if (!src.getAttribute('normal')) src.computeVertexNormals();
    const g = new THREE.BufferGeometry();
    const pos = src.getAttribute('position') as THREE.BufferAttribute;
    g.setAttribute('position', pos);
    g.setAttribute('normal', src.getAttribute('normal'));
    g.setAttribute('uv', src.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) col.set([a.color.r, a.color.g, a.color.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const b = buckets.get(key) ?? { metal, rough, geos: [] };
    b.geos.push(g);
    buckets.set(key, b);
    drop.push(m);
  });
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: b.metal, roughness: b.rough }));
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  for (const m of drop) m.removeFromParent();
}

export function buildLanding(kit: HallKit): Zone {
  const exp = new LandingExperience(kit);
  const obj = new THREE.Group();

  // ── 1/40 모형: 바다 원판 위 무인선 + 팰컨 9 1단(다리 펼침)
  const SX = -1.45;
  const SZ = 0.15;
  const sea = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.04, 48), new THREE.MeshStandardMaterial({ color: 0x0d2a48, metalness: 0.3, roughness: 0.12 }));
  sea.scale.set(1, 1, 1.1);
  sea.position.set(SX, 0.02, SZ);
  obj.add(sea);
  const ship = buildDroneShip();
  ship.scale.setScalar(SCALE);
  ship.position.set(SX, 0.04 + 5 * SCALE, SZ);
  ship.rotation.y = Math.PI / 2;
  obj.add(ship);
  const falcon = buildFalcon();
  falcon.setLegs(1);
  falcon.setFins(1, 0);
  falcon.heat.uniforms.uHeat!.value = 0;
  falcon.model.scale.setScalar(SCALE);
  falcon.model.position.set(SX, ship.position.y, SZ);
  obj.add(falcon.model);

  // ── 발사탑 + 젓가락 팔에 붙잡힌 슈퍼 헤비
  const tower = buildTower(MISSIONS.booster.armY, true);
  tower.setArms(0);
  tower.group.scale.setScalar(SCALE);
  tower.group.position.set(1.35, 0, -0.95);
  obj.add(tower.group);
  const booster = buildBooster();
  booster.heat.uniforms.uHeat!.value = 0;
  booster.model.scale.setScalar(SCALE);
  booster.model.position.set(1.35, MISSIONS.booster.targetY * SCALE, -0.95);
  obj.add(booster.model);

  // ── 조종석 콘솔(관람객 쪽)
  const con = consoleModel(kit.color);
  con.group.position.set(1.15, 0, 1.75);
  con.group.rotation.y = -0.55;
  con.group.scale.setScalar(0.82);
  obj.add(con.group);

  // 모형에서는 불꽃·재진입 빛이 필요 없다
  const drop: THREE.Object3D[] = [];
  obj.traverse((o) => {
    if (o instanceof Flame) drop.push(o);
    const m = o as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.ShaderMaterial).isShaderMaterial) drop.push(o);
  });
  for (const o of drop) o.removeFromParent();
  falcon.upper.removeFromParent();

  // 그리기 호출 줄이기: 모형마다 새로 만든 같은 모양의 재질을 하나로 모은 뒤, 움직이지 않는 것은 재질별로 합친다
  const pool = new Map<string, THREE.Material>();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const a = m.material as THREE.MeshPhysicalMaterial;
    const key = [a.type, a.color?.getHex(), a.metalness, a.roughness, a.emissive?.getHex(), a.emissiveIntensity, a.opacity, a.transparent, a.side, a.map?.uuid ?? '-', a.roughnessMap?.uuid ?? '-', a.normalMap?.uuid ?? '-', a.clearcoat ?? '-', a.vertexColors, a.toneMapped].join('|');
    const hit = pool.get(key);
    if (hit) m.material = hit;
    else pool.set(key, a);
  });
  mergeByVertexColor(obj);
  mergeStatic(obj);

  // ── 돌아오는 길(빛 점): 하늘 → 무인선, 하늘 → 탑 팔
  const curveF = new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, 5.0, -1.8), new THREE.Vector3(-0.7, 4.3, -1.2), new THREE.Vector3(-1.4, 3.2, -0.7), new THREE.Vector3(SX, 1.95, SZ)]);
  const curveB = new THREE.CatmullRomCurve3([new THREE.Vector3(3.1, 6.0, -1.4), new THREE.Vector3(2.5, 5.6, -1.1), new THREE.Vector3(1.7, 4.9, -0.95), new THREE.Vector3(1.35, 3.75, -0.95)]);
  const dotsF = new FlowDots(curveF, { count: 26, color: 0xffd27a, size: 0.05, speed: 0.9 });
  const dotsB = new FlowDots(curveB, { count: 24, color: kit.color, size: 0.05, speed: 0.9 });
  obj.add(dotsF, dotsB);
  const glowF = glowSprite(0xffd27a, 0.5, 0.5);
  glowF.position.set(SX, 0.2, SZ);
  obj.add(glowF);

  kit.station({
    id: 'landing',
    title: T.title,
    pos: POS,
    object: obj,
    pedestal: 'round',
    size: 3.1,
    height: 0.18,
    collide: 3.2,
    reach: 4.8,
    spot: false,
    bubbleY: 3.0,
    verb: T.verb,
    desc: T.station.desc,
    experience: exp,
    view: { pos: [POS[0], 3.4, POS[1] + 8.5], target: [POS[0], 2.0, POS[1]] }
  });
  kit.spot({ target: [POS[0] - 0.4, 1.2, POS[1]], from: [POS[0] + 3, kit.ceiling - 0.4, POS[1] + 5], angle: 0.42, intensity: 1400, shadow: false });
  kit.spot({ target: [POS[0] + 1.35, 2.6, POS[1] - 0.95], from: [POS[0] - 3, kit.ceiling - 0.4, POS[1] + 3], angle: 0.32, intensity: 900, shadow: false, cone: false });

  return {
    stations: 1,
    update(dt, t) {
      dotsF.update(dt);
      dotsB.update(dt);
      (glowF.material as THREE.SpriteMaterial).opacity = 0.3 + 0.25 * Math.sin(t * 2.2);
    },
    dispose() {
      exp.dispose();
    }
  };
}
