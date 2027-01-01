import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('.',import.meta.url));
const assets=new Map([
  ['/','index.html'],['/index.html','index.html'],['/labor-2d.html','labor-2d.html'],['/favicon.svg','favicon.svg'],
  ...['app.js','style.css','model.js','render.js','audio.js','input.js'].map(name=>[`/src/${name}`,`src/${name}`]),
  ...['app.js','style.css','model.js','world.js','math.js','render.js','audio.js','input.js'].map(name=>[`/src3d/${name}`,`src3d/${name}`]),
  ...['three.module.min.js','three.core.min.js','THREE-LICENSE.txt'].map(name=>[`/vendor/${name}`,`vendor/${name}`])
]);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'};
export function createAppServer(){return http.createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  const filename=assets.get(pathname);
  if(!filename || !['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end('Not found');return;}
  try{
    const data=await readFile(path.join(root,filename));
    res.writeHead(200,{'Content-Type':types[path.extname(filename)],'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self' blob:; connect-src 'none'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});
    res.end(req.method==='HEAD'?undefined:data);
  }catch{res.writeHead(500);res.end('Local asset unavailable');}
});}
if(process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const port=Number(process.env.PORT||5186);
  const server=createAppServer();
  server.on('error',error=>{console.error(`Echoes konnte nicht starten: ${error.message}`);process.exitCode=1;});
  server.listen(port,'127.0.0.1',()=>console.log(`Echoes läuft lokal: http://127.0.0.1:${server.address().port}\nBeenden: Strg+C`));
}
