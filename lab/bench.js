const {Worker, isMainThread, workerData, parentPort}= require('node:worker_threads');
const os= require('node:os');
const path= require('node:path');
const fs= require('node:fs');
const B= require('../solver/brain.js');
const S= require('./sim.js');

function run(matches, seed, budget){
  S.seed(seed);
  let wins= 0, decisions= 0, overflow= 0;
  let items= S.empty();
  for(let m= 0; m < matches; m++){
    const r= S.playMatch(items, s => {
      decisions++;
      const d= B.decide(s, budget);
      if(d.p === 0) overflow++;
      return d;
    });
    if(r.win) wins++;
    items= r.win && m % 3 === 2 ? r.items : S.empty();
  }
  return {matches, wins, decisions, overflow};
}

if(isMainThread){
  const [matches= 2000, budget= 200000, file= path.join(__dirname, '..', 'solver', 'value.json')]= process.argv.slice(2);
  const threads= Math.max(1, os.cpus().length - 4);
  const started= Date.now();
  const jobs= Array.from({length: threads}, (_, i) => new Promise((done, fail) => {
    const w= new Worker(__filename, {workerData: {matches: Math.ceil(matches / threads), seed: 1000 + i, budget: +budget, file}});
    w.on('message', done);
    w.on('error', fail);
  }));
  Promise.all(jobs).then(all => {
    const sum= k => all.reduce((a, r) => a + r[k], 0);
    const w= sum('wins') / sum('matches');
    console.log('partidas', sum('matches'), 'vitorias', (w * 100).toFixed(2) + '%', '1M', (Math.pow(w, 18) * 100).toFixed(2) + '%', 'decisoes', sum('decisions'), 'excedidas', sum('overflow'), 'segundos', (Date.now() - started) / 1000);
  });
} else {
  const {matches, seed, budget, file}= workerData;
  if(fs.existsSync(file)) B.setValue(require('../solver/value.js').load(file));
  parentPort.postMessage(run(matches, seed, budget));
}
