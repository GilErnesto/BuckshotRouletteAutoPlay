const NAMES= ['lupa','cerveja','cigarros','algemas','serra','telemóvel','inversor','adrenalina','remédio'];
const LUPA= 0, CERV= 1, CIG= 2, ALG= 3, SERRA= 4, TEL= 5, INV= 6, ADR= 7, MED= 8;
const CAPS= [3, 2, 1, 1, 3, 1, 8, 2, 1];
const HEAL_MED= 2;
const LIVE= 1, BLANK= 2;

let value= heuristic;
let memo= new Map();
let nodes= 0;
let limit= Infinity;
const OVER= {over: true};

function setValue(f){ value= f; memo.clear(); }

function heuristic(s){
  const items= x => Math.min(8, x.reduce((a, b) => a + b, 0));
  const mine= items(s.it);
  const theirs= s.dl.length;
  const z= 0.9 + 1.1 * (s.hp[0] - s.hp[1]) + 0.12 * (mine - theirs);
  return 1 / (1 + Math.exp(-z));
}

function clone(s){
  return {hp: [s.hp[0], s.hp[1]], max: s.max, it: s.it.slice(), dl: s.dl, slots: s.slots.slice(), uL: s.uL, uB: s.uB, flip: s.flip, saw: s.saw, dc: s.dc, pc: s.pc};
}

function keyOf(s){
  return s.hp[0] + '' + s.hp[1] + s.max + s.it.join('') + '.' + s.dl + '.' + s.slots.join('') + s.uL + s.uB + (s.flip ? 1 : 0) + (s.saw ? 1 : 0) + s.dc + s.pc;
}

function pChamber(s){
  if(s.slots[0]) return s.slots[0] === LIVE ? 1 : 0;
  return (s.flip ? s.uB : s.uL) / (s.uL + s.uB);
}

function reveal(s, live){
  if(!s.slots[0]){
    if(s.flip ? !live : live) s.uL--; else s.uB--;
    s.flip= false;
    s.slots[0]= live ? LIVE : BLANK;
  }
  return s;
}

function chambers(s){
  const p= pChamber(s);
  const out= [];
  if(p > 0) out.push([p, true]);
  if(p < 1) out.push([1 - p, false]);
  return out;
}

function counts(s){
  let live= s.uL, blank= s.uB;
  for(const x of s.slots){
    if(x === LIVE) live++; else if(x === BLANK) blank++;
  }
  return [live, blank];
}

function boundary(s){
  if(s.hp[0] <= 0) return 0;
  if(s.hp[1] <= 0) return 1;
  return value(s);
}

function toPlayer(s){
  s.saw= false;
  if(s.slots.length === 0) return boundary(s);
  if(s.pc === 2){
    s.pc= 1;
    return dealer(s);
  }
  s.pc= 0;
  return V(s);
}

function passTurn(s){
  s.saw= false;
  if(s.slots.length === 0) return boundary(s);
  if(s.dc === 2){
    s.dc= 1;
    return V(s);
  }
  s.dc= 0;
  return dealer(s);
}

function dealer(s){
  const key= 'D' + keyOf(s);
  const hit= memo.get(key);
  if(hit !== undefined) return hit;
  let v= 0;
  for(const [p, live] of chambers(s)) v+= p * choose(reveal(clone(s), live), {k: 0, target: '', sawed: false, medicine: false});
  memo.set(key, v);
  return v;
}

function has(list, i){ return list.indexOf(String(i)) >= 0; }

function take(s, i){
  const at= s.dl.indexOf(String(i));
  if(at >= 0){
    s.dl= s.dl.slice(0, at) + s.dl.slice(at + 1);
    return;
  }
  s.it[i]--;
  const a= s.dl.indexOf(String(ADR));
  s.dl= s.dl.slice(0, a) + s.dl.slice(a + 1);
}

function scan(s){
  if(!has(s.dl, ADR)) return s.dl;
  let list= s.dl;
  for(let i= 0; i < 9; i++) if(i !== ADR && s.it[i] > 0) list+= i;
  return list;
}

