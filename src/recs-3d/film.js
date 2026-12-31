const {spawn}=require('child_process'),fs=require('fs');const D=__dirname,port=9922;
const c=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--allow-file-access-from-files','--remote-debugging-port='+port,'--user-data-dir='+D+'/p'+port,'about:blank'],{stdio:'ignore'});
const z=t=>new Promise(r=>setTimeout(r,t));setTimeout(()=>{console.log('TIMEOUT');c.kill();process.exit(2)},540000);
(async()=>{let t;for(let i=0;i<60&&!t;i++){await z(250);try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0,m={};ws.onmessage=e=>{const d=JSON.parse(e.data);if(m[d.id])m[d.id](d.result)};
const cmd=(method,params={})=>new Promise(r=>{m[++id]=r;ws.send(JSON.stringify({id,method,params}))});const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)console.log(r.exceptionDetails.exception?.description?.slice(0,900));return r.result?.value};
await cmd('Page.navigate',{url:'file:///'+D.replace(/\\/g,'/')+'/index.html'});await z(1500);
for(const [k,name,br] of [[0,'press',1.0e6],[1,'merge',1.1e6]]){const s=Date.now();
await ev(`(async()=>{const Z=960,F=180,fps=30;const mx=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:Z,height:Z},fastStart:'in-memory'});
const en=new VideoEncoder({output:(a,b)=>mx.addVideoChunk(a,b),error:e=>{window.err=String(e)}});en.configure({codec:'avc1.640020',width:Z,height:Z,bitrate:${br},framerate:fps,latencyMode:'quality',bitrateMode:'variable'});
for(let i=0;i<F;i++){render(${k},i/F,Z,18,.6/F);const f=new VideoFrame(cv,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});en.encode(f,{keyFrame:i===0});f.close();if(i%6===0)await new Promise(r=>setTimeout(r,0));while(en.encodeQueueSize>4)await new Promise(r=>setTimeout(r,5))}
await en.flush();mx.finalize();const b=new Uint8Array(mx.target.buffer);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));window.out=btoa(s);return b.length})()`);
const o=await ev('window.out');fs.writeFileSync(`${D}/${name}.mp4`,Buffer.from(o,'base64'));console.log(name,fs.statSync(`${D}/${name}.mp4`).size,(Date.now()-s)/1000+'s',await ev('window.err'));
await ev(`render(${k},0,960,40)`);fs.writeFileSync(`${D}/${name}.png`,Buffer.from((await ev('png()')).split(',')[1],'base64'))}
c.kill();process.exit()})();
