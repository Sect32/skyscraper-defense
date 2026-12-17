// Balance check: a bot plays the game headless. usage: node tools/sim.js [skill 0..1] [grab]
const g = require('../js/logic.js'); const {G}=g;
const skill = parseFloat(process.argv[2]||'1'), grab = process.argv[3]==='grab';
function bot(){
  let acted=true;
  while(acted){acted=false;
    const slots=[...G.slots].sort((a,b)=>b.floor-a.floor);
    for(const s of slots){ if(s.tower||!g.slotOpen(s)) continue;
      const opts = s.kind==='floor'?['rocket','tesla','guard']:['railgun','laser','sprinkler'];
      for(const t of opts){ if(g.canPlace(t,s)){g.placeTower(t,s);acted=true;break;} }
    }
    for(const s of slots){ if(s.tower && s.floor===G.floor && Math.random()<skill && g.upgradeTower(s)) acted=true; }
  }
}
g.newGame(); g.startFrom(G.snapshot); let minL=99,n=0,drops=0;
while(n++<800000){
  G.events.forEach(e=>{ if(e.type==='drop'){drops++; if(grab) g.collectDrop(e.d.id);} }); G.events=[];
  if(G.state==='build'){bot(); g.startWave();}
  else if(G.state==='wave'){g.tick(1/30); minL=Math.min(minL,G.lives);}
  else if(G.state==='climb'){ if(G.floor%3===0||G.floor>12) console.log(`floor ${G.floor} lvl ${G.level} lives ${G.lives} (min ${minL}) cred ${G.credits} drops ${drops}`); minL=99; g.climb();}
  else break;
}
console.log('END', G.state, 'floor',G.floor,'wave',G.wave,'lvl',G.level);
