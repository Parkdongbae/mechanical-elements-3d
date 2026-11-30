// 498 사이펀 압력계 전용 키트 — 눈금 숫자판 digit498(), 흐름 점 무리 dots498().
// 설계표 docs/mm507-sheets/498.md 「키트 추가」 절의 사양 그대로.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { setMM } from './mm';

/** 눈금 숫자 평면 — 128×128 투명 캔버스에 검은 굵은 글자. 텍스처는 모델 dispose 에서 해제 */
export function digit498(text: string, h: number): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#15181c';
    ctx.font = 'bold 100px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 68);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(h, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false })
  );
  m.name = `digit${text}`;
  return m;
}

/** 흐름 점 무리 — 구 메시 count 개. kind 'flow': 화살표를 꺼도 남고 검사·이름표 대상에서 뺀다 */
export function dots498(count: number, r: number, color: number, glowI = 0.7): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(r, 12, 10);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, glow(color, glowI));
    m.castShadow = false;
    m.visible = false;
    g.add(m);
  }
  setMM(g, { kind: 'flow' });
  return g;
}
