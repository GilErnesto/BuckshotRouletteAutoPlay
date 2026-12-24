const B= require('./brain.js');

const LUPA= 0, CERV= 1, CIG= 2, ALG= 3, SERRA= 4, TEL= 5, INV= 6, ADR= 7, MED= 8;
const MAX_LINES= 14;

function label(a){
  if(a.t === 'opp') return 'Disparar no dealer';
  if(a.t === 'self') return 'Disparar em ti';
  return (a.t === 'adr' ? 'Roubar ' : 'Usar ') + B.NAMES[a.i];
}

function chamber(s){
  if(s.slots[0]) return [s.slots[0] === B.LIVE];
  const live= s.flip ? s.uB : s.uL;
  const out= [];
  if(live > 0) out.push(true);
  if(live < s.uL + s.uB) out.push(false);
  return out;
}

function reveal(s, live){
  const t= B.clone(s);
  if(!t.slots[0]){
    if(t.flip ? !live : live) t.uL--; else t.uB--;
    t.flip= false;
    t.slots[0]= live ? B.LIVE : B.BLANK;
  }
  return t;
}

const next= (state, when= '') => state.slots.length ? {when, state} : {when, end: 'recarrega'};
const stop= (end, when= '') => ({when, end});

function pass(s, when){
  s.saw= false;
  if(!s.slots.length) return stop('recarrega', when);
  if(s.dc !== 2) return stop('vez do dealer', when);
  s.dc= 1;
  return {when, state: s};
}

function shot(s, a){
  return chamber(s).map(live => {
    const t= reveal(s, live);
    t.slots.shift();
    const when= live ? 'real' : 'vazia';
    const damage= t.saw ? 2 : 1;
    if(a.t === 'opp'){
      if(live) t.hp[1]-= damage;
      return t.hp[1] <= 0 ? stop('ganhas', when) : pass(t, when);
    }
    if(!live){
      t.saw= false;
      return next(t, when);
    }
    t.hp[0]-= damage;
    return t.hp[0] <= 0 ? stop('morres', when) : pass(t, when);
  });
}

function outcomes(s, a){
  if(a.t === 'opp' || a.t === 'self') return shot(s, a);
  const t= B.clone(s);
  const i= a.i;
  if(a.t === 'adr'){
    t.it[ADR]--;
    const at= t.dl.indexOf(String(i));
    t.dl= t.dl.slice(0, at) + t.dl.slice(at + 1);
  } else t.it[i]--;
  if(i === LUPA) return chamber(t).map(live => next(reveal(t, live), live ? 'real' : 'vazia'));
  if(i === CERV) return chamber(t).map(live => {
    const u= reveal(t, live);
    u.slots.shift();
    return next(u, live ? 'real' : 'vazia');
  });
  if(i === TEL) return [stop('depende do que o telemóvel disser')];
  if(i === CIG) t.hp[0]= Math.min(t.max, t.hp[0] + 1);
  if(i === ALG) t.dc= 2;
  if(i === SERRA) t.saw= true;
  if(i === INV){
    if(t.slots[0]) t.slots[0]= 3 - t.slots[0];
    else t.flip= !t.flip;
  }
  if(i === MED){
    const good= B.clone(t), bad= B.clone(t);
    good.hp[0]= Math.min(t.max, t.hp[0] + B.HEAL_MED);
    bad.hp[0]--;
    return [next(good, 'curou'), bad.hp[0] <= 0 ? stop('morres', 'falhou') : next(bad, 'falhou')];
  }
  return [next(t)];
}

function plan(s, first, budget){
  const lines= [];
  const walk= (state, a, depth) => {
    if(lines.length >= MAX_LINES) return;
    const pad= '   '.repeat(depth);
    const all= outcomes(state, a);
    lines.push(pad + label(a));
    const follow= (o, at) => {
      if(o.state) walk(o.state, B.decide(o.state, budget).a, at);
      else if(lines.length < MAX_LINES) lines.push('   '.repeat(at) + o.end);
    };
    if(all.length === 1) return follow(all[0], depth);
    for(const o of all){
      if(lines.length >= MAX_LINES) return;
      lines.push(pad + ' se ' + o.when + ':');
      follow(o, depth + 1);
    }
  };
  walk(s, first, 0);
  return lines;
}

module.exports= {plan, label};
