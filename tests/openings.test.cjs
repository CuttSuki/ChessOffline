const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const scripts = ['chess-rules','analysis','opening-book','openings'].map(file =>
  fs.readFileSync(__dirname+'/../js/'+file+'.js','utf8'));
const {Chess,OpeningDetector} = Function(scripts.join('\n')+';return {Chess,OpeningDetector}')();
function moves(line){
  const game=new Chess();
  return line.split(' ').map(san=>{
    const m=game.move(san);
    return {lan:m.lan,san:m.san,color:m.color,after:m.after};
  });
}

test('Ruy Lopez refines independently and keeps an unnamed prefix in book',()=>{
  const d=new OpeningDetector(), log=moves('e4 e5 Nf3 Nc6 Bb5 a6 Ba4');
  assert.equal(d.at(log,1).shared.family,"King's Pawn Game");
  assert.equal(d.at(log,5).shared.code,'C60');
  const s=d.at(log);
  assert.equal(s.inBook,true);
  assert.deepEqual(s.shared,{code:'C70',family:'Ruy Lopez',variation:'Morphy Defense',side:'both'});
  assert.equal(s.w.family,'Ruy Lopez');
  assert.equal(s.w.variation,null);
  assert.equal(s.b.variation,'Morphy Defense');
});

test('Sicilian sides and a defense named on White’s move',()=>{
  const s=new OpeningDetector().at(moves('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'));
  assert.equal(s.shared.code,'B90');
  assert.equal(s.w.variation,'Open');
  assert.equal(s.b.variation,'Najdorf Variation');
  const k=new OpeningDetector().at(moves('d4 Nf6 c4 g6 Nc3 Bg7'));
  assert.equal(k.b.family,"King's Indian Defense");
});

test('position fallback recognizes a transposed Queen’s Gambit Declined',()=>{
  const direct=new OpeningDetector().at(moves('d4 d5 c4 e6'));
  const other=new OpeningDetector().at(moves('d4 e6 c4 d5'));
  assert.equal(other.match,'position');
  assert.deepEqual(other.shared,direct.shared);
  assert.equal(other.w.family,"Queen's Gambit");
  assert.equal(other.b.family,"Queen's Gambit Declined");
});

test('first departure persists, undo and redo restore it, branching replaces it',()=>{
  const d=new OpeningDetector(), log=moves('e4 c5 Qh5 d6');
  const s=d.at(log);
  assert.equal(s.inBook,false);
  assert.deepEqual(s.departure,{ply:3,side:'w',san:'Qh5',lan:'d1h5'});
  assert.equal(s.shared.family,'Sicilian Defense');
  assert.equal(d.at(log,2).departurePly,null);
  assert.equal(d.at(log,4),s);
  log.splice(2,2,...moves('e4 c5 Nf3 d6').slice(2));
  assert.equal(d.at(log).shared.code,'B50');
  assert.equal(d.at(log).departure,null);
  const black=new OpeningDetector().at(moves('e4 e5 Nf3 Nc6 Bb5 Qh4'));
  assert.equal(black.departure.side,'b');
  assert.equal(black.departurePly,6);
});

test('re-entry clears the departure and restores the starting position',()=>{
  const d=new OpeningDetector(), log=moves('Nf3 Nf6 Ng1 Ng8 e4');
  assert.equal(d.at(log,3).departurePly,3);
  assert.equal(d.at(log,4).shared,null);
  assert.equal(d.at(log,5).departure,null);
  assert.equal(d.at(log,5).b,null);
});

test('empty games, variants and custom positions',()=>{
  assert.equal(new OpeningDetector().at([]).status,'pending');
  assert.equal(new OpeningDetector(undefined,'Chess960').at([]).status,'custom');
  const g=new Chess();
  g.move('e4');
  const s=new OpeningDetector(g.fen()).at([]);
  assert.equal(s.status,'custom');
  assert.equal(s.departure,null);
});

test('transposed book positions override even blunder-sized losses',()=>{
  const {analyzeMove,normalizeFen,analysisConfig}=require('../js/analysis.js');
  const log=moves('d4 e6 c4 d5'), move=log.at(-1);
  assert.equal(normalizeFen(move.after),normalizeFen(moves('d4 d5 c4 e6').at(-1).after));
  const opening=new OpeningDetector().at(log);
  const m=analyzeMove({move,opening,choices:[{cp:50}],reply:{cp:390}});
  assert.equal(m.classification,'book');
  assert.equal(m.isBook,true);
  assert.equal(m.openingName,"Queen's Gambit Declined");
  assert.equal(m.eco,opening.shared.code);
  assert.equal(m.evalDrop,440);
  assert.equal(m.drop,0);
  const key=normalizeFen(move.after);
  assert.equal(OpeningDetector.lookup(key+' 82 99',4).code,m.eco);
  for(const changed of [key.replace(' w ',' b '),key.replace('KQkq','-'),key.replace(/-$/,'d6')]){
    assert.equal(OpeningDetector.lookup(changed,4),undefined);
  }
  assert.equal(OpeningDetector.lookup(key,analysisConfig.MAX_BOOK_PLY+1),undefined);
});
