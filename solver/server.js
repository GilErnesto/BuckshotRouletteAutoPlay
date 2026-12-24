const net= require('node:net');
const fs= require('node:fs');
const path= require('node:path');
const readline= require('node:readline');
const B= require('./brain.js');
const {plan, label}= require('./plan.js');

const PORT= 47621;
const VALUE= path.join(__dirname, 'value.json');

if(fs.existsSync(VALUE)) B.setValue(require('./value.js').load(VALUE));

function decide(state){
  if(!(state.live + state.blank > 0)) return {ok: false, error: 'sem cartuchos'};
  const s= B.fromGame(state);
  const {a, p}= B.decide(s, 300000);
  return {ok: true, a, label: label(a), win: p, plan: plan(s, a, 100000)};
}

function reply(line){
  try {
    return decide(JSON.parse(line));
  } catch(e){
    return {ok: false, error: String(e.message)};
  }
}

function start(port){
  const server= net.createServer(socket => {
    socket.on('error', () => {});
    readline.createInterface({input: socket}).on('line', line => {
      const out= reply(line);
      console.log(line, '=>', out.label ? out.label + ' (' + Math.round(out.win * 100) + '% de ganhar)' : out.error);
      socket.write(JSON.stringify(out) + '\n');
    });
  });
  return server.listen(port, '127.0.0.1');
}

if(require.main === module){
  start(PORT).on('listening', () => console.log('solver em 127.0.0.1:' + PORT));
}

module.exports= {decide, reply, start, PORT};
