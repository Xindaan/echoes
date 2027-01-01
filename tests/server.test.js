import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createAppServer} from '../server.mjs';

test('local HTTP server serves every offline asset, disallows external connections, and exposes no project files',async t=>{
  const server=createAppServer();server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
  const origin=`http://127.0.0.1:${server.address().port}`;
  for(const asset of ['/','/labor-2d.html','/favicon.svg','/src/style.css','/src/app.js','/src/model.js','/src/render.js','/src/audio.js','/src/input.js','/src3d/app.js','/src3d/model.js','/src3d/world.js','/src3d/math.js','/src3d/render.js','/src3d/audio.js','/src3d/input.js','/src3d/style.css']){
    const response=await fetch(origin+asset);assert.equal(response.status,200,asset);
    assert.match(response.headers.get('content-security-policy'),/connect-src 'none'/);
    const text=await response.text();assert.ok(text.length>50);
    assert.doesNotMatch(text,/(?:src|href)=["']https?:\/\//);
    assert.doesNotMatch(text,/@import|fetch\(|WebSocket|https:\/\/fonts/);
  }
  for(const asset of ['/vendor/three.module.min.js','/vendor/three.core.min.js','/vendor/THREE-LICENSE.txt']){
    const response=await fetch(origin+asset);assert.equal(response.status,200,asset);assert.ok((await response.text()).length>1000);
  }
  for(const path of ['/vendor/three.module.js','/vendor/three.core.js','/package.json','/tests/model.test.js','/docs/qa/verification.md','/.env','/../server.mjs']){
    assert.equal((await fetch(origin+path)).status,404,path);
  }
  assert.equal((await fetch(origin+'/src/app.js',{method:'POST'})).status,404);
});

test('3D renderer and local Three.js entry have a complete, matching module graph',async()=>{
  const {REVISION,PerspectiveCamera,Vector3}=await import('../vendor/three.module.min.js');
  const core=await import('../vendor/three.core.min.js');
  assert.equal(REVISION,'180');
  assert.equal(Vector3,core.Vector3);
  assert(new PerspectiveCamera().isPerspectiveCamera);
  const {ExpeditionRenderer}=await import('../src3d/render.js');
  assert.equal(typeof ExpeditionRenderer,'function');
});
