const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {ROSTER,createMatch,update}=require('../engine.js'),{SDK_URL,viewFor,createPhone}=require('../assets/phone-player.js');
const LIGHT=0,HEAVY=1,DODGE=2,SPECIAL=3,START=9,DOWN=13,LEFT=14,RIGHT=15,knight=ROSTER.okeeffe;
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const neutral={move:0,light:false,heavy:false,special:false,guard:false,dodge:false};
// Stands in for the documented room and player records of the Controller+ SDK. None of the SDK is copied here.
function fakeSdk(){
 const rooms=[];
 return{rooms,async createRoom(options){
  const on={},room={options,views:[],closed:0,qrSVG:'<svg/>',joinCode:'AB2C3D',on:(type,fn)=>{(on[type]??=[]).push(fn);},emit:(type,e)=>on[type]?.forEach(fn=>fn(e)),view:(id,v)=>room.views.push([id,v]),
   close:()=>{room.closed++;},remove:id=>{room.players.delete(id);room.changed(room.players);},
   hold:(id,buttons,extra={})=>room.emit('input',{playerId:id,input:{axes:extra.axes||[0,0,0,0],buttons:Array.from({length:16},(_,i)=>buttons.includes(i)?1:0)},...extra})};
  rooms.push(room);return room;
 },trackPlayers(room,{joined,changed}){
  const players=room.players=new Map();players.online=true;players.close=()=>{room.changed=()=>{};};room.changed=changed;
  room.join=(id,name)=>{const old=players.get(id),p=Object.assign(old||{id,name},{connected:true});players.set(id,p);room.changed(players);joined(p,{resumed:!!old});room.hold(id,[]);};
  room.drop=id=>{players.get(id).connected=false;room.changed(players);};room.online=value=>{players.online=value;for(const p of players.values())p.connected=value;room.changed(players);};
  changed(players);return players;
 }};
}
async function duel(options={}){
 const sdk=fakeSdk(),seen=[],presses=[],clock={now:0};
 const phone=createPhone({load:async()=>sdk,now:()=>clock.now,changed:(status,was)=>{if(status!==was)seen.push(status);},press:k=>presses.push(k),...options});
 await phone.open();const room=sdk.rooms[0];room?.join('p1','Ann');phone.show('fight',knight);
 return{sdk,phone,room,seen,presses,clock};
}

