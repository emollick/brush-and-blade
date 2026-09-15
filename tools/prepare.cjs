const fs=require('fs'),path=require('path');
const sharp=require('./media-runtime/node_modules/sharp');
const dir=path.resolve(__dirname,'..'),roster=require('../engine.js').ROSTER;
(async()=>{
 const all={};
 for(const id of Object.keys(roster)){
  const source=path.join(dir,'assets',id+'.png');
  const {data,info}=await sharp(source).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const cw=info.width/4,ch=info.height/4,frames=[];
  for(let i=0;i<16;i++){
   const col=i%4,row=Math.floor(i/4);
   let x=Math.round(col*cw),y=Math.round(row*ch),right=Math.round((col+1)*cw),bottom=Math.round((row+1)*ch);
   if(i===4){right=Math.round(cw*1.18);y+=Math.round(ch*.16);}
   if(i===5){x+=Math.round(cw*.02);}
   let minX=right,minY=bottom,maxX=x,maxY=y;
   for(let py=y;py<bottom;py++)for(let px=x;px<right;px++){
    const k=(py*info.width+px)*3;
    if((data[k]>70||data[k+1]>75||data[k+2]>90)&&Math.max(data[k],data[k+1],data[k+2])>Math.min(data[k],data[k+1],data[k+2])+9){minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);}
   }
   const anchorX=(col+.47)*cw;
   x=Math.max(x,minX-4);y=Math.max(y,minY-4);right=Math.min(right,maxX+5);bottom=Math.min(bottom,maxY+5);
   frames.push({x,y,w:right-x,h:bottom-y,ax:anchorX-x,ay:maxY-y});
  }
  await sharp(source).webp({lossless:true,effort:6}).toFile(path.join(dir,'assets',id+'.webp'));
  all[id]={file:'assets/'+id+'.webp',width:info.width,height:info.height,frames};
 }
 fs.writeFileSync(path.join(dir,'assets','sprites.js'),'window.SPRITES='+JSON.stringify(all)+';\n');
 console.log('Prepared source rectangles for',Object.keys(all).length,'knights, 128 poses.');
})();
