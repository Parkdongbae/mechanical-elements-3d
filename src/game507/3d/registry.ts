// 모형 등록부. parts·sources·loads 폴더의 *.ts 를 모두 모은다 — 새 파일을 넣기만 하면 등록되고 이 파일은 고칠 일이 없다.
// 각 파일은 `export default { 부품id: { build(c) {...} }, ... } satisfies ModelMap` 꼴이다.
/// <reference types="vite/client" />
import type { ModelDef, ModelMap } from './types';

const join = (files: Record<string, unknown>): ModelMap => Object.assign({}, ...Object.values(files)) as ModelMap;
export const MODELS = {
  parts: join(import.meta.glob('./parts/*.ts', { eager: true, import: 'default' })),
  sources: join(import.meta.glob('./sources/*.ts', { eager: true, import: 'default' })),
  loads: join(import.meta.glob('./loads/*.ts', { eager: true, import: 'default' }))
};
export const modelOf = (kind: keyof typeof MODELS, id: string): ModelDef | undefined => MODELS[kind][id];
