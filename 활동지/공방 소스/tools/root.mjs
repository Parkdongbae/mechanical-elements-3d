import {fileURLToPath} from 'url';import path from 'path';import fs from 'fs';
export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(ROOT); // 어디서 실행해도 공방 소스 폴더 기준
export const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
