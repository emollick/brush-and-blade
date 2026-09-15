const {ROSTER,createMatch,update}=require('../engine.js');
const fs=require('fs'),path=require('path');const ids=Object.keys(ROSTER),seeds=Number(process.argv[2]||8);
const stats=Object.fromEntries(ids.map(id=>[id,{wins:0,matches:0,damage:0}]));const pairs=[];let unfinished=0,elapsed=0,count=0;
for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){
 let awins=0;
 for(let s=1;s<=seeds;s++)for(let swap=0;swap<2;swap++){
  const left=swap?ids[b]:ids[a],right=swap?ids[a]:ids[b];const m=createMatch(left,right,{mode:'watch',seed:s*719+count*13,instant:true});
  for(let tick=0;tick<60*260&&m.phase!=='matchover';tick++)update(m,1/60);
  if(m.phase!=='matchover'){unfinished++;continue;}const winner=m.fighters[m.winner].id;stats[winner].wins++;if(winner===ids[a])awins++;
  stats[left].matches++;stats[right].matches++;elapsed+=m.elapsed;count++;
 }
 pairs.push({a:ids[a],b:ids[b],aWinRate:awins/(seeds*2)});
}
const report={seedsPerSide:seeds,matches:count,unfinished,averageSeconds:Math.round(elapsed/count),roster:Object.fromEntries(Object.entries(stats).map(([id,v])=>[id,{...v,winRate:Math.round(v.wins/v.matches*100)}])),pairs};
fs.writeFileSync(path.join(__dirname,'balance-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,pairs:report.pairs.filter(p=>p.aWinRate<.2||p.aWinRate>.8)},null,2));
