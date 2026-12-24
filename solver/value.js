const fs= require('node:fs');
const CAPS= require('./brain.js').CAPS;

const HIDDEN= 48;

function features(s){
  const theirs= [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for(const c of s.dl) theirs[+c]++;
  const x= [];
  for(let v= 2; v <= 4; v++) x.push(s.max === v ? 1 : 0);
  for(let v= 1; v <= 4; v++) x.push(s.hp[0] === v ? 1 : 0);
  for(let v= 1; v <= 4; v++) x.push(s.hp[1] === v ? 1 : 0);
  x.push((s.hp[0] - s.hp[1]) / 3);
  let mine= 0, other= 0;
  for(let i= 0; i < 9; i++){
    mine+= s.it[i];
    other+= theirs[i];
    x.push(Math.min(s.it[i], 3) / 2, Math.min(theirs[i], 3) / 2, s.it[i] > 0 ? 1 : 0, theirs[i] > 0 ? 1 : 0);
  }
  x.push(mine / 8, other / 8);
  return x;
}

function create(size, seed= 7){
  let a= seed;
  const r= () => ((a= (a * 48271) % 2147483647) / 2147483647 - 0.5) * 2;
  const k= Math.sqrt(1 / size);
  return {size, w: Array.from({length: HIDDEN * size}, () => r() * k), b: new Array(HIDDEN).fill(0), v: Array.from({length: HIDDEN}, () => r() * 0.2), c: 0};
}

function forward(n, x, h){
  let z= n.c;
  for(let j= 0; j < HIDDEN; j++){
    let t= n.b[j];
    const base= j * n.size;
    for(let i= 0; i < n.size; i++) t+= n.w[base + i] * x[i];
    h[j]= Math.tanh(t);
    z+= n.v[j] * h[j];
  }
  return 1 / (1 + Math.exp(-z));
}

function train(n, data, epochs, rate, decay= 1e-5){
  const h= new Array(HIDDEN);
  let loss= 0;
  for(let e= 0; e < epochs; e++){
    loss= 0;
    for(let i= data.length - 1; i > 0; i--){
      const j= Math.floor(Math.random() * (i + 1));
      [data[i], data[j]]= [data[j], data[i]];
    }
    const lr= rate / (1 + e * 0.15);
    for(const [x, y] of data){
      const p= forward(n, x, h);
      loss+= (p - y) * (p - y);
      const g= p - y;
      for(let j= 0; j < HIDDEN; j++){
        const gh= g * n.v[j] * (1 - h[j] * h[j]);
        n.v[j]-= lr * (g * h[j] + decay * n.v[j]);
        n.b[j]-= lr * gh;
        const base= j * n.size;
        for(let k= 0; k < n.size; k++) if(x[k] !== 0) n.w[base + k]-= lr * gh * x[k];
      }
      n.c-= lr * g;
    }
  }
  return loss / data.length;
}

function use(n){
  const h= new Array(HIDDEN);
  const cache= new Map();
  return s => {
    const key= '' + s.max + s.hp[0] + s.hp[1] + s.it.join('') + '.' + (s.dl.length > 1 ? s.dl.split('').sort().join('') : s.dl);
    let v= cache.get(key);
    if(v === undefined){
      v= forward(n, features(s), h);
      if(cache.size > 400000) cache.clear();
      cache.set(key, v);
    }
    return v;
  };
}

const load= file => use(JSON.parse(fs.readFileSync(file, 'utf8')));

module.exports= {features, create, train, use, load};
