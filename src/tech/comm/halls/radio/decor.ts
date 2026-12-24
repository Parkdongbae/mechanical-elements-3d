// 전파관 소리·그림 구역 벽가 소품(검증 담당이 더함): 넓은 바닥에 전시대만 있어 휑해 보이던 것을 시대 소품으로 채운다.
// 움직이지 않으므로 모두 c.statics(재질별로 합쳐짐)에 넣고, 이미 쓰는 재질만 써서 그리기 호출이 거의 늘지 않게 한다.
// 통로(|z| < 2.2)와 전시대 자리에서 멀리, 벽에서 0.5 m 안쪽에만 둔다(사람이 부딪힐 일 없는 자리라 충돌은 달지 않음).
import * as THREE from 'three';
import type { Ctx } from './common';
import { box, cyl } from './c/util';

/** 바닥 위 자리(x, z)에 yaw 만큼 돌린 묶음을 만들어 statics 에 붙인다 */
function spot(c: Ctx, x: number, z: number, yaw: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  c.statics.add(g);
  return g;
}

/** 1920년대 거실용 큰 라디오 장(호두나무 상자 + 천 덮인 스피커 + 다이얼 창 + 손잡이 셋) */
function consoleRadio(c: Ctx, x: number, z: number, yaw: number): void {
  const M = c.M;
  const cloth = c.P.get('rd:cloth', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb89a68 : 0x6a5434, roughness: 0.95 }));
  const g = spot(c, x, z, yaw);
  box(0.9, 1.1, 0.42, M.wood, 0, 0.55, 0, g);
  box(0.96, 0.05, 0.46, M.woodLight, 0, 1.125, 0, g);
  box(0.6, 0.44, 0.02, cloth, 0, 0.42, 0.215, g);
  box(0.5, 0.12, 0.02, M.paper, 0, 0.86, 0.215, g);
  for (const kx of [-0.22, 0, 0.22]) cyl(0.035, 0.035, 0.03, M.ebonite, kx, 0.72, 0.225, g, 12).rotation.x = Math.PI / 2;
  for (const lx of [-0.38, 0.38]) box(0.06, 0.12, 0.06, M.woodLight, lx, 0.06, 0.15, g);
}

/** 나팔 확성기(1920년대 라디오에 꽂아 쓰던 것)를 올린 작은 탁자 */
function hornTable(c: Ctx, x: number, z: number, yaw: number): void {
  const M = c.M;
  const g = spot(c, x, z, yaw);
  box(0.6, 0.04, 0.42, M.woodLight, 0, 0.7, 0, g);
  for (const [lx, lz] of [[-0.26, -0.17], [0.26, -0.17], [-0.26, 0.17], [0.26, 0.17]] as const) box(0.04, 0.7, 0.04, M.wood, lx, 0.35, lz, g);
  cyl(0.06, 0.08, 0.06, M.ebonite, 0, 0.75, -0.05, g, 14);
  cyl(0.02, 0.02, 0.3, M.brass, 0, 0.93, -0.05, g, 8);
  const horn = cyl(0.2, 0.025, 0.36, M.brass, 0, 1.12, 0.1, g, 20);
  horn.rotation.x = Math.PI / 2.6;
}

/** 다리 달린 1950~60년대 텔레비전 수상기 */
function tvConsole(c: Ctx, x: number, z: number, yaw: number): void {
  const M = c.M;
  const g = spot(c, x, z, yaw);
  box(0.78, 0.62, 0.5, M.wood, 0, 0.71, 0, g);
  box(0.5, 0.4, 0.02, M.ebonite, -0.08, 0.73, 0.255, g);
  for (const ky of [0.82, 0.66]) cyl(0.03, 0.03, 0.03, M.brass, 0.27, ky, 0.255, g, 12).rotation.x = Math.PI / 2;
  for (const [lx, lz] of [[-0.32, -0.18], [0.32, -0.18], [-0.32, 0.18], [0.32, 0.18]] as const) cyl(0.015, 0.012, 0.4, M.iron, lx, 0.2, lz, g, 6);
  const a1 = cyl(0.005, 0.005, 0.5, M.iron, -0.08, 1.2, 0, g, 5);
  a1.rotation.z = 0.5;
  const a2 = cyl(0.005, 0.005, 0.5, M.iron, 0.08, 1.2, 0, g, 5);
  a2.rotation.z = -0.5;
}

/** 소리 구역(C): 북쪽 벽가에 라디오 장과 나팔 확성기 */
export function decorC(c: Ctx): void {
  consoleRadio(c, 9.2, -12.3, 0);
  hornTable(c, 4.4, -12.3, 0);
}

/** 그림 구역(D): 북쪽 벽가와 남쪽 벽가에 옛 텔레비전 수상기 */
export function decorD(c: Ctx): void {
  tvConsole(c, 26.2, -12.3, 0);
  tvConsole(c, 28.6, 12.3, Math.PI);
}
