#!/usr/bin/env node
// Reproducible local CDP recorder for the pinned Rosetta Stone demo.
// Requires installed Chrome, Node 22+, and FFmpeg. No browser automation package.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { once } from 'node:events';
const root='/home/nik/dev/StoryTeller';
const html=`file://${root}/examples/rosetta-stone/index.html`;
const frames=1210, fps=25, chrome='/usr/bin/google-chrome';
const profile=await mkdtemp(join(tmpdir(),'storyteller-prod-profile-'));
const browser=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--window-size=1280,800','about:blank'],{stdio:'ignore'});
let ff;
try {
 let portFile=join(profile,'DevToolsActivePort');
 for(let i=0;i<150;i++){try{await readFile(portFile);break}catch{await delay(100)}}
 const port=(await readFile(portFile,'utf8')).split('\n')[0];
 const tabs=await (await fetch(`http://127.0.0.1:${port}/json`)).json();
 const tab=tabs.find(x=>x.type==='page');
 const ws=new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let id=0; const pending=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}))});
 const ev=async(expression)=>{const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value};
 await cdp('Page.enable'); await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:html}); await delay(1600);
 await ev(`(()=>{document.documentElement.style.cssText+=';width:1280px;height:800px';document.body.style.cssText+=';width:1280px;height:800px';const s=document.createElement('style');s.textContent='#demo-caption{position:fixed;z-index:99999;left:0;right:0;bottom:0;background:rgba(15,16,18,.94);color:#fff;text-align:center;padding:14px 24px;font:600 22px/1.2 system-ui;border-top:2px solid #e58fa0}#demo-card{position:fixed;z-index:99998;inset:0;background:rgba(12,13,15,.88);display:flex;align-items:center;justify-content:center;text-align:center;color:#fff;font:600 42px/1.2 Georgia}#demo-card small{display:block;font:18px system-ui;color:#ddd;margin-top:14px}';document.head.append(s);const c=document.createElement('div');c.id='demo-caption';document.body.append(c);const d=document.createElement('div');d.id='demo-card';d.innerHTML='<div>StoryTeller<small>The Rosetta Stone · a story with sources</small></div>';document.body.append(d);return true})()`);
 const png=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','png','-i','pipe:0','-an','-c:v','ffv1','-level','3','-pix_fmt','yuv420p','-r',String(fps),'-frames:v',String(frames),'/home/nik/dev/StoryTeller/docs/demo-videos/raw-footage/StoryTeller-Rosetta-lossless.mkv'],{stdio:['pipe','ignore','inherit']});
 ff=png;
 const beat=async(t)=>{
   if(t===0) await ev(`document.querySelector('#demo-card').style.display='flex';document.querySelector('#demo-caption').textContent='One decree. Three scripts.'`);
   if(t===2) await ev(`document.querySelector('#demo-card').style.display='none';document.querySelector('#demo-caption').textContent='Follow the Rosetta Stone story in StoryTeller.'`);
   if(t===12.52){await delay(500);await ev(`(()=>{const n=[...document.querySelectorAll('#tl [data-id]')].find(x=>x.getAttribute('aria-label')?.startsWith('The decree of 27 March'));if(!n)throw new Error('Timeline decree node missing; available: '+[...document.querySelectorAll('#tl [data-id]')].map(x=>x.getAttribute('aria-label')).join('|'));n.dispatchEvent(new MouseEvent('click',{bubbles:true}));document.querySelector('#demo-caption').textContent='Evidence and source links together.'})()`)}
   if(t===20.52) await ev(`document.querySelector('#panel').scrollTop=document.querySelector('#panel').scrollHeight`);
   if(t===23.72) await ev(`(()=>{const p=document.querySelector('#panel');p.scrollTop=p.scrollHeight;const a=[...p.querySelectorAll('a')].find(x=>x.href.includes('britishmuseum.org/collection/object/Y_EA24'));if(!a)throw new Error('British Museum EA24 citation missing from panel');a.focus();document.querySelector('#demo-caption').textContent='British Museum collection record · EA24' })()`);
   if(t===33.92){await cdp('Page.navigate',{url:html});await delay(1200);await ev(`(()=>{const c=document.createElement('div');c.id='demo-caption';c.textContent='Graph · sourced and inferred connections';c.style='position:fixed;z-index:99999;left:0;right:0;bottom:0;background:rgba(15,16,18,.94);color:white;text-align:center;padding:14px 24px;font:600 22px/1.2 system-ui;border-top:2px solid #e58fa0';document.body.append(c);const d=document.createElement('div');d.id='demo-card';d.style='position:fixed;z-index:99998;inset:0;background:rgba(12,13,15,.88);display:none;align-items:center;justify-content:center;text-align:center;color:white;font:600 42px Georgia';document.body.append(d);document.querySelector('[data-v="graph"]').click()})()`) }
   if(t===41) await ev(`document.querySelector('[data-v="read"]').click();document.querySelector('#demo-caption').textContent='Read · follow the account with its citations'`);
   if(t===47.32) await ev(`document.querySelector('#demo-card').innerHTML='<div>StoryTeller<br><span style="font:18px system-ui">A story with sources</span></div>';document.querySelector('#demo-card').style.display='flex';document.querySelector('#demo-caption').textContent='Explore the story. Check the sources.'`);
 };
 for(let f=0;f<frames;f++){
   const t=f/fps;
   for(const x of [0,2,12.52,20.52,23.72,33.92,41,47.32])if(f===Math.round(x*fps))await beat(x);
   const shot=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
   if(!ff.stdin.write(Buffer.from(shot.data,'base64')))await once(ff.stdin,'drain');
 }
 ff.stdin.end();const [code]=await once(ff,'close');if(code!==0)throw Error(`FFmpeg capture exited ${code}`);
 ws.close();
} finally {browser.kill('SIGTERM');await delay(400);await rm(profile,{recursive:true,force:true})}
