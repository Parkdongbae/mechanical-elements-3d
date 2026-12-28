// 사진 패널(docs/tech-museum-prd.md 0-4) — 3D 벽·전시대에 거는 액자와 전시대 창 안의 사진 칸. 사진 아래에는 「사진: 저작자, 라이선스」를 반드시 붙인다.
// 사진 정보는 박물관마다 표 한 곳(예: src/tech/comm/photos.ts)에서만 읽는다. 그 표는 docs/tech-images.md 와 같은 내용이어야 한다
// (scripts/tech-image-check.mjs 가 파일·표·문서를 맞춰 본다). 사진 파일은 public/tech/photo/<박물관>/<file>(긴 변 1600px 이하 webp).
// 표에 없거나(undefined) 파일을 못 읽으면 액자·사진 칸을 만들지 않는다 — 표가 비어 있어도 관은 그대로 열린다.
// 쓰는 법:
//   import { COMM_PHOTOS } from '../photos';            // 표
//   const p = findPhoto(COMM_PHOTOS, 'telegraph-key');   // id 로 찾기(없으면 undefined)
//   const fr = photoFrame('comm', p, { width: 1.2, bright: kit.bright });   // THREE.Group | null(사진이 없으면)
//   if (fr) { fr.position.set(x, 1.6, z); fr.rotation.y = …; kit.root.add(fr); }   // 액자 아래 출처 글이 함께 붙어 있다
//   const fig = photoFigure('comm', p);                  // 창 안 사진 칸 HTMLElement | null
//   if (fig) x.panel.body.appendChild(fig);
// 실물 사진은 3D 모형(원리)과 나란히 둔다. 사진을 3D 모형 대신 쓰지 않는다.
// 액자는 사진을 읽은 뒤 비율을 고치므로 mergeStatic 할 묶음(statics)에 넣지 말고 kit.root(또는 움직이지 않는 따로 묶음)에 단다.

import * as THREE from 'three';
import { textPlane } from '../../musk/kit/text';

export interface PhotoInfo {
  /** 표 안의 이름(전시대 코드가 찾을 때) */
  id: string;
  /** public/tech/photo/<박물관>/ 아래 파일 이름(.webp) */
  file: string;
  /** 사진 이름(사진 출처 창) */
  title: string;
  /** 어느 전시대에 거는가(전시대 id, 사진 출처 창) */
  station?: string;
  /** 저작자(위키미디어 공용 표기 그대로) */
  author: string;
  /** 라이선스: 'PD'(공유 저작물) · 'CC0' · 'CC BY 4.0' · 'CC BY-SA 3.0' 처럼 */
  license: string;
  /** 원본 주소(위키미디어 공용 파일 쪽) */
  source: string;
  /** 고친 내용(자르기·크기 줄이기 등). 없으면 「고치지 않음」 */
  edit?: string;
  /** 사진 크기(px). 있으면 액자를 처음부터 그 비율로 */
  w?: number;
  h?: number;
}

/** 쓸 수 있는 라이선스(PRD 0-4: 공유 저작물·CC0·CC BY·CC BY-SA). NC·ND 는 안 된다 */
export const LICENSE_OK = /^(PD|공유 저작물|공공누리 제1유형|CC0( 1\.0)?|CC BY( ([1-4]\.0|2\.5))?|CC BY-SA( ([1-4]\.0|2\.5))?)$/;

export function licenseOk(l: string): boolean {
  return LICENSE_OK.test(l.trim());
}

/** 화면에 쓰는 라이선스 이름(PD → 공유 저작물) */
export function licenseLabel(l: string): string {
  return /^PD$/i.test(l.trim()) ? '공유 저작물' : l.trim();
}

/** 「사진: 저작자, 라이선스」 */
export function photoCredit(p: PhotoInfo): string {
  const lic = licenseLabel(p.license);
  // 저작자가 비어 있거나 라이선스 이름과 같으면(공유 저작물) 한 번만 적는다
  return !p.author || p.author === lic ? `사진: ${lic}` : `사진: ${p.author}, ${lic}`;
}

export function photoUrl(museum: string, p: PhotoInfo): string {
  return `/tech/photo/${museum}/${p.file}`;
}

export function findPhoto(list: readonly PhotoInfo[], id: string): PhotoInfo | undefined {
  return list.find((p) => p.id === id);
}

