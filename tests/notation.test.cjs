const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const scripts=['chess-rules','notation'].map(name=>fs.readFileSync(__dirname+'/../js/'+name+'.js','utf8'));
const {Chess,gamePgn}=Function(scripts.join('\n')+';return {Chess,gamePgn}')();

test('annotated and plain PGN replay the full game with the correct result',()=>{
  const g=new Chess(),start=g.fen();
  const moves=['f3','e5','g4','Qh4#'].map(san=>g.move(san));
  Object.assign(moves[0],{grade:'Book',isBook:true,eco:'A00',openingName:'Barnes Opening',playedEval:-65});
  Object.assign(moves[1],{grade:'Best',playedEval:72});
  Object.assign(moves[2],{grade:'Blunder',playedEval:-99999,replyMate:1});
  Object.assign(moves[3],{grade:'Best',playedEval:100000,replyMate:0});
  const feedback=[];
  feedback[3]={bestLine:['e4','Nf6'],local:'Black can now deliver mate.'};
  for(const annotated of [true,false]){
    const pgn=gamePgn({start,moves,headers:{White:'Tempo'},feedback,annotated,keepResult:true});
    const loaded=new Chess();
    loaded.loadPgn(pgn);
    assert.equal(loaded.fen(),g.fen());
    assert.equal(loaded.getHeaders().Result,'0-1');
    assert.equal(loaded.getHeaders().White,'Tempo');
    if(!annotated){assert.equal(loaded.getComments().length,0);continue}
    const comments=loaded.getComments().map(c=>c.comment.replace(/\s+/g,' '));
    assert.match(comments[0],/Book.*A00 Barnes Opening.*%eval -0.65/);
    assert.match(comments[1],/%eval -0.72/);
    assert.match(comments[2],/Blunder.*%eval #-1.*Best line: e4 Nf6.*deliver mate/);
    assert.match(comments[3],/%eval #-0/);
  }
});

test('custom start and partial review export preserve moves without inventing a result',()=>{
  const g=new Chess();
  g.move('e4');
  const start=g.fen(),moves=[g.move('c5'),g.move('Nf3')];
  const options={start,moves,headers:{Result:'1-0'},annotated:true};
  for(const keepResult of [true,false]){
    const loaded=new Chess();
    loaded.loadPgn(gamePgn({...options,keepResult}));
    assert.equal(loaded.getHeaders().FEN,start);
    assert.equal(loaded.getHeaders().Result,keepResult?'1-0':'*');
    assert.equal(loaded.fen(),g.fen());
  }
});
