// 건설관 퀴즈 전시대(원리 문제 6개): 안전모 한 점이 놓인 둥근 받침. 맞힌 수 = 수첩의 별.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gloss } from '../../../musk/kit/mats';
import { textSprite } from '../../../musk/kit/text';
import { TEXT } from './data';
import { roundPlinth, light, type Ctx, type Zone } from './common';

const PLINTH_H = 0.7;

function hardHat(): THREE.Group {
  const g = new THREE.Group();
  const shell = gloss(0xffcf1f, 0.28);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  dome.scale.set(1, 0.92, 1.12);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.025, 40), shell);
  brim.scale.set(1, 1, 1.28);
  brim.position.set(0, 0.0, 0.0);
  // 앞 챙(앞쪽으로 길게 나온 반달)
  const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.022, 32, 1, false, 0, Math.PI), shell);
  peak.position.set(0, 0.002, 0.13);
  peak.scale.set(1, 1, 0.9);
  peak.rotation.y = -Math.PI / 2;
  // 위 능선 두 줄
  const rib = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 8, 40, Math.PI), shell);
  rib.rotation.set(0, Math.PI / 2, 0);
  rib.position.y = 0.02;
  rib.scale.set(1.06, 1, 1);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.014, 6, 40, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.6 }));
  stripe.rotation.set(0, Math.PI / 2, 0);
  stripe.position.y = 0.01;
  // 같은 재질(노란 껍데기) 네 조각을 한 메시로 합친다(그리기 호출 줄이기)
  const parts = [dome, brim, peak, rib].map((m) => {
    m.updateMatrix();
    const gg = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    gg.deleteAttribute('uv');
    return gg;
  });
  const shellMesh = new THREE.Mesh(mergeGeometries(parts, false)!, shell);
  parts.forEach((p) => p.dispose());
  g.add(shellMesh, stripe);
  g.position.y = 0.04;
  return g;
}

export function buildQuiz(c: Ctx): Zone {
  const pos: [number, number] = [25.6, 11.8];
  roundPlinth(c, pos[0], pos[1], 0.85, PLINTH_H, true, true);
  const obj = new THREE.Group();
  const hat = hardHat();
  obj.add(hat);
  const q = textSprite('?', 0.3, { size: 120, bg: 'rgba(10,14,20,0.85)', color: '#ffd23a', pad: 26, radius: 40, weight: 900 });
  q.position.set(0, 0.9, 0);
  obj.add(q);
  c.kit.station({ id: 'build-quiz', title: TEXT.names.quiz, pos, object: obj, pedestal: 'none', collide: 0, reach: 3.2, spot: false, quiz: TEXT.quiz, verb: TEXT.verbs.quiz });
  // 받침 윗면(PLINTH_H)에 올린다: 키트는 받침 없음(높이 0)으로 놓으니 직접 올려 둔다
  obj.position.y = PLINTH_H;
  light(c, [pos[0] + 0.6, 7.2, pos[1] + 0.9], [pos[0], PLINTH_H + 0.2, pos[1]], { lens: 'cool', color: 0xe8f2ff, intensity: 120 });
  let t0 = 0;
  return {
    stations: 1,
    update(_dt, t) {
      t0 = t;
      hat.rotation.y = t0 * 0.4;
      q.position.y = 0.9 + 0.04 * Math.sin(t0 * 2);
    },
    dispose() {}
  };
}