/** 이 전시대에 거는 사진들 */
export function photosFor(list: readonly PhotoInfo[], station: string): PhotoInfo[] {
  return list.filter((p) => p.station === station);
}

/** 창 안의 사진 칸(사진 + 출처 한 줄). 사진이 없으면 null. 파일을 못 읽으면 칸을 숨긴다 */
export function photoFigure(museum: string, p: PhotoInfo | undefined, caption?: string): HTMLElement | null {
  if (!p || !licenseOk(p.license)) return null;
  const fig = document.createElement('figure');
  fig.className = 'tm-photo';
  const img = document.createElement('img');
  img.src = photoUrl(museum, p);
  img.alt = p.title;
  img.loading = 'lazy';
  img.decoding = 'async';
  if (p.w && p.h) img.style.aspectRatio = `${p.w} / ${p.h}`;
  img.addEventListener('error', () => (fig.hidden = true));
  const cap = document.createElement('figcaption');
  if (caption) {
    const b = document.createElement('b');
    b.textContent = caption;
    cap.appendChild(b);
  }
  const s = document.createElement('small');
  s.textContent = photoCredit(p);
  cap.appendChild(s);
  fig.append(img, cap);
  return fig;
}

export interface PhotoFrameOpts {
  /** 사진 너비 m(기본 1.0). 높이는 사진 비율 */
  width?: number;
  bright: boolean;
  /** 테 색(기본 황동색) */
  frameColor?: number;
  /** 출처 글 높이 m(기본 너비의 0.05, 0.035 이상) */
  creditH?: number;
}

/**
 * 3D 액자(테 + 사진 + 아래 출처 글). 가운데가 원점, 앞 = +z. 사진이 없거나 라이선스가 맞지 않으면 null.
 * 비율(w·h)이 표에 없으면 4:3 으로 걸었다가 사진을 읽은 뒤 비율을 맞춘다. 못 읽으면 액자째 숨긴다.
 */
export function photoFrame(museum: string, p: PhotoInfo | undefined, o: PhotoFrameOpts): THREE.Group | null {
  if (!p || !licenseOk(p.license)) return null;
  const W = o.width ?? 1.0;
  const g = new THREE.Group();
  g.name = `photo:${p.id}`;
  const border = Math.max(0.03, W * 0.045);
  const frameM = new THREE.MeshStandardMaterial({ color: o.frameColor ?? 0xb08a3e, metalness: 0.85, roughness: 0.32 });
  const backM = new THREE.MeshStandardMaterial({ color: o.bright ? 0xf3ecdc : 0x15120c, roughness: 0.8 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.04), frameM);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), backM);
  mat.position.z = 0.021;
  const picM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  picM.color.setScalar(o.bright ? 0.92 : 0.8);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), picM);
  pic.position.z = 0.023;
  pic.userData.noAO = true;
  const creditH = o.creditH ?? Math.max(0.035, W * 0.05);
  const credit = textPlane(photoCredit(p), creditH, { size: 40, weight: 700, color: o.bright ? '#3a2c10' : '#e9dcbc', pad: 6 });
  g.add(frame, mat, pic, credit);
  const layout = (aspect: number): void => {
    const H = W / aspect;
    pic.scale.set(W, H, 1);
    mat.scale.set(W + border, H + border, 1);
    frame.scale.set(W + border * 2, H + border * 2, 1);
    // 출처 글: 액자 아래 왼쪽 맞춤, 너비가 액자보다 길면 줄인다
    const cw = (credit.geometry as THREE.PlaneGeometry).parameters.width;
    const k = Math.min(1, (W + border * 2) / cw);
    credit.scale.setScalar(k);
    credit.position.set(-(W / 2 + border) + (cw * k) / 2, -(H / 2 + border) - (creditH * k) / 2 - 0.02, 0.025);
  };
  layout(p.w && p.h ? p.w / p.h : 4 / 3);
  new THREE.TextureLoader().load(
    photoUrl(museum, p),
    (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      picM.map = t;
      picM.needsUpdate = true;
      const im = t.image as { width?: number; height?: number } | undefined;
      if (!(p.w && p.h) && im?.width && im.height) layout(im.width / im.height);
    },
    undefined,
    () => {
      g.visible = false;
    }
  );
  return g;
}
