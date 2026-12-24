const B= require('../solver/brain.js');

const LUPA= 0, CERV= 1, CIG= 2, ALG= 3, SERRA= 4, TEL= 5, INV= 6, ADR= 7, MED= 8;

let random= Math.random;
const int= (a, b) => a + Math.floor(random() * (b - a + 1));
const total= x => x.reduce((a, b) => a + b, 0);

function seed(n){
  let a= n >>> 0;
  random= () => {
    a= (a + 0x6D2B79F5) >>> 0;
    let t= Math.imul(a ^ (a >>> 15), 1 | a);
    t= (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function newMatch(items){
  const hp= int(2, 4);
  return {hp: [hp, hp], max: hp, it: items.it, dl: items.dl, load: 0};
}

function draw(g, held, first){
  const pool= [];
  for(let i= 0; i < 9; i++){
    if(held[i] >= B.CAPS[i]) continue;
    if(i === SERRA && first && g.max === 2) continue;
    pool.push(i);
  }
  return pool[int(0, pool.length - 1)];
}

function newLoad(g){
  const size= int(2, 8);
  const live= Math.max(1, Math.floor(size / 2));
  g.seq= Array.from({length: size}, (_, i) => i < live);
  for(let i= size - 1; i > 0; i--){
    const j= int(0, i);
    [g.seq[i], g.seq[j]]= [g.seq[j], g.seq[i]];
  }
  g.mem= g.seq.map(() => false);
  g.slots= new Array(size).fill(0);
  g.uL= live;
  g.uB= size - live;
  g.flip= false;
  g.saw= false;
  g.dc= 0;
  g.pc= 0;
  const n= int(2, 5);
  for(let k= 0; k < n && total(g.it) < 8; k++) g.it[draw(g, g.it, g.load === 0)]++;
  for(let k= 0; k < n && g.dl.length < 8; k++){
    const held= [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for(const c of g.dl) held[+c]++;
    g.dl+= draw(g, held, g.load === 0);
  }
  g.load++;
}

function learn(g, live){
  if(!g.slots[0]){
    if(g.flip ? !live : live) g.uL--; else g.uB--;
    g.flip= false;
    g.slots[0]= live ? B.LIVE : B.BLANK;
  }
}

function eject(g){
  const live= g.seq.shift();
  learn(g, live);
  g.slots.shift();
  g.mem.shift();
  return live;
}

function invert(g){
  g.seq[0]= !g.seq[0];
  if(g.slots[0]) g.slots[0]= 3 - g.slots[0];
  else g.flip= !g.flip;
}

const over= g => g.hp[0] <= 0 || g.hp[1] <= 0 || g.seq.length === 0;

function coin(g){
  const live= g.seq.filter(Boolean).length;
  const blank= g.seq.length - live;
  if(live === blank) return int(0, 1);
  return live > blank ? 1 : 0;
}

function figure(g){
  if(g.mem[0]) return true;
  let live= g.seq.filter(Boolean).length;
  let blank= g.seq.length - live;
  if(!live || !blank) return true;
  g.mem.forEach((m, i) => { if(m){ if(g.seq[i]) live--; else blank--; } });
  return !live || !blank;
}

function dealerTurn(g){
  let knows= false, known= '', target= '', sawed= false, medicine= false;
  for(;;){
    if(!knows && figure(g)){
      knows= true;
      known= g.seq[0] ? 'live' : 'blank';
      target= g.seq[0] ? 'player' : 'self';
    }
    const size= g.seq.length;
    if(size === 1){
      knows= true;
      known= g.seq[0] ? 'live' : 'blank';
      target= g.seq[0] ? 'player' : 'self';
    }
    const adrenaline= g.dl.includes(String(ADR));
    let list= g.dl;
    if(adrenaline) for(let i= 0; i < 9; i++) list+= String(i).repeat(g.it[i]);
    const hasCigs= g.dl.includes(String(CIG));
    let use= -1;
    for(const c of list){
      const i= +c;
      if(i === LUPA && !knows && size !== 1){
        knows= true;
        known= g.seq[0] ? 'live' : 'blank';
        target= g.seq[0] ? 'player' : 'self';
        use= i;
      } else if(i === CIG && g.hp[1] < g.max){
        g.hp[1]++;
        use= i;
      } else if(i === MED && g.hp[1] < g.max && !hasCigs && !medicine && g.hp[1] !== 1){
        medicine= true;
        g.hp[1]= random() < 0.5 ? Math.min(g.max, g.hp[1] + B.HEAL_MED) : g.hp[1] - 1;
        use= i;
      } else if(i === CERV && known !== 'live' && size !== 1){
        eject(g);
        knows= false;
        known= '';
        use= i;
      } else if(i === ALG && g.pc === 0 && size !== 1){
        g.pc= 2;
        use= i;
      } else if(i === SERRA && !g.saw && known === 'live'){
        g.saw= true;
        sawed= true;
        use= i;
      } else if(i === TEL && size > 2){
        let at= int(1, size - 1);
        if(at === 8) at--;
        g.mem[at]= true;
        use= i;
      } else if(i === INV && knows && known === 'blank'){
        invert(g);
        known= 'live';
        target= 'player';
        use= i;
      }
      if(use >= 0) break;
    }
    if(use < 0 && !sawed && !g.saw && known !== 'blank' && list.includes(String(SERRA))){
      if(coin(g) === 0) target= 'self';
      else {
        g.saw= true;
        sawed= true;
        target= 'player';
        use= SERRA;
      }
    }
    if(use < 0) break;
    const at= g.dl.indexOf(String(use));
    if(at >= 0) g.dl= g.dl.slice(0, at) + g.dl.slice(at + 1);
    else {
      g.it[use]--;
      const a= g.dl.indexOf(String(ADR));
      g.dl= g.dl.slice(0, a) + g.dl.slice(a + 1);
    }
    if(g.hp[1] <= 0 || g.seq.length === 0) return false;
  }
  if(!target) target= coin(g) === 0 ? 'self' : 'player';
  const dmg= g.saw ? 2 : 1;
  const live= eject(g);
  if(live) g.hp[target === 'self' ? 1 : 0]-= dmg;
  return !live && target === 'self' && g.seq.length > 0;
}

function toPlayer(g){
  for(;;){
    g.saw= false;
    if(over(g)) return;
    if(g.pc !== 2){
      g.pc= 0;
      return;
    }
    g.pc= 1;
    while(dealerTurn(g));
  }
}

function passTurn(g){
  g.saw= false;
  if(over(g)) return;
  if(g.dc === 2){
    g.dc= 1;
    return;
  }
  g.dc= 0;
  while(dealerTurn(g));
  toPlayer(g);
}

function view(g){
  return {hp: g.hp.slice(), max: g.max, it: g.it.slice(), dl: g.dl, slots: g.slots.slice(), uL: g.uL, uB: g.uB, flip: g.flip, saw: g.saw, dc: g.dc, pc: 0};
}

function apply(g, a){
  if(a.t === 'opp' || a.t === 'self'){
    const dmg= g.saw ? 2 : 1;
    const live= eject(g);
    if(a.t === 'opp'){
      if(live) g.hp[1]-= dmg;
      passTurn(g);
    } else if(live){
      g.hp[0]-= dmg;
      passTurn(g);
    } else g.saw= false;
    return;
  }
  const i= a.i;
  if(a.t === 'adr'){
    g.it[ADR]--;
    const at= g.dl.indexOf(String(i));
    g.dl= g.dl.slice(0, at) + g.dl.slice(at + 1);
  } else g.it[i]--;
  if(i === LUPA) learn(g, g.seq[0]);
  else if(i === CERV) eject(g);
  else if(i === CIG) g.hp[0]= Math.min(g.max, g.hp[0] + 1);
  else if(i === ALG) g.dc= 2;
  else if(i === SERRA) g.saw= true;
  else if(i === TEL){
    let at= int(1, g.seq.length - 1);
    if(at >= 7) at--;
    if(!g.slots[at]){
      g.slots[at]= g.seq[at] ? B.LIVE : B.BLANK;
      if(g.seq[at]) g.uL--; else g.uB--;
    }
  } else if(i === INV) invert(g);
  else if(i === MED) g.hp[0]= random() < 0.5 ? Math.min(g.max, g.hp[0] + B.HEAL_MED) : g.hp[0] - 1;
}

function playMatch(items, policy, onLoad){
  const g= newMatch(items);
  while(g.hp[0] > 0 && g.hp[1] > 0){
    newLoad(g);
    let first= true;
    while(!over(g)){
      const s= view(g);
      const move= policy(s, g);
      if(first && onLoad) onLoad(g, move);
      first= false;
      apply(g, move.a);
    }
  }
  return {win: g.hp[1] <= 0 && g.hp[0] > 0, items: {it: g.it, dl: g.dl}};
}

const empty= () => ({it: [0, 0, 0, 0, 0, 0, 0, 0, 0], dl: ''});

module.exports= {seed, playMatch, empty, view};
