// ★ 전용 장면 — 한옥 공방 한 칸에 놓인 베틀과 짜는 사람. 보는 자리는 베틀 옆(오른쪽이 도투마리, 왼쪽이 짜는 사람)이라 날실이 벌어지는 틈이 옆에서 보인다.
// 베틀의 움직임은 loom.ts 의 Loom.set 이 한 번에 놓는다(장면은 자리와 빛만).

import * as THREE from 'three';
import { type Ctx, canvasTex, rng, tagSheet } from '../common';
import { X_WEAVE as X } from '../data';
import { COL, box, cylY, join, paint } from '../mech';
import { Loom, REST, type LoomPose } from './loom';

export const ORIGIN = new THREE.Vector3(0, 0, 90);

export class WeaveScene {
  readonly group = new THREE.Group();
  readonly loom: Loom;
  private pTag: THREE.Mesh;
  private qTag: THREE.Mesh;
  private tagZ = 0;

  constructor(c: Ctx) {
    const g = this.group;
    g.position.copy(ORIGIN);
    g.visible = false;
    g.name = 'craft:weaveScene';
    // 뒷벽: 창살문과 한지 벽
    const wall = canvasTex(1024, 512, (q) => {
      q.fillStyle = '#efe5cd';
      q.fillRect(0, 0, 1024, 512);
      q.fillStyle = '#7a5230';
      q.fillRect(0, 0, 1024, 22);
      q.fillRect(0, 400, 1024, 16);
      for (const x of [0, 330, 694, 1002]) q.fillRect(x, 0, 24, 512);
      q.fillStyle = '#8a5c36';
      q.fillRect(24, 416, 978, 96);
      q.fillStyle = '#a9774a';
      for (let x = 24; x < 1002; x += 40) q.fillRect(x, 416, 37, 96);
      for (const x0 of [60, 734]) {
        q.fillStyle = '#fff8e4';
        q.fillRect(x0, 60, 230, 320);
        q.fillStyle = '#8a5f36';
        for (let x = 0; x <= 230; x += 23) q.fillRect(x0 + x - 2, 60, 5, 320);
        for (const y of [60, 80, 100, 210, 230, 340, 360, 380]) q.fillRect(x0, y - 2, 230, 5);
      }
    });
    const wm = new THREE.MeshBasicMaterial({ map: wall, toneMapped: false });
    if (!c.bright) wm.color.setScalar(0.72);
    const side = (w: number, x: number, z: number, ry: number): void => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 4.6), wm);
      o.position.set(x, 2.3, z);
      o.rotation.y = ry;
      g.add(o);
    };
    side(10, -2.4, 0, Math.PI / 2);
    side(9, 1.6, -5, 0);
    side(9, 1.6, 5, Math.PI);
    const r = rng(3);
    const planks = canvasTex(512, 512, (q) => {
      for (let i = 0; i < 8; i++) {
        const v = (r() - 0.5) * 18;
        q.fillStyle = `rgb(${186 + v},${142 + v},${94 + v})`;
        q.fillRect(0, i * 64, 512, 64);
        q.fillStyle = 'rgba(90,58,28,0.55)';
        q.fillRect(0, i * 64, 512, 3);
      }
    });
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
    planks.repeat.set(4, 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.8 }));
    floor.position.set(1.8, 0, 0);
    floor.receiveShadow = true;
    g.add(floor);
    g.add(new THREE.HemisphereLight(0xfffaf0, 0x9a8468, c.bright ? 2.4 : 1.5));
    const key = new THREE.SpotLight(0xfff0d8, c.bright ? 130 : 95, 0, 0.7, 0.6, 2);
    key.position.set(3.2, 4.2, 1.6);
    key.target.position.set(0, 0.7, -0.3);
    if (c.kit.quality === 'high') {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 12;
    }
    g.add(key, key.target);
    // 곁에 놓인 것: 옷감 두루마리와 실꾸리 바구니
    const deco: THREE.BufferGeometry[] = [paint(cylY(0.17, 0.2, -1.4, 0.1, 1.5, 28), COL.bamboo)];
    for (const [x, z, k] of [[-1.47, 1.45, COL.yarn], [-1.33, 1.46, COL.weft], [-1.4, 1.58, COL.warpP]] as const) deco.push(paint(new THREE.SphereGeometry(0.07, 18, 12).translate(x, 0.23, z), k));
    deco.push(paint(box(0.7, 0.36, 1.1, -1.9, 0.18, -1.3), COL.woodDark));
    [COL.cream, COL.weft, COL.warpQ].forEach((k, i) => deco.push(paint(new THREE.CylinderGeometry(0.075, 0.075, 0.85, 24).rotateX(Math.PI / 2).translate(-2.05 + i * 0.16, 0.436, -1.3), k)));
    const dm = new THREE.Mesh(join(deco), c.M.vc);
    dm.castShadow = true;
    g.add(dm);
    this.loom = new Loom(c, true, false);
    g.add(this.loom.g);
    // 날실 두 무리의 이름(색으로 가려 읽는다)
    const L = X.labels;
    const yaw = Math.PI / 2;
    // 좁은 세로 화면에서는 이름표가 커져 끝 글자가 앞다리 뒤로 들어가므로, 조금 줄이고 바디 쪽으로 옮긴다
    const narrow = window.innerWidth / Math.max(1, window.innerHeight) < 0.7;
    const th = narrow ? 0.042 : 0.05;
    this.tagZ = narrow ? 0.11 : 0;
    this.pTag = tagSheet([{ text: L.p, pos: [0, 0, 0], yaw, color: COL.warpP }], th);
    this.qTag = tagSheet([{ text: L.q, pos: [0, 0, 0], yaw, color: COL.warpQ }], th);
    g.add(this.pTag, this.qTag);
    this.draw(REST);
  }

  draw(p: LoomPose): void {
    this.loom.set(p);
    // 두 무리의 이름은 잉아와 비거미 사이에 — 위에 온 무리의 이름을 위에
    const y = 0.845;
    const up = p.foot > 0.5;
    this.pTag.position.set(0.46, y + (up ? 0.2 : -0.17), this.tagZ - 0.5);
    this.qTag.position.set(0.46, y + (up ? -0.17 : 0.25), this.tagZ + (up ? -0.5 : -0.48));
  }
}
