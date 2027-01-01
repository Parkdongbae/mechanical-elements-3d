// out → ../제미나이 오토마타 스킬 에 덮어쓰기(그 폴더의 다른 파일은 지우지 않음)
import {ROOT} from './root.mjs';import fs from 'fs';import path from 'path';
const a='out/제미나이 오토마타 스킬',b=path.resolve(ROOT,'..','제미나이 오토마타 스킬');if(!fs.existsSync(a))throw Error('먼저 npm run build');fs.cpSync(a,b,{recursive:true,force:true});console.log('저장:',b);
// 저장소 안에 있으면 사이트의 오토마타 만들기 페이지(public/mm507/automata)에도 넣는다
const w=path.resolve(ROOT,'..','..','public','mm507','automata');if(fs.existsSync(w)){fs.copyFileSync(a+'/오토마타 공방.html',w+'/workshop.html');fs.copyFileSync(a+'/제미나이에 첨부할 파일.md',w+'/gemini.md');console.log('저장:',w)}
