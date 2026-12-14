// 운전석 시점 실내: 대시보드, 운전대(조향각만큼 돎), 가운데 화면(동력 흐름 도해), 앞 기둥·지붕 테, 보닛.
// 차 모델 안쪽 면이 없을 수 있어 운전석 시점에서는 차 모델을 숨기고 이것을 보인다. 차 좌표: +z 앞, +x 왼쪽(운전석은 왼쪽).

import * as THREE from 'three';

export interface Cockpit {
  group: THREE.Group;
  wheel: THREE.Object3D;
  eye: THREE.Vector3;
  screen: HTMLCanvasElement;
  screenTex: THREE.CanvasTexture;
}

export function buildCockpit(dim: { w: number; h: number; l: number }, paintColor: THREE.Color, steel: boolean): Cockpit {
  const g = new THREE.Group();
  g.name = 'drive-cockpit';
  const eyeY = Math.max(1.08, dim.h - 0.3);
  const eye = new THREE.Vector3(dim.w * 0.2, eyeY, -0.12);
  const dashY = eyeY - 0.42;
  const dashZ = eye.z + 0.72;
  const soft = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.85 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.35, metalness: 0.6 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.6 });

  // 대시보드: 낮고 길게(테슬라 실내처럼 단순한 수평 판)
  const dashShape = new THREE.Shape();
  dashShape.moveTo(-0.1, 0);
  dashShape.lineTo(0.5, 0);
  dashShape.quadraticCurveTo(0.62, 0.02, 0.6, 0.1);
  dashShape.lineTo(0.05, 0.14);
  dashShape.quadraticCurveTo(-0.12, 0.12, -0.1, 0);
  const dashGeo = new THREE.ExtrudeGeometry(dashShape, { depth: dim.w * 0.9, bevelEnabled: false, curveSegments: 8 });
  dashGeo.rotateY(-Math.PI / 2);
  dashGeo.translate(dim.w * 0.45, 0, 0);
  const dash = new THREE.Mesh(dashGeo, soft);
  dash.position.set(0, dashY - 0.12, dashZ - 0.05);
  g.add(dash);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(dim.w * 0.86, 0.025, 0.02), trim);
  strip.position.set(0, dashY + 0.02, dashZ - 0.15);
  g.add(strip);

  // 운전대(둥근 테 + 가로 살)
  const wheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 10, 40), black);
  wheel.add(rim);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.03), soft);
  wheel.add(spoke);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.04, 20).rotateX(Math.PI / 2), soft);
  wheel.add(hub);
  const wheelMount = new THREE.Group();
  wheelMount.position.set(eye.x, eyeY - 0.3, eye.z + 0.5);
  wheelMount.rotation.x = -0.35;
  wheelMount.add(wheel);
  g.add(wheelMount);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 10), soft);
  column.rotation.x = Math.PI / 2 - 0.35;
  column.position.set(eye.x, eyeY - 0.36, eye.z + 0.66);
  g.add(column);

  // 가운데 화면(가로)
  const screen = document.createElement('canvas');
  screen.width = 384;
  screen.height = 240;
  const screenTex = new THREE.CanvasTexture(screen);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.225), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  scr.position.set(-0.02, dashY + 0.08, dashZ - 0.18);
  scr.rotation.x = -0.25;
  scr.rotation.y = 0.18;
  g.add(scr);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.245, 0.015), black);
  bezel.position.copy(scr.position);
  bezel.rotation.copy(scr.rotation);
  bezel.translateZ(-0.01);
  g.add(bezel);

  // 앞 기둥(A 필러)과 지붕 테
  const pillar = (sx: number): void => {
    const a = new THREE.Vector3(sx * dim.w * 0.44, dashY + 0.02, dashZ + 0.12);
    const b = new THREE.Vector3(sx * dim.w * 0.41, eyeY + 0.3, eye.z + 0.28);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, len, 0.1), black);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.lookAt(b);
    m.rotateX(Math.PI / 2);
    g.add(m);
  };
  pillar(1);
  pillar(-1);
  const header = new THREE.Mesh(new THREE.BoxGeometry(dim.w * 0.86, 0.08, 0.35), black);
  header.position.set(0, eyeY + 0.31, eye.z + 0.15);
  g.add(header);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.02), black);
  mirror.position.set(0, eyeY + 0.2, eye.z + 0.45);
  g.add(mirror);

  // 보닛(차 색, 앞으로 갈수록 낮아지는 곡면)
  const hoodL = dim.l / 2 - (dashZ + 0.1);
  const hoodGeo = new THREE.PlaneGeometry(dim.w * 0.92, hoodL, 12, 8);
  hoodGeo.rotateX(-Math.PI / 2);
  const hp = hoodGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i);
    const z = hp.getZ(i);
    const t = (z + hoodL / 2) / hoodL; // 0 = 앞유리 쪽, 1 = 앞 끝
    const k = steel ? 0.08 * t : 0.06 * t + 0.16 * t * t;
    hp.setY(i, -k - ((x * x) / (dim.w * dim.w)) * 0.18);
  }
  hoodGeo.computeVertexNormals();
  const hoodMat = steel
    ? new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.3 })
    : new THREE.MeshPhysicalMaterial({ color: paintColor, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  const hood = new THREE.Mesh(hoodGeo, hoodMat);
  hood.position.set(0, dashY + 0.0, dashZ + 0.1 + hoodL / 2);
  g.add(hood);
  g.visible = false;
  return { group: g, wheel, eye, screen, screenTex };
}
