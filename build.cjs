const fs=require('fs'),path=require('path');const root=__dirname,dist=path.join(root,'dist');fs.mkdirSync(dist,{recursive:true});
const files=['index.html','style.css','engine.js','game.js','favicon.svg','_headers',...fs.readdirSync(path.join(root,'assets')).filter(f=>/\.(webp|js)$/.test(f)).map(f=>'assets/'+f)];
for(const file of files){const target=path.join(dist,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,file),target);}
console.log('Built',files.length,'public files.');
