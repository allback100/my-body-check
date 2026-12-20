// 개발용: 소스가 바뀌면 다시 묶고, 폴더를 http 로 보여준다
import http from 'http';import fs from 'fs';import path from 'path';import{bundle}from'./build.mjs';
const T={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
http.createServer(async(q,s)=>{try{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);
  if(u==='/'||u==='/index.html'){s.setHeader('content-type',T['.html']);s.setHeader('cache-control','no-store');return s.end(await bundle())}
  const f=path.join(process.cwd(),path.normalize(u));s.setHeader('content-type',T[path.extname(f)]||'application/octet-stream');s.end(fs.readFileSync(f))}catch(e){s.statusCode=500;s.end(String(e.message||e));console.error(e.message)}}).listen(5178,'127.0.0.1',()=>console.log('http://localhost:5178'));
