const test=require('node:test');
const assert=require('node:assert/strict');
const {analyzeMove,analysisConfig:c,moverScore}=require('../js/analysis.js');
const opening={inBook:false,shared:null,departurePly:1};
function grade(top,reply,previous,color='w'){
  return analyzeMove({move:{lan:'a2a3',color},choices:[top],reply,previous,opening});
}

test('hanging a piece without a previous move is a blunder',()=>{
  const m=grade({cp:0},{cp:310});
  assert.equal(m.classification,'blunder');
  assert.equal(m.prevEvalBeforeOpp,null);
  assert.equal(m.evalDrop,310);
});

test('a missed capture respects the original standing for either color',()=>{
  for(const color of ['w','b']){
    const opponent=grade({cp:-60},{cp:380},null,color==='w'?'b':'w');
    assert.equal(opponent.classification,'blunder');
    const miss=grade({cp:380},{cp:-55},opponent,color);
    assert.equal(miss.prevEvalBeforeOpp,60);
    assert.equal(miss.playedEval,55);
    assert.equal(miss.evalDrop,325);
    assert.equal(miss.oppLastMoveClass,'blunder');
    assert.equal(miss.classification,'miss');
    assert.equal(grade({cp:380},{cp:0},opponent,color).classification,'blunder');
    assert.equal(grade({cp:380},{cp:-55},{...opponent,classification:'miss'},color).classification,'blunder');
  }
});

test('an opportunity needs a meaningful gain and loss',()=>{
  const previous={bestEval:0,classification:'mistake'};
  assert.equal(grade({cp:150},{cp:0},previous).classification,'miss');
  assert.equal(grade({cp:110},{cp:20},previous).classification,'mistake');
  assert.equal(grade({cp:150},{cp:-100},previous).classification,'good');
});

test('lost mate, counter-mate, maintained mate and checkmate',()=>{
  const top={cp:10000,mate:3};
  const win=grade(top,{cp:-400});
  assert.equal(win.bestEval,c.MATE_CP-5);
  assert.equal(win.isMateLost,true);
  assert.equal(win.classification,'miss');
  assert.equal(grade(top,{cp:0}).classification,'blunder');
  assert.equal(grade(top,{cp:10000,mate:1}).classification,'blunder');
  assert.equal(grade(top,{cp:-10000,mate:-2}).isMateLost,false);
  assert.equal(grade(top,{cp:-10000,mate:0}).classification,'best');
  assert.equal(moverScore({cp:0,mate:-2},'w','b'),c.MATE_CP-4);
});

test('ordinary thresholds and repeated analysis are deterministic',()=>{
  for(const [cp,expected] of [[10,'best'],[30,'excellent'],[59,'good'],[60,'inaccuracy'],[120,'mistake'],[200,'blunder']]){
    const m=grade({cp:0},{cp});
    assert.equal(m.classification,expected);
    assert.deepEqual(m,grade({cp:0},{cp}));
  }
});
