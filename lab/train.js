const {Worker, isMainThread, workerData, parentPort}= require('node:worker_threads');
const os= require('node:os');
const path= require('node:path');
const fs= require('node:fs');
const B= require('../solver/brain.js');
const N= require('../solver/value.js');
const S= require('./sim.js');

const FILE= path.join(__dirname, '..', 'solver', 'value.json');

function collect(matches, seed, budget){
  S.seed(seed);
  const data= [];
  let wins= 0, items= S.empty();
  for(let m= 0; m < matches; m++){
    let pending= [];
    let previous= null;
    const g= S.playMatch(items, s => B.decide(s, budget), (game, move) => {
      if(previous && move.p > 0) pending.push([previous, move.p]);
      previous= N.features({hp: game.hp, max: game.max, it: game.it, dl: game.dl});
    });
    const outcome= g.win ? 1 : 0;
    if(g.win) wins++;
    const length= pending.length;
    pending.forEach(([x, p]) => data.push([x, 0.7 * p + 0.3 * outcome]));
    items= g.win && m % 3 === 2 ? g.items : S.empty();
  }
  return {data, wins, matches};
}

if(isMainThread){
  const [rounds= 12, matches= 6000, budget= 30000]= process.argv.slice(2).map(Number);
  const threads= Math.max(1, os.cpus().length - 4);
  const size= N.features({hp: [2, 2], max: 2, it: [0, 0, 0, 0, 0, 0, 0, 0, 0], dl: ''}).length;
  const net= fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : N.create(size);
  let trained= fs.existsSync(FILE);
  let replay= [];
  (async () => {
    for(let round= 0; round < rounds; round++){
      const all= await Promise.all(Array.from({length: threads}, (_, i) => new Promise((done, fail) => {
        const w= new Worker(__filename, {workerData: {matches: Math.ceil(matches / threads), seed: 100000 + round * 97 + i, budget, net: trained ? net : null}});
        w.on('message', done);
        w.on('error', fail);
      })));
      const fresh= all.flatMap(r => r.data);
      const wins= all.reduce((a, r) => a + r.wins, 0);
      const played= all.reduce((a, r) => a + r.matches, 0);
      replay= replay.concat(fresh).slice(-120000);
      const loss= N.train(net, replay.slice(), 4, 0.02);
      trained= true;
      fs.writeFileSync(FILE, JSON.stringify(net));
      console.log('ronda', round, 'vitorias', (100 * wins / played).toFixed(2) + '%', 'amostras', fresh.length, 'erro', loss.toFixed(4));
    }
  })();
} else {
  const {matches, seed, budget, net}= workerData;
  if(net) B.setValue(N.use(net));
  parentPort.postMessage(collect(matches, seed, budget));
}
