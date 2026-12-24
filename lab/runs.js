const {Worker, isMainThread, workerData, parentPort}= require('node:worker_threads');
const path= require('node:path');
const B= require('../solver/brain.js');
const S= require('./sim.js');

if(isMainThread){
  const jobs= Array.from({length: 16}, (_, i) => new Promise(done => new Worker(__filename, {workerData: i}).on('message', done)));
  Promise.all(jobs).then(all => {
    const sum= k => all.reduce((a, r) => a + r[k], 0);
    const rate= sum('wins') / sum('matches');
    console.log('partidas', sum('matches'), 'vitorias por partida', (100 * rate).toFixed(2) + '%');
    console.log('tentativas', sum('runs'), 'chegaram a 5 dobros (1M)', (100 * sum('reached') / sum('runs')).toFixed(1) + '%');
  });
} else {
  B.setValue(require('../solver/value.js').load(path.join(__dirname, '..', 'solver', 'value.json')));
  S.seed(424242 + workerData);
  let runs= 0, reached= 0, matches= 0, wins= 0;
  const started= Date.now();
  while(Date.now() - started < 420000 && runs < 300){
    let items= S.empty(), alive= true;
    for(let m= 0; m < 18 && alive; m++){
      const r= S.playMatch(items, s => B.decide(s, 300000));
      matches++;
      if(r.win) wins++;
      alive= r.win;
      items= m % 3 === 2 ? r.items : S.empty();
    }
    runs++;
    if(alive) reached++;
  }
  parentPort.postMessage({runs, reached, matches, wins});
}
