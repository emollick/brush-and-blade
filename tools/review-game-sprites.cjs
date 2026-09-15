const fs=require('fs'),vm=require('vm'),path=require('path');
const {createCanvas,loadImage}=require('./media-runtime/node_modules/@napi-rs/canvas');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'game.js'),'utf8');
const env={window:{},createCanvas};
vm.runInNewContext(fs.readFileSync(path.join(root,'assets/sprites.js'),'utf8'),env);
vm.runInNewContext(source.slice(source.indexOf('function frameCanvas('),source.indexOf('async function load()')),env);
const sprites=require('../assets/sprite-layout.js').prepare(env.window.SPRITES);
(async()=>{
 fs.mkdirSync(path.join(root,'media-work/game-review'),{recursive:true});
 for(const [id,sp]of Object.entries(sprites)){
  const sheet=await loadImage(path.join(root,sp.file)),c=createCanvas(1200,1000),g=c.getContext('2d');
  g.fillStyle='#211c29';g.fillRect(0,0,c.width,c.height);g.imageSmoothingEnabled=false;
  for(const [i,r]of sp.frames.entries()){
   const x=i%4*300,y=Math.floor(i/4)*250,s=Math.min(.72,270/r.w,215/r.h);
   g.fillStyle='#efdfb4';g.font='13px Arial';g.fillText(id+' '+i,x+10,y+20);
   g.strokeStyle='#665b4a';g.beginPath();g.moveTo(x+10,y+233);g.lineTo(x+290,y+233);g.stroke();
   g.drawImage(env.frameCanvas(sheet,r),x+140-r.ax*s,y+232-r.ay*s,r.w*s,r.h*s);
  }
  fs.writeFileSync(path.join(root,'media-work/game-review',id+'.png'),c.toBuffer('image/png'));
 }
 console.log('Rendered all 128 game crops with the actual game background key.');
})();