function choose(s, d){
  if(++nodes > limit) throw OVER;
  let {k, target}= d;
  const live= s.slots[0] === LIVE;
  const size= s.slots.length;
  const [cl, cb]= counts(s);
  if(!k && (cl === 0 || cb === 0 || size === 1)){
    k= live ? LIVE : BLANK;
    target= live ? 'player' : 'self';
  }
  const list= scan(s);
  for(let n= 0; n < list.length; n++){
    const i= +list[n];
    const next= extra => Object.assign({}, d, {k, target}, extra);
    if(i === LUPA && !k && size !== 1){
      const t= clone(s);
      take(t, i);
      return choose(t, next({k: live ? LIVE : BLANK, target: live ? 'player' : 'self'}));
    }
    if(i === CIG && s.hp[1] < s.max){
      const t= clone(s);
      take(t, i);
      t.hp[1]++;
      return choose(t, next());
    }
    if(i === MED && s.hp[1] < s.max && !has(s.dl, CIG) && !d.medicine && s.hp[1] !== 1){
      const good= clone(s);
      take(good, i);
      const bad= clone(good);
      good.hp[1]= Math.min(s.max, s.hp[1] + HEAL_MED);
      bad.hp[1]--;
      return 0.5 * choose(good, next({medicine: true})) + 0.5 * (bad.hp[1] <= 0 ? 1 : choose(bad, next({medicine: true})));
    }
    if(i === CERV && k !== LIVE && size !== 1){
      const t= clone(s);
      take(t, i);
      t.slots.shift();
      let v= 0;
      for(const [p, l] of chambers(t)) v+= p * choose(reveal(clone(t), l), next({k: 0}));
      return v;
    }
    if(i === ALG && s.pc === 0 && size !== 1){
      const t= clone(s);
      take(t, i);
      t.pc= 2;
      return choose(t, next());
    }
    if(i === SERRA && !s.saw && k === LIVE){
      const t= clone(s);
      take(t, i);
      t.saw= true;
      return choose(t, next({sawed: true}));
    }
    if(i === TEL && size > 2){
      const t= clone(s);
      take(t, i);
      return choose(t, next());
    }
    if(i === INV && k === BLANK){
      const t= clone(s);
      take(t, i);
      t.slots[0]= LIVE;
      return choose(t, next({k: LIVE, target: 'player'}));
    }
  }
  if(!d.sawed && !s.saw && k !== BLANK && has(list, SERRA)){
    const self= () => shoot(s, 'self');
    const sawed= () => {
      const t= clone(s);
      take(t, SERRA);
      t.saw= true;
      return choose(t, {...d, k, target: 'player', sawed: true});
    };
    if(cl > cb) return sawed();
    if(cl < cb) return self();
    return 0.5 * sawed() + 0.5 * self();
  }
  if(target) return shoot(s, target);
  if(cl > cb) return shoot(s, 'player');
  if(cl < cb) return shoot(s, 'self');
  return 0.5 * shoot(s, 'player') + 0.5 * shoot(s, 'self');
}

function shoot(s, target){
  const t= clone(s);
  const live= t.slots.shift() === LIVE;
  const dmg= t.saw ? 2 : 1;
  if(live){
    t.hp[target === 'self' ? 1 : 0]-= dmg;
    if(t.hp[0] <= 0) return 0;
    if(t.hp[1] <= 0) return 1;
    return toPlayer(t);
  }
  if(target === 'self' && t.slots.length > 0) return dealer(t);
  return toPlayer(t);
}

function canUse(s, i){
  switch(i){
    case LUPA: return !s.slots[0] && pChamber(s) > 0 && pChamber(s) < 1;
    case CIG: return s.hp[0] < s.max;
    case ALG: return s.dc === 0 && s.slots.length > 1;
    case SERRA: return !s.saw;
    case TEL: return s.slots.length > 1;
    case MED: return s.hp[0] < s.max;
    default: return true;
  }
}

function actions(s){
  if(s.hp[0] < s.max && s.it[CIG] > 0) return [{t: 'item', i: CIG}];
  if(s.it[TEL] > 0 && canUse(s, TEL)) return [{t: 'item', i: TEL}];
  const acts= [];
  for(let i= 0; i < 9; i++){
    if(i !== ADR && s.it[i] > 0 && canUse(s, i)) acts.push({t: 'item', i});
  }
  if(s.it[ADR] > 0){
    for(let i= 0; i < 9; i++){
      if(i !== ADR && has(s.dl, i) && canUse(s, i)) acts.push({t: 'adr', i});
    }
  }
  acts.push({t: 'opp'}, {t: 'self'});
  return acts;
}

function after(t){
  return t.slots.length === 0 ? boundary(t) : V(t);
}

