// 조선관 「그때」 ①② 시작 이야기: 500원 지폐 전시대, 거북선 모형, 조선소와 배를 한꺼번에(두 줄 타임라인).
import * as THREE from 'three';
import { type Ctx, roundPlinth, light, tagSheet, RUST } from '../common';
import { TEXT } from '../data';
import { buildBanknote } from './banknote';
import { buildTurtle } from './turtle';
import { buildTwin } from './twin';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
}

export function buildStory(c: Ctx): Part {
  const note = buildBanknote(c, [-27.6, -3.2]);
  // 거북선 모형: 둥근 받침 위 물결 판(배 밑이 물에 잠김)
  const tx = -27.2;
  const tz = 5.2;
  const th = 0.62;
  roundPlinth(c, tx, tz, 1.55, th);
  const waterM = c.P.get('sh:waveDisc', () => new THREE.MeshPhysicalMaterial({ color: 0x1d5a86, roughness: 0.12, metalness: 0.1, clearcoat: 1 }));
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.06, 48), waterM);
  // 물결: 윗면 점을 살짝 들썩이게(한 번만)
  const dp = disc.geometry.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < dp.count; k++) if (dp.getY(k) > 0) dp.setY(k, 0.03 + 0.008 * Math.sin(dp.getX(k) * 9) * Math.cos(dp.getZ(k) * 7));
  disc.geometry.computeVertexNormals();
  disc.position.set(tx, th + 0.03, tz);
  c.statics.add(disc);
  const turtle = buildTurtle();
  turtle.group.position.set(tx, th + 0.06, tz);
  turtle.group.rotation.y = -0.5;
  c.kit.root.add(turtle.group);
  c.kit.root.add(tagSheet([{ text: TEXT.simple, pos: [tx + 0.88, th + 0.1, tz + 0.88], yaw: Math.PI / 4, pitch: 1.1, color: RUST }], 0.06));
  // 지폐·거북선 둘을 함께 비추는 조명 하나(빛 수를 아낀다)
  light(c, [-23.5, 12, 7.5], [-27.4, 0.8, 1.2], { intensity: 130, angle: 0.5, lens: 'warm', color: 0xffe9cc });
  c.kit.station({
    id: 'turtle-ship',
    title: TEXT.turtle.title,
    pos: [tx, tz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.1,
    bubbleY: th + 1.5,
    desc: TEXT.turtle.desc,
    view: { pos: [tx + 2.6, 1.9, tz + 2.4], target: [tx, th + 0.4, tz] }
  });
  const twin = buildTwin(c, [-16.8, 0.6]);
  return {
    stations: 3,
    update(dt: number, t: number): void {
      note.update(dt, t);
      turtle.update(dt, t);
      twin.update(dt, t);
    }
  };
}
