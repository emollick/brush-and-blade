// Render the move showcase at 25 fps with continuous anticipation, lunges,
// recoil and artist effects. Sprite silhouettes stay opaque and unblended.
const {createCanvas,loadImage}=require('./media-runtime/node_modules/@napi-rs/canvas');
const sharp=require('./media-runtime/node_modules/sharp');
const fs=require('fs/promises'),path=require('path'),vm=require('vm'),{spawn}=require('child_process');
const {ROSTER}=require('../engine.js');
const ROOT=path.join(__dirname,'..'),WORK=path.join(ROOT,'media-work/smooth'),OUT=path.join(ROOT,'share/smooth');
const ffmpeg=require('./media-runtime/node_modules/ffmpeg-static');
const FPS=25,COUNT=200,PERIOD=8;
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
async function run(args){await new Promise((resolve,reject)=>{const p=spawn(ffmpeg,['-hide_banner','-loglevel','error',...args],{windowsHide:true});let err='';p.stderr.on('data',d=>err+=d);p.on('error',reject);p.on('close',c=>c?reject(Error(err)):resolve());});}
async function cutFrame(file,r){
 const {data,info}=await sharp(file).extract({left:r.x,top:r.y,width:r.w,height:r.h}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const w=info.width,h=info.height,seen=new Uint8Array(w*h),q=[];
 function en(p){if(p<0||p>=w*h||seen[p])return;seen[p]=1;const k=p*4,R=data[k],G=data[k+1],B=data[k+2];if(R<48&&G<39&&B<64&&B>=G&&R-G<24)q.push(p);}
 for(let x=0;x<w;x++){en(x);en((h-1)*w+x);}for(let y=0;y<h;y++){en(y*w);en(y*w+w-1);}
 for(let i=0;i<q.length;i++){const p=q[i];data[p*4+3]=0;if(p%w>0)en(p-1);if(p%w<w-1)en(p+1);en(p-w);en(p+w);}
 for(const box of r.exclude||[])for(let y=Math.max(0,box[1]-r.y);y<Math.min(h,box[3]-r.y);y++)for(let x=Math.max(0,box[0]-r.x);x<Math.min(w,box[2]-r.x);x++)data[(y*w+x)*4+3]=0;
 // Do not remove disconnected foreground components: tassels separate the
 // weapon blades from their shafts in the original art.
 return loadImage(await sharp(data,{raw:{width:w,height:h,channels:4}}).png().toBuffer());
}
function motion(t){
 t=((t%PERIOD)+PERIOD)%PERIOD;
 const s={pose:0,x:0,y:0,angle:0,sy:1+.005*Math.sin(t*Math.PI),label:'Ready',fx:0,slash:0,parry:0};
 if(t<.8||t>=7.45)return s;
 if(t<1.6){const p=(t-.8)/.8;s.pose=1+Math.floor(p*6)%2;s.x=10*Math.sin(Math.PI*p);s.y=-3*Math.sin(Math.PI*p*6)**2;s.label='Footwork';return s;}
 if(t<4.2){
  const heavy=t>=2.8,u=t-(heavy?2.8:1.6),wind=heavy?.52:.32,active=heavy?.20:.16,recovery=heavy?.6:.6;
  s.label=heavy?'Heavy attack':'Light attack';
  if(u<wind){const p=ease(u/wind);s.pose=heavy?5:3;s.x=-(heavy?12:7)*p;s.angle=-(heavy?.035:.018)*p;s.sy=1-.018*p;}
  else if(u<wind+active){const p=ease((u-wind)/active);s.pose=heavy?6:4;s.x=lerp(heavy?-12:-7,heavy?28:21,p);s.angle=lerp(-.02,heavy?.048:.027,p);s.slash=Math.sin(Math.PI*(u-wind)/active);}
  else{const p=ease((u-wind-active)/recovery);s.pose=p<.8?7:0;s.x=(heavy?28:21)*(1-p);s.angle=(heavy?.048:.027)*(1-p);s.sy=1+.01*Math.sin(p*Math.PI);}
  return s;
 }
 if(t<5.2){const p=t-4.2;s.label=p>.4&&p<.64?'Parry':'Guard';s.pose=p>.4&&p<.55?9:8;s.x=-5*Math.sin(p*Math.PI);s.angle=-.016*Math.sin(p*Math.PI);s.sy=1-.014*Math.sin(p*Math.PI);if(p>.4&&p<.75)s.parry=(p-.4)/.35;return s;}
 if(t<6){const p=(t-5.2)/.8;s.label='Dodge';s.pose=p>.16&&p<.76?12:0;s.x=-24*Math.sin(p*Math.PI);s.angle=-.025*Math.sin(p*Math.PI);return s;}
 const u=t-6;s.label='special';
 if(u<.35){const p=ease(u/.35);s.pose=10;s.x=-7*p;s.angle=-.02*p;}
 else if(u<.65){const p=ease((u-.35)/.3);s.pose=11;s.x=lerp(-7,20,p);s.angle=lerp(-.02,.02,p);}
 else{const p=ease((u-.65)/.65);s.pose=p<.78?7:0;s.x=20*(1-p);s.angle=.02*(1-p);}
 if(u>=.35&&u<1.4)s.fx=(u-.35)/1.05;
 return s;
}
function petal(g,x,y,a,length,width,color){g.save();g.translate(x,y);g.rotate(a);g.fillStyle=color;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(length*.2,-length*width,length*.8,-length*width,length,0);g.bezierCurveTo(length*.7,length*width,length*.2,length*width,0,0);g.fill();g.restore();}
function effects(g,id,p){
 if(p<=0)return;const a=Math.sin(Math.PI*p);g.save();g.globalAlpha=a*.9;
 if(id==='klimt'){for(let i=0;i<25;i++){const angle=-1.4+i*.105+p*.5,r=75+p*60;g.save();g.translate(255+Math.cos(angle)*r,250+Math.sin(angle)*r);g.rotate(i*.9+p*3);g.fillStyle=['#e8bd56','#ffecae','#55b7bf','#bd8439'][i%4];const z=4+i%3;g.fillRect(-z,-z,z*2,z*2);g.restore();}}
 if(id==='hokusai'){
  g.save();g.translate(285+65*p,289);g.scale(.55+.13*Math.sin(p*Math.PI),.55+.13*Math.sin(p*Math.PI));
  for(let l=0;l<4;l++){g.fillStyle=['#173569','#265886','#3c8fa6','#9fd4d6'][l];g.beginPath();g.moveTo(-95,70);g.bezierCurveTo(-36,47,-52,-100,40,-117+l*12);g.bezierCurveTo(116,-121,104,-32,40,-36);g.bezierCurveTo(87,-57,58,-105,33,-67);g.bezierCurveTo(-3,-30,28,19,90,70);g.closePath();g.fill();g.translate(-3,4);}
  g.strokeStyle='#f3e8ca';g.lineWidth=4;for(let i=0;i<9;i++){let a=-2.8+i*.25,x=40+48*Math.cos(a),y=-59+46*Math.sin(a);g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-8,y-21,x+2,y-17);g.stroke();}g.restore();
 }
 if(id==='vangogh'){for(let i=0;i<12;i++){g.strokeStyle=i%3===0?'#638fdb':i%2?'#f7de89':'#dba240';g.lineWidth=2+i%2;g.beginPath();g.arc(308,249,24+i*5,p*6+i*.45,p*6+i*.45+2.7);g.stroke();}for(let i=0;i<7;i++){const a=i*.9+p*3;g.fillStyle='#fff0b0';g.beginPath();g.arc(308+Math.cos(a)*90,249+Math.sin(a)*82,2+i%2,0,TAU);g.fill();}}
 if(id==='okeeffe'){for(let i=0;i<10;i++)petal(g,316,255,i*Math.PI/5+p*.12,28+Math.sin(p*Math.PI)*68,.32,['#edb7b1','#bc4f67','#f4dfce'][i%3]);g.fillStyle='#4e2640';g.beginPath();g.arc(316,255,8,0,TAU);g.fill();}
 if(id==='matisse'){for(let i=0;i<18;i++){const a=i*2.4;petal(g,240+p*100+Math.cos(a)*p*65,240+Math.sin(a)*p*90,a+p*3,12+i%4*5,.45,['#ed8556','#69bf94','#eed971','#6697e2'][i%4]);}}
 if(id==='rothko'){g.shadowBlur=20;g.shadowColor='#d86c38';for(let i=0;i<3;i++){g.fillStyle=['#7a2938','#d66e38','#cb995b'][i];g.fillRect(280+Math.sin(p*Math.PI)*8,180+i*45,98,43);}g.shadowBlur=0;}
 if(id==='mondrian'){g.fillStyle='#e15243';g.fillRect(210,253,185*Math.sin(p*Math.PI),7);g.fillStyle='#ebd16e';g.fillRect(281,211,7,85);g.fillStyle='#5486c9';g.fillRect(235,233,130*Math.sin(p*Math.PI),9);g.strokeStyle='#ece6d6';g.lineWidth=2;g.strokeRect(229,210,155*Math.sin(p*Math.PI),88);}
 if(id==='kandinsky'){for(let i=0;i<4;i++){const a=p*TAU+i*TAU/4,x=320+Math.cos(a)*42,y=247+Math.sin(a)*55;g.strokeStyle=['#f0cf64','#df6755','#75a3ce','#e1d7b8'][i];g.lineWidth=3;g.beginPath();g.arc(x,y,16+i*2,0,TAU);g.stroke();g.beginPath();g.moveTo(x,y);g.lineTo(320,247);g.lineWidth=1;g.stroke();}}
 g.restore();
}
function drawCard(canvas,id,t,sprites){
 const g=canvas.getContext('2d'),c=ROSTER[id],sp=sprites[id],m=motion(t),r=sp.frames[m.pose];g.resetTransform();
 const bg=g.createRadialGradient(240,220,10,240,220,310);bg.addColorStop(0,'#2c2431');bg.addColorStop(1,'#111017');g.fillStyle=bg;g.fillRect(0,0,480,480);
 g.strokeStyle='#65563f';g.lineWidth=1;g.strokeRect(15.5,15.5,449,449);g.textAlign='center';g.fillStyle='#efdfb4';g.font='29px Georgia';g.fillText(c.name,240,54);g.font='11px Arial';g.fillStyle=c.color;g.fillText(c.title.toUpperCase().split('').join('\u200a'),240,78);
 const scale=sp.scale;g.save();g.beginPath();g.rect(24,88,432,287);g.clip();
 g.fillStyle='#09070d';g.beginPath();g.ellipse(205+m.x*.6,360,82-m.y*.2,8,0,0,TAU);g.fill();
 if(m.fx&&id==='rothko')effects(g,id,m.fx);
 if(m.slash){g.save();g.globalAlpha=m.slash*.34;g.strokeStyle=c.color;g.lineWidth=3;g.beginPath();g.ellipse(269+m.x,260,85,68,-.2,-1.35,1.2);g.stroke();g.restore();}
 g.save();g.translate(200+m.x,359+m.y);g.rotate(m.angle);g.scale(1,m.sy);g.imageSmoothingEnabled=false;g.drawImage(sp.images[m.pose],-r.ax*scale,-r.ay*scale,r.w*scale,r.h*scale);g.restore();
 if(m.fx&&id!=='rothko')effects(g,id,m.fx);
 if(m.parry){g.save();g.globalAlpha=1-m.parry;g.strokeStyle='#e5f2fa';g.lineWidth=2;g.beginPath();g.arc(263,254,12+38*m.parry,-1.6,1.6);g.stroke();g.restore();}g.restore();
 g.strokeStyle='#69573c';g.beginPath();g.moveTo(50,379.5);g.lineTo(430,379.5);g.stroke();g.fillStyle=c.color;g.font='21px Georgia';g.fillText(m.label==='special'?c.special.name:m.label,240,409);g.font='11px Arial';g.fillStyle='#ae9b79';g.fillText('B R U S H   &   B L A D E',240,442);
}
async function encode(folder,file,mp4){
 const input=path.join(folder,'%03d.png');
 await run(['-framerate',String(FPS),'-i',input,'-filter_complex','[0:v]split[a][b];[a]palettegen=stats_mode=diff:max_colors=256[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle','-loop','0','-y',file]);
 if(mp4)await run(['-framerate',String(FPS),'-i',input,'-c:v','libx264','-preset','slow','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','-y',mp4]);
}
(async()=>{
 await fs.mkdir(WORK,{recursive:true});await fs.mkdir(path.join(OUT,'individual-knights'),{recursive:true});
 const sandbox={window:{}};vm.runInNewContext(await fs.readFile(path.join(ROOT,'assets/sprites.js'),'utf8'),sandbox);const sprites=sandbox.window.SPRITES;
 Object.assign(sprites,require('../assets/sprite-layout.js').prepare(sprites));
 for(const [id,sp]of Object.entries(sprites)){
  // Drop only neighboring-cell slivers by changing their crop, never by
  // deleting isolated foreground parts of the actual knight.

  sp.images=[];for(let i=0;i<13;i++)sp.images.push(await cutFrame(path.join(ROOT,sp.file),sp.frames[i]));sp.scale=Math.min(226/sp.frames[0].h,248/Math.max(...sp.frames.slice(0,13).map(r=>r.h)));
 }
 const only=process.argv.find(a=>a.startsWith('--only='));
 const second=process.argv.includes('--second-quartet'),socialOnly=process.argv.includes('--social-only');
 const ids=socialOnly?[]:process.argv.includes('--trial')?['hokusai']:only?only.slice(7).split(','):Object.keys(sprites),card=createCanvas(480,480);
 for(const id of ids){const folder=path.join(WORK,id);await fs.mkdir(folder,{recursive:true});for(let n=0;n<COUNT;n++){drawCard(card,id,n/FPS,sprites);await fs.writeFile(path.join(folder,String(n).padStart(3,'0')+'.png'),card.toBuffer('image/png'));}await encode(folder,path.join(OUT,'individual-knights',id+'-moves.gif'));console.log('Rendered '+id);}
 if(!process.argv.includes('--trial')){
  const folder=path.join(WORK,second?'social-ii':'social');await fs.mkdir(folder,{recursive:true});const square=createCanvas(800,800),g=square.getContext('2d');const cast=second?['rothko','mondrian','matisse','kandinsky']:['klimt','hokusai','vangogh','okeeffe'],phase=[6.52,1.96,3.48,6.60];
  for(let n=0;n<COUNT;n++){for(let i=0;i<4;i++){drawCard(card,cast[i],n/FPS+phase[i],sprites);g.imageSmoothingEnabled=false;g.drawImage(card,i%2*400,Math.floor(i/2)*400,400,400);}await fs.writeFile(path.join(folder,String(n).padStart(3,'0')+'.png'),square.toBuffer('image/png'));}
  const name=second?'Artist-Knights-II':'Artist-Knights';
  await encode(folder,path.join(OUT,name+'.gif'),path.join(OUT,name+'.mp4'));console.log('Rendered '+name+' GIF and MP4');
 }
 const report={};for(const id of ids){const file=path.join(OUT,'individual-knights',id+'-moves.gif'),m=await sharp(file,{animated:true}).metadata();report[id]={width:m.width,height:m.pageHeight,pages:m.pages,duration:m.delay.reduce((a,b)=>a+b,0)/1000,minDelay:Math.min(...m.delay),bytes:(await fs.stat(file)).size};}if(ids.length)await fs.writeFile(path.join(OUT,'media-info.json'),JSON.stringify(report,null,2));console.log(report);
})();