test('the page loads nothing from outside, and the phone code asks only when opened',async()=>{
 const html=read('index.html'),code=read('assets/phone-player.js');assert.match(SDK_URL,/\/sdk\/src\/relay-host\.mjs$/);
 for(const [,url] of html.matchAll(/<(?:script|link|img)[^>]*\s(?:src|href)="([^"]*)"/g))assert.ok(!/^(?:https?:)?\/\//.test(url),url);
 assert.equal(code.match(/\bimport\s*\(/g).length,1);assert.doesNotMatch(code,/innerHTML/);
 const sdk=fakeSdk();let loads=0;const phone=createPhone({load:async()=>{loads++;return sdk;}});phone.show('menu',knight);phone.actions();
 assert.equal(loads,0);assert.equal(phone.status(),'off');await phone.open();assert.equal(loads,1);assert.equal(phone.status(),'waiting');
 assert.deepEqual(sdk.rooms[0].options,{game:{id:'brush-and-blade',name:'Brush & Blade'},maxPlayers:1,relay:'https://controller.plus',localControllers:false});assert.deepEqual(phone.invite(),{qr:'<svg/>',code:'AB2C3D'});
});
test('every screen shows only the keys it needs, within the phone’s label limits',()=>{
 for(const k of Object.values(ROSTER)){
  const fight=viewFor('fight',k);assert.match(fight.playerLabel,/^P2 [ -~]{1,13}$/);assert.equal(fight.playerColor,k.color);assert.deepEqual([fight.kind,fight.move,fight.start],['gamepad','dpad',true]);
  assert.deepEqual(fight.buttons.map(b=>b.label),['Light','Heavy','Special','Dodge']);
  const keys=screen=>viewFor(screen,k,k.name+' wins').surface.root.children[1].keys.map(x=>[x.label,x.button]);
  assert.deepEqual(keys('menu'),[['Previous',LEFT],['Enter the arena',START],['Next',RIGHT]]);assert.deepEqual(keys('paused'),[['Resume',START]]);assert.deepEqual(keys('result'),[['Fight again',START]]);
  assert.equal(viewFor('menu',k).surface.root.children[0].text,k.name);assert.equal(viewFor('idle',k).kind,'waiting');
 }
});
test('phone buttons fight by the same rules: guard, dodge out of guard, then attack',async()=>{
 const {phone,room}=await duel(),m=createMatch('klimt','okeeffe',{mode:'local'}),p2=m.fighters[1];m.phase='fight';const step=()=>update(m,.016,[{},phone.actions()]);
 room.hold('p1',[DOWN]);step();assert.equal(p2.state,'guard');
 room.hold('p1',[DOWN,RIGHT]);assert.deepEqual(phone.actions(),{...neutral,guard:true,move:1});step();assert.equal(p2.state,'guard');
 room.hold('p1',[DOWN,RIGHT,DODGE]);step();assert.equal(p2.state,'dodge');assert.equal(p2.dodgeDir,1);
 room.hold('p1',[DOWN]);for(let i=0;i<30;i++)step();assert.equal(p2.state,'guard');room.hold('p1',[DOWN,HEAVY]);step();assert.equal(p2.state,'heavy');
});
test('holds combine, opposite directions cancel and a stick works too',async()=>{
 const {phone,room,clock}=await duel();
 room.hold('p1',[LEFT,DOWN,LIGHT,SPECIAL]);assert.deepEqual(phone.actions(),{...neutral,move:-1,guard:true,light:true,special:true});
 room.hold('p1',[LEFT,RIGHT]);clock.now=200;assert.deepEqual(phone.actions(),neutral);
 room.hold('p1',[],{axes:[.8,.9,0,0]});assert.deepEqual(phone.actions(),{...neutral,move:1,guard:true});room.hold('p1',[]);clock.now=400;assert.deepEqual(phone.actions(),neutral);
});
test('a tap shorter than a frame still lands, like the buffered keys',async()=>{
 const {phone,room,clock}=await duel();clock.now=1000;room.hold('p1',[LIGHT]);room.hold('p1',[]);clock.now=1149;assert.equal(phone.actions().light,true);clock.now=1151;assert.deepEqual(phone.actions(),neutral);
});
test('a button held on another screen waits for a new press',async()=>{
 const {phone,room,clock,presses}=await duel();phone.show('menu',knight);room.hold('p1',[START,LEFT,LIGHT]);assert.deepEqual(presses,['light','start','left']);assert.deepEqual(phone.actions(),neutral);
 phone.show('fight',knight);assert.deepEqual(phone.actions(),neutral);room.hold('p1',[]);room.hold('p1',[LEFT,LIGHT]);assert.deepEqual(phone.actions(),{...neutral,move:-1,light:true});
 phone.show('paused',knight);clock.now=10;assert.deepEqual(phone.actions(),neutral);
});
test('a dropped phone lets go at once and only it can come back to the seat',async()=>{
 const {phone,room,seen,presses}=await duel();room.hold('p1',[DOWN,LEFT,HEAVY]);assert.equal(phone.actions().heavy,true);
 room.players.get('p1').connected=false;assert.deepEqual(phone.actions(),neutral);room.drop('p1');assert.equal(phone.status(),'away');assert.deepEqual(phone.actions(),neutral);
 room.join('p2','Mallory');room.hold('p2',[HEAVY,START]);assert.equal(phone.status(),'away');assert.deepEqual(phone.actions(),neutral);
 const views=room.views.length;presses.length=0;room.join('p1','Ann');assert.equal(phone.status(),'paired');assert.equal(phone.name(),'Ann');assert.deepEqual(room.views.slice(views).map(v=>v[0]),['p1']);
 assert.deepEqual(phone.actions(),neutral);room.hold('p2',[HEAVY,START]);assert.deepEqual(phone.actions(),neutral);assert.deepEqual(presses,[]);assert.deepEqual(seen,['connecting','waiting','paired','away','paired']);
});
test('a hold that returns after a stall guards again but does not strike or press keys',async()=>{
 const {phone,room,presses}=await duel();room.hold('p1',[DOWN,LIGHT,START]);room.hold('p1',[]);presses.length=0;
 room.hold('p1',[DOWN,LIGHT,START],{recovered:true});phone.show('fight',ROSTER.klimt);assert.equal(phone.actions().guard,true);assert.deepEqual(presses,[]);
 const other=await duel();other.room.drop('p1');other.room.hold=()=>{};other.room.join('p1','Ann');other.room.emit('input',{playerId:'p1',input:{axes:[0,0,0,0],buttons:Array(16).fill(1)}});
 assert.deepEqual(other.phone.actions(),{...neutral,guard:true});assert.deepEqual(other.presses,[]);
});
test('leaving frees the sender’s seat, whatever the message claims',async()=>{
 const {phone,room}=await duel();room.emit('event',{playerId:'p9',event:'controller-leave',payload:{playerId:'p1'}});assert.equal(phone.status(),'paired');
 room.emit('event',{playerId:'p1',event:'other'});assert.equal(phone.status(),'paired');room.emit('event',{playerId:'p1',event:'controller-leave',payload:{playerId:'p9'}});assert.equal(phone.status(),'waiting');
 room.join('p2','Bea');assert.equal(phone.name(),'Bea');room.drop('p2');phone.free();assert.equal(phone.status(),'waiting');
});
test('closing or losing the session leaves nothing held and no room open',async()=>{
 const one=await duel();one.room.hold('p1',[LIGHT,DOWN]);one.phone.close();assert.deepEqual(one.phone.actions(),neutral);assert.equal(one.room.closed,1);assert.equal(one.phone.status(),'off');one.room.hold('p1',[LIGHT]);assert.deepEqual(one.phone.actions(),neutral);
 const two=await duel();two.room.hold('p1',[LIGHT,DOWN]);two.room.online(false);assert.equal(two.phone.status(),'offline');assert.deepEqual(two.phone.actions(),neutral);two.room.emit('connection',{state:'reconnecting'});two.room.online(true);assert.equal(two.phone.status(),'paired');
 two.room.emit('connection',{state:'disconnected'});assert.equal(two.phone.status(),'error');assert.match(two.phone.problem(),/ended/);assert.equal(two.room.closed,1);assert.equal(two.phone.invite(),null);await two.phone.open();assert.equal(two.phone.status(),'waiting');assert.equal(two.sdk.rooms.length,2);
});
test('a slow or cancelled start gives up cleanly and closes a room that arrives late',async()=>{
 for(const cancel of [false,true]){
  const sdk=fakeSdk(),create=sdk.createRoom;let arrive;sdk.createRoom=async o=>{await new Promise(r=>arrive=r);return create(o);};
  const phone=createPhone({load:async()=>sdk,waitMs:20}),opening=phone.open();assert.equal(phone.status(),'connecting');await new Promise(setImmediate);if(cancel)phone.close();else{await opening;assert.match(phone.problem(),/in time/);}
  assert.equal(phone.status(),cancel?'off':'error');arrive();await opening;await new Promise(setImmediate);assert.equal(sdk.rooms[0].closed,1);assert.equal(phone.status(),cancel?'off':'error');
 }
});
test('a refused or unreachable service explains itself and can be tried again',async()=>{
 const sdk=fakeSdk();let fail=()=>{throw new TypeError('Failed to fetch');};const phone=createPhone({load:async()=>{fail?.();return sdk;}});
 await phone.open();assert.equal(phone.status(),'error');assert.match(phone.problem(),/connection to controller\.plus failed/);fail=()=>{throw Object.assign(new Error(),{code:'room_limit'});};await phone.open();assert.match(phone.problem(),/Too many/);
 fail=null;await phone.open();assert.equal(phone.status(),'waiting');assert.equal(phone.problem(),'');await phone.open();assert.equal(sdk.rooms.length,1);
});
test('a view the service refuses ends the phone session, never the game loop',async()=>{
 const {phone,room,sdk,seen}=await duel();room.hold('p1',[DOWN]);room.view=()=>{throw new TypeError('Invalid view');};phone.show('paused',knight);assert.equal(phone.status(),'error');assert.equal(room.closed,1);assert.deepEqual(phone.actions(),neutral);
 await phone.open();room.hold('p1',[DOWN]);room.emit('connection',{state:'disconnected'});assert.equal(phone.status(),'waiting');
 const next=sdk.rooms[1];next.view=room.view;next.join('p1','Ann');assert.equal(phone.status(),'error');assert.deepEqual(seen.slice(-2),['paired','error']);
});
test('the phone gets a new view only when something on it changes',async()=>{
 const {phone,room}=await duel();for(let i=0;i<99;i++)phone.show('fight',knight);assert.equal(room.views.length,1);phone.show('fight',ROSTER.klimt);phone.show('result',knight,'A draw');phone.show('result',knight,'A draw');assert.equal(room.views.length,3);
 room.drop('p1');phone.show('menu',knight);assert.equal(room.views.length,3);room.join('p1','Ann');assert.equal(room.views.at(-1)[1].surface.id,'brush-and-blade/menu');
});
