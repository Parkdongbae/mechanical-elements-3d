// 통신기술 박물관 사진 표 — 이 박물관의 사진 정보는 여기 한 곳에서만 읽는다(src/tech/shared/photo.ts).
// docs/tech-images.md 의 표와 같은 내용이어야 하고, 파일은 public/tech/photo/comm/<file> 에 둔다.
// scripts/tech-image-check.mjs 가 셋(파일·이 표·문서)이 맞는지 본다 — 표에 없는 사진 파일이 있으면 실패.
// 한 줄 꼴:
//   { id: 'telegraph-key', file: 'telegraph-key.webp', title: '모스 전신기의 누름쇠', station: 'telegraph-morse-build',
//     author: '저작자 표기 그대로', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:…', edit: '긴 변 1600px 로 줄임', w: 1600, h: 1067 },
// license: 'PD'(공유 저작물) · 'CC0' · 'CC BY 4.0' · 'CC BY-SA 3.0' …(NC·ND 는 넣지 않는다).
// 표가 비어 있어도 박물관은 그대로 열린다(사진이 없으면 액자·사진 칸을 만들지 않는다).

import type { PhotoInfo } from '../shared/photo';

export const COMM_PHOTOS: PhotoInfo[] = [];
