// Optional phone controls for player two in a local duel, using the Controller+ SDK.
// Loading this file contacts nobody. open() fetches the SDK and a room from controller.plus,
// and only the phone dialog's own button calls it, after saying what that means.
(function(root){
 'use strict';
 const SERVICE='https://controller.plus',SDK_URL=SERVICE+'/sdk/src/relay-host.mjs';
 // Standard gamepad buttons. A stick works too, if a player picks another layout on the phone.
 const BUTTONS={light:0,heavy:1,dodge:2,special:3,start:9,guard:13,left:14,right:15};
 const ATTACKS=['light','heavy','special','dodge'];
 const BUSY='Too many phone sessions are open on this network. Wait a minute, then try again.';
 const PROBLEMS={room_limit:BUSY,rate_limited:BUSY,
  timeout:'controller.plus did not answer in time. Check the connection, then try again.',
  ended:'That phone session has ended. Connect again for a new code.',
  other:'The connection to controller.plus failed. Check the network or a content blocker, then try again or reload the page.'};

 function pressed({axes,buttons}){
  const down=new Set(Object.keys(BUTTONS).filter(k=>buttons[BUTTONS[k]]>=.5));
  if(axes[0]<-.4)down.add('left');
  if(axes[0]>.4)down.add('right');
  if(axes[1]>.6)down.add('guard');
  return down;
 }

 // One phone view per game screen. In a fight the D-pad mirrors the arrow keys: down guards, and a
 // down diagonal aims a dodge out of guard. That leaves the right thumb free for four named keys.
 function viewFor(screen,knight,result=''){
  const seat={playerLabel:('P2 '+knight.name.replace(/’/g,"'")).toUpperCase(),playerColor:knight.color};
  if(screen==='fight')return{...seat,kind:'gamepad',layout:'compact',move:'dpad',start:true,captions:{dpad:'Down = guard'},buttons:[
   {id:'face.south',label:'Light'},{id:'face.east',label:'Heavy'},{id:'face.north',label:'Special'},{id:'face.west',label:'Dodge'}]};
  if(screen==='idle')return{...seat,kind:'waiting',title:'Brush & Blade',text:'Waiting for a local duel',sub:'Player one is in another mode'};
  const go=label=>({id:'go',label,button:BUTTONS.start,color:'#e1b760'});
  const [title,text,sub,...keys]={
   menu:['Player two · choose your knight',knight.name,knight.title,{id:'previous',label:'Previous',icon:'left',button:BUTTONS.left,color:knight.color},
    go('Enter the arena'),{id:'next',label:'Next',icon:'right',button:BUTTONS.right,color:knight.color}],
   paused:['Paused','The gallery can wait',knight.name+' · player two',go('Resume')],
   result:['Match complete',result,'Another duel?',go('Fight again')]
  }[screen];
  return{...seat,kind:'surface',surface:{v:1,id:'brush-and-blade/'+screen,root:{type:'column',children:[
   {type:'lcd',title,text,sub},{type:'keys',shape:'tile',columns:keys.length,size:150,keys}]}}};
 }

 // One room with one seat. The seat stays with the phone that took it, through drops and returns,
 // until that phone leaves, is replaced from the dialog, or stays away for five minutes.
 function createPhone({load=()=>import(SDK_URL),waitMs=20000,now=()=>performance.now(),changed=()=>{},press=()=>{}}={}){
  let state='off',problem='',attempt=0,room=null,players=null,seat=null,last='off';
  let screen='',knight=null,result='',held=new Set(),settled=false;
  const taps=new Map(),spent=new Set(); // spent: held, but no longer counts until it is released
  const current=()=>seat&&players?.get(seat.id)===seat?seat:null;
  function status(){
   if(state!=='open')return state; // off, connecting or error
   if(players?.online===false)return'offline';
   const p=current();return!p?'waiting':p.connected?'paired':'away';
  }
  // The SDK is somebody else's code. If it ever refuses a view, the phone session ends and the game plays on.
  function send(){if(screen&&status()==='paired')try{room.view(seat.id,viewFor(screen,knight,result));}catch{finish('error',PROBLEMS.other);}}
  function update(){
   const s=status(),was=last;last=s;
   if(s!=='paired'){held=new Set();settled=false;taps.clear();spent.clear();}
   changed(s,was);
   if(s==='paired'&&was!=='paired')send();
  }
  function finish(next,text=''){
   const old=room;attempt++;state=next;problem=text;
   players?.close();room=players=seat=null;
   try{old?.close();}catch{}
   update();
  }
  function feed({playerId,input,recovered}){
   if(status()!=='paired'||playerId!==seat.id)return;
   const down=pressed(input),fresh=[...down].filter(k=>!held.has(k)),restored=recovered||!settled;
   held=down;settled=true;for(const k of spent)if(!down.has(k))spent.delete(k);
   for(const k of fresh){
    // A hold that comes back after a stall or a return may move or guard, but it is not a new press.
    if(!restored){taps.set(k,now()+(ATTACKS.includes(k)?150:40));press(k);}else if(ATTACKS.includes(k))spent.add(k);
   }
  }
  function attach(sdk,opened){
   const live=fn=>e=>{if(room===opened)fn(e);}; // an earlier room has no say in this one
   room=opened;state='open';
   room.on('input',live(feed));
   // A deliberate exit frees the seat at once. The relay names the sender; the payload is not trusted.
   room.on('event',live(({playerId,event})=>{if(event==='controller-leave')room.remove(playerId);}));
   // "reconnecting" comes back by itself. These two do not: the room expired, or it was opened elsewhere.
   room.on('connection',live(link=>{if(['disconnected','moved'].includes(link.state))finish('error',PROBLEMS.ended);}));
   sdk.trackPlayers(room,{joined:live(p=>{if(!current()){seat=p;update();}}),changed:live(all=>{players=all;update();})});
  }
  async function open(){
   if(state==='connecting'||state==='open')return;
   finish('connecting');const mine=attempt;let timer;
   const opening=(async()=>{
    const sdk=await load();if(mine!==attempt)return null;
    // Naming the relay keeps this to one service, and nothing is stored in this browser.
    const opened=await sdk.createRoom({game:{id:'brush-and-blade',name:'Brush & Blade'},maxPlayers:1,relay:SERVICE,localControllers:false});
    if(mine===attempt)return[sdk,opened];
    opened.close();return null; // cancelled or timed out in the meantime
   })();
   const late=new Promise((_,no)=>{timer=setTimeout(()=>no({code:'timeout'}),waitMs);});
   try{const ready=await Promise.race([opening,late]);if(ready&&mine===attempt)attach(...ready);}
   catch(e){if(mine===attempt)finish('error',PROBLEMS[e?.code]||PROBLEMS.other);}
   finally{clearTimeout(timer);}
  }
  return{
   open,close:()=>finish('off'),status,problem:()=>problem,name:()=>current()?.name||'',
   invite:()=>room&&{qr:room.qrSVG,code:room.joinCode},
   free(){if(current())room.remove(seat.id);},
   // Called every frame, but a view goes out only when something on it changes.
   show(nextScreen,nextKnight,nextResult=''){
    if(nextScreen===screen&&nextKnight===knight&&nextResult===result)return;
    if(nextScreen!==screen){taps.clear();for(const k of held)spent.add(k);}
    screen=nextScreen;knight=nextKnight;result=nextResult;send();
   },
   actions(){
    const live=screen==='fight'&&status()==='paired',at=now();
    const on=k=>live&&(held.has(k)&&!spent.has(k)||(taps.get(k)||0)>at);
    return{move:(on('right')?1:0)-(on('left')?1:0),light:on('light'),heavy:on('heavy'),special:on('special'),guard:on('guard'),dodge:on('dodge')};
   }
  };
 }

 // The dialog, the button beside the mode menu, the arena tag and the pause note.
 function mount(game){
  const $=id=>document.getElementById(id),dialog=$('phoneDialog'),main=$('phoneMain'),other=$('phoneOther'),qr=$('phoneQr');
  let note='',drawn='';
  const phone=createPhone({press:game.press,changed(status,was){
   if(status!==was){
    const who=phone.name()||'Player two',keys=' Player two’s keys still work.';
    if(was==='paired')game.lost();
    note=(note||was==='paired')&&{paired:who+' is connected. Resume when you are both ready.',away:who+'’s phone dropped out. Its seat is kept for five minutes.'+keys,
     offline:'This page lost controller.plus and is reconnecting.'+keys,waiting:'The phone has left the duel.'+keys,error:'The phone session has ended.'+keys}[status]||'';
    $('announcement').textContent=note||(status==='paired'?who+' controls player two from a phone.':'');
   }
   render();if(dialog.open&&status!==was)(main.hidden?other:main).focus();
  }});
  function render(){
   const status=phone.status(),who=phone.name(),{screen,knight:id,local}=game.scene(),knight=game.roster[id],invite=phone.invite(),none=['off','error'].includes(status);
   const [hint,go]={menu:['The arrows on the phone choose a knight. Either of you can enter the arena.','Enter the arena'],result:['Either of you can call for another duel.','Fight again'],
    idle:['The phone waits until you choose Local duel.','']}[screen]||['The duel is paused. Either of you can resume it.','Back to the duel'];
   const [title,text,first,second]={
    off:['Duel from a phone.','Player two can leave the keyboard to you. Their phone becomes a controller: a D-pad to move and guard, and a named key for each attack and the dodge. Player two’s keys keep working.','Connect with controller.plus','Not now'],
    connecting:['Opening a session…','Asking controller.plus for a private code.','','Cancel'],
    waiting:['Scan to join.','Point player two’s camera at the code and open the link. There is no app to install.','','End phone session'],
    paired:[who+' is player two.',hint,go,'End phone session'],
    away:[who+' dropped out.','The seat is kept for five minutes, and only that phone can return to it. Player two’s keys still work.','Use another phone','End phone session'],
    offline:['Reconnecting…','This page lost its connection to controller.plus. Player two’s keys still work.','','End phone session'],
    error:['No phone this time.',phone.problem(),'Try again','Close']
   }[status];
   $('phoneTitle').textContent=title;$('phoneText').textContent=text;$('phoneTerms').hidden=!none;
   main.textContent=first;main.hidden=!first;other.textContent=second;
   const scan=status==='waiting',button=$('phoneButton'),paired=status==='paired';
   qr.hidden=!scan;$('phoneKnight').hidden=scan;$('phoneCode').hidden=!(scan&&invite.code);
   if(scan)qr.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(invite.qr);else qr.removeAttribute('src');
   $('phoneCode').lastElementChild.textContent=scan&&invite.code||'';
   $('phonePlate').textContent=scan?'Player two':knight.name;$('phoneSeat').textContent=scan?'YOUR INVITATION':'PLAYER TWO'+(who?' · '+who.toUpperCase():'');
   game.portrait($('phoneKnight'),id);
   button.hidden=none&&!local;button.classList.toggle('paired',paired);
   button.textContent='P2 phone'+({connecting:' · opening',waiting:' · scan to join',paired:' · '+who,away:' · away',offline:' · reconnecting',error:' · not connected'}[status]||'');
   for(const el of [dialog,button])el.style.setProperty('--artist',knight.color);
   $('phoneTag').textContent=paired&&screen!=='idle'?'P2 PHONE · '+who.toUpperCase():'';
   $('phoneNote').textContent=note;$('phoneNote').hidden=!note;
  }
  main.onclick=()=>({paired:()=>game.press('start'),away:phone.free}[phone.status()]||phone.open)();
  other.onclick=()=>['off','error'].includes(phone.status())?dialog.close():phone.close();
  $('closePhone').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{if(['connecting','error'].includes(phone.status()))phone.close();});
  window.addEventListener('pagehide',phone.close);
  return{
   actions:phone.actions,
   open(){dialog.showModal();render();(main.hidden?other:main).focus();},
   sync(){
    const {screen,knight,local}=game.scene(),key=[screen,knight,local].join();
    phone.show(screen,game.roster[knight],screen==='result'?$('resultTitle').textContent:'');
    if(key!==drawn){drawn=key;if(screen==='fight')note='';render();}
   }
  };
 }

 const api={SDK_URL,viewFor,createPhone,mount};if(typeof module==='object'&&module.exports)module.exports=api;else root.PhonePlayer=api;
})(typeof globalThis==='object'?globalThis:this);