function use(t, i){
  switch(i){
    case LUPA: {
      let v= 0;
      for(const [p, l] of chambers(t)) v+= p * V(reveal(clone(t), l));
      return v;
    }
    case CERV: {
      let v= 0;
      for(const [p, l] of chambers(t)){
        const u= reveal(clone(t), l);
        u.slots.shift();
        v+= p * after(u);
      }
      return v;
    }
    case CIG:
      t.hp[0]++;
      return V(t);
    case ALG:
      t.dc= 2;
      return V(t);
    case SERRA:
      t.saw= true;
      return V(t);
    case TEL: {
      const n= t.slots.length;
      let v= 0;
      for(let raw= 1; raw < n; raw++){
        const at= raw >= 7 ? raw - 1 : raw;
        if(t.slots[at]){
          v+= V(t);
          continue;
        }
        const p= t.uL / (t.uL + t.uB);
        if(p > 0){
          const u= clone(t);
          u.slots[at]= LIVE;
          u.uL--;
          v+= p * V(u);
        }
        if(p < 1){
          const u= clone(t);
          u.slots[at]= BLANK;
          u.uB--;
          v+= (1 - p) * V(u);
        }
      }
      return v / (n - 1);
    }
    case INV:
      if(t.slots[0]) t.slots[0]= 3 - t.slots[0];
      else t.flip= !t.flip;
      return V(t);
    case MED: {
      const bad= clone(t);
      t.hp[0]= Math.min(t.max, t.hp[0] + HEAL_MED);
      bad.hp[0]--;
      return 0.5 * V(t) + 0.5 * (bad.hp[0] <= 0 ? 0 : V(bad));
    }
  }
}

function Q(s, a){
  if(a.t === 'item'){
    const t= clone(s);
    t.it[a.i]--;
    return use(t, a.i);
  }
  if(a.t === 'adr'){
    const t= clone(s);
    t.it[ADR]--;
    const at= t.dl.indexOf(String(a.i));
    t.dl= t.dl.slice(0, at) + t.dl.slice(at + 1);
    return use(t, a.i);
  }
  let v= 0;
  for(const [p, live] of chambers(s)){
    const t= reveal(clone(s), live);
    t.slots.shift();
    const dmg= t.saw ? 2 : 1;
    if(a.t === 'opp'){
      if(live) t.hp[1]-= dmg;
      v+= p * (t.hp[1] <= 0 ? 1 : passTurn(t));
    } else if(live){
      t.hp[0]-= dmg;
      v+= p * (t.hp[0] <= 0 ? 0 : passTurn(t));
    } else {
      t.saw= false;
      v+= p * after(t);
    }
  }
  return v;
}

function V(s){
  const key= keyOf(s);
  const hit= memo.get(key);
  if(hit !== undefined) return hit;
  if(++nodes > limit) throw OVER;
  let best= 0;
  for(const a of actions(s)){
    const q= Q(s, a);
    if(q > best) best= q;
    if(best >= 1) break;
  }
  memo.set(key, best);
  return best;
}

function decide(s, budget= 1500000){
  if(memo.size > 1500000) memo.clear();
  const acts= actions(s);
  let cut= s;
  for(;;){
    nodes= 0;
    limit= budget;
    try {
      let best= null, q= -1;
      for(const a of acts){
        const x= Q(cut, a);
        if(x > q + 1e-9){ q= x; best= a; }
      }
      return {a: best, p: q};
    } catch(e){
      if(e !== OVER) throw e;
      memo.clear();
      if(cut.dl.length === 0) return {a: {t: pChamber(s) >= 0.5 ? 'opp' : 'self'}, p: 0};
      cut= Object.assign(clone(cut), {dl: cut.dl.slice(0, -1)});
    } finally {
      limit= Infinity;
    }
  }
}

function fromGame(g){
  const slots= new Array(g.live + g.blank).fill(0);
  if(g.cur === 'live') slots[0]= LIVE;
  else if(g.cur === 'blank') slots[0]= BLANK;
  for(const k of g.known) slots[k.pos - 1]= k.live ? LIVE : BLANK;
  const known= x => slots.filter(v => v === x).length;
  return {
    hp: [g.hp[0], g.hp[1]],
    max: g.max,
    it: g.items[0].slice(),
    dl: g.dealerOrder !== undefined ? g.dealerOrder : g.items[1].map((n, i) => String(i).repeat(n)).join(''),
    slots,
    uL: g.live - known(LIVE),
    uB: g.blank - known(BLANK),
    flip: !!g.flip && !slots[0],
    saw: !!g.sawActive,
    dc: g.dealerCuffed ? 2 : g.noCuff ? 1 : 0,
    pc: 0
  };
}

module.exports= {NAMES, CAPS, HEAL_MED, LIVE, BLANK, decide, fromGame, setValue, heuristic, clone, keyOf};
