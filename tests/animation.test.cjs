const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {prepare}=require('../assets/sprite-layout.js'),{sample}=require('../assets/fighter-motion.js');
const {ROSTER,createMatch,update}=require('../engine.js');
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../assets/sprites.js'),'utf8'),sandbox);
const raw=JSON.parse(JSON.stringify(sandbox.window.SPRITES));
test('corrected frames stay inside their source sheets and retain horizontal anchors',()=>{
 const before=JSON.stringify(raw),fixed=prepare(raw);
 assert.equal(JSON.stringify(raw),before);
 for(const [id,sp]of Object.entries(fixed))for(const [i,r]of sp.frames.entries()){
  assert.ok(Number.isInteger(r.w)&&Number.isInteger(r.h)&&r.w>0&&r.h>0,id+' '+i);
  assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=sp.width&&r.y+r.h<=sp.height,id+' '+i);
  assert.ok(Math.abs(r.x+r.ax-raw[id].frames[i].x-raw[id].frames[i].ax)<1e-9);
 }
 assert.deepEqual(prepare(fixed),fixed,'corrections must be safe to reapply');
 assert.equal(fixed.rothko.frames[5].y,289,'overhead hammer extends into the previous row');
 assert.equal(fixed.mondrian.frames[1].ay,raw.mondrian.frames[1].ay,'raised walking foot is intentional');
});
test('all attack motions are continuous at combat phase boundaries and settle at rest',()=>{
 for(const [id,c]of Object.entries(ROSTER))for(const state of ['light','heavy','special']){
  const move=c[state],f={id,state,move,face:1,walk:1};
  for(const t of [move.start,move.start+move.active,move.start+move.active+move.recovery]){
   const a=sample({...f,t:t-1e-7}),b=sample({...f,t:t+1e-7});
   for(const k of Object.keys(a))assert.ok(Math.abs(a[k]-b[k])<1e-4,id+' '+state+' '+k);
  }
  const end=sample({...f,t:move.start+move.active+move.recovery+1});
  for(const [k,v]of Object.entries(end))assert.ok(Math.abs(v-(k==='sy'?1:0))<1e-10);
 }
});
test('visual sampling cannot change combat results and holds motion during hit-stop',()=>{
 const a=createMatch('hokusai','rothko',{instant:true,mode:'watch',seed:31});
 const b=createMatch('hokusai','rothko',{instant:true,mode:'watch',seed:31});
 for(let i=0;i<12000;i++){
  update(a,1/120);update(b,1/120);
  for(const f of a.fighters){
   const first=sample(f);assert.deepEqual(sample(f),first);
   for(const v of Object.values(first))assert.ok(Number.isFinite(v));
   assert.ok(Math.abs(first.x)<=12&&Math.abs(first.y)<=24);
   assert.deepEqual(sample(f,true),{x:0,y:0,angle:0,sy:1});
  }
 }
 // RNG closures differ by identity; compare every serializable combat field.
 assert.equal(JSON.stringify(a),JSON.stringify(b));
 const f={id:'hokusai',state:'heavy',t:.4,move:ROSTER.hokusai.heavy,walk:1};
 assert.deepEqual(sample(f),sample({...f,walk:2}),'ambient clock must not move a frozen attack');
});
