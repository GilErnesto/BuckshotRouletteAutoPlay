const test= require('node:test');
const assert= require('node:assert');
const net= require('node:net');
const {decide, reply, start}= require('../solver/server.js');

const none= () => [0, 0, 0, 0, 0, 0, 0, 0, 0];
const state= extra => Object.assign({hp: [2, 2], max: 2, live: 1, blank: 1, cur: 'unknown', known: [], items: [none(), none()], dealerCuffed: false, sawActive: false, ms: 200}, extra);

test('known live shell: shoot the dealer', () => {
  assert.deepStrictEqual(decide(state({cur: 'live'})).a, {t: 'opp'});
});

test('known blank shell: shoot yourself', () => {
  assert.deepStrictEqual(decide(state({cur: 'blank'})).a, {t: 'self'});
});

test('inverted unknown shell flips the odds', () => {
  assert.deepStrictEqual(decide(state({live: 0, blank: 1, flip: true})).a, {t: 'opp'});
});

const items= (...list) => list.reduce((out, i) => { out[i]++; return out; }, none());

function play(shells){
  const s= state({hp: [2, 2], max: 2, items: [items(0, 3, 6), none()]});
  const left= shells.slice();
  for(let step= 0; step < 10 && left.length; step++){
    const {a}= decide(s);
    if(a.t === 'item'){
      s.items[0][a.i]--;
      if(a.i === 0) s.cur= left[0];
      if(a.i === 3) s.dealerCuffed= s.noCuff= true;
      if(a.i === 6){
        const was= left[0];
        left[0]= was === 'live' ? 'blank' : 'live';
        if(s.cur !== 'unknown'){ s.cur= left[0]; s[was]--; s[left[0]]++; }
        else s.flip= !s.flip;
      }
      continue;
    }
    const shot= left.shift();
    s[s.flip ? (shot === 'live' ? 'blank' : 'live') : shot]--;
    s.flip= false;
    s.cur= 'unknown';
    if(shot === 'live') s.hp[a.t === 'opp' ? 1 : 0]--;
    if(a.t === 'self' && shot === 'blank') continue;
    if(!s.dealerCuffed) break;
    s.dealerCuffed= false;
  }
  return s.hp;
}

test('lens, cuffs and inverter take two lives in either order', () => {
  for(const order of [['live', 'blank'], ['blank', 'live']]) assert.deepStrictEqual(play(order), [2, 0]);
});

test('smokes before shooting when hurt', () => {
  assert.deepStrictEqual(decide(state({hp: [1, 2], cur: 'blank', items: [items(2), none()]})).a, {t: 'item', i: 2});
});

test('a phone is always used first', () => {
  assert.deepStrictEqual(decide(state({live: 2, blank: 2, cur: 'live', items: [items(5, 4), none()]})).a, {t: 'item', i: 5});
});

test('uses what the phone said', () => {
  assert.deepStrictEqual(decide(state({known: [{pos: 2, live: true}]})).a, {t: 'self'});
});

test('does not cuff again while the game still shows the cuffs', () => {
  assert.notDeepStrictEqual(decide(state({noCuff: true, items: [items(3), none()]})).a, {t: 'item', i: 3});
});

test('steals the saw with adrenaline to finish the dealer', () => {
  assert.deepStrictEqual(decide(state({cur: 'live', items: [items(7), items(4)]})).a, {t: 'adr', i: 4});
});

test('bad input returns an error', () => {
  assert.strictEqual(reply('nonsense').ok, false);
  assert.strictEqual(decide(state({live: 0, blank: 0})).ok, false);
});

test('answers over TCP', async () => {
  const server= start(0);
  await new Promise(done => server.on('listening', done));
  const answer= await new Promise(done => {
    const c= net.connect(server.address().port, '127.0.0.1', () => c.write(JSON.stringify(state({cur: 'live'})) + '\n'));
    c.once('data', d => { c.end(); done(JSON.parse(d)); });
  });
  server.close();
  assert.strictEqual(answer.ok, true);
});

test('the answer carries a readable action map', () => {
  const out= decide(state({items: [items(0), none()]}));
  assert.strictEqual(out.plan[0], out.label);
  assert.ok(out.plan.includes(' se real:'));
  assert.ok(out.plan.length <= 14);
});
