// 질병관리청 2017 소아청소년 성장도표 엑셀(압축 해제 폴더) → src/data/growth.js
import fs from 'fs';const d=process.argv[2];
const ss=[...fs.readFileSync(d+'/xl/sharedStrings.xml','utf8').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>[...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map(x=>x[1]).join(''));
const sheet=i=>[...fs.readFileSync(`${d}/xl/worksheets/sheet${i}.xml`,'utf8').matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map(r=>{const o={};for(const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const v=/<v>([^<]*)<\/v>/.exec(c[3]||'');if(v)o[c[1]]=/t="s"/.test(c[2])?ss[+v[1]]:v[1]}return o});
const out={};for(const[k,i]of[['height',1],['weight',2],['bmi',3]]){out[k]={};for(const r of sheet(i)){if(r.A!=='1'&&r.A!=='2')continue;const s=r.A==='1'?'M':'F';(out[k][s]??=[]).push([+r.C,+(+r.D).toFixed(4),+(+r.E).toFixed(4),+(+r.F).toFixed(5)])}
 for(const s of['M','F']){const a=out[k][s];const st=a[0][0];a.forEach((r,i)=>{if(r[0]!==st+i)throw Error(k+s+i+JSON.stringify(r))});out[k][s]={start:st,lms:a.map(r=>r.slice(1))};console.log(k,s,st,st+a.length-1,JSON.stringify(a.at(-1)))}}
fs.writeFileSync('src/data/growth.js','// 출처: 질병관리청·대한소아청소년과학회, 2017 소아청소년 성장도표 (공공누리 제2유형: 출처표시·상업적 이용금지)\n// 값: [L, M, S] (만 나이 개월 순)\nexport default '+JSON.stringify(out)+';\n');
