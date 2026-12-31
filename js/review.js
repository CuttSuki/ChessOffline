// Explain legal board changes separately from the numeric grade.
const chessReasons=(()=>{
  const names={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
  const values={p:1,n:3,b:3,r:5,q:9,k:100};
  const center=['d4','e4','d5','e5'];
  const squares=Array.from({length:64},(_,i)=>'abcdefgh'[i%8]+(1+(i>>3)));
  const join=xs=>xs.length<3?xs.join(' and '):xs.slice(0,-1).join(', ')+', and '+xs.at(-1);
  const controls=(g,sq,side)=>g.attackers(sq,side);
  const target=p=>names[p.type]+' on '+p.square;
  const captureSquare=m=>m.flags.includes('e')?m.to[0]+m.from[1]:m.to;
  function mateReason(g,m){
    const king=g.board().flat().find(p=>p?.type==='k'&&p.color===g.turn());
    const support=g.attackers(m.to,m.color).find(s=>g.get(s).type!=='k');
    if(support&&g.attackers(king.square,m.color).includes(m.to)&&g.attackers(m.to,g.turn()).includes(king.square))
      return 'The '+names[g.get(support).type]+' on '+support+' protects the '+names[m.promotion||m.piece]+' on '+m.to+', so the king cannot take it.';
    if(g.attackers(king.square,m.color).includes(m.to))
      return 'The '+names[m.promotion||m.piece]+' attacks the king on '+king.square+' with no safe escape, block or capture.';
    return 'There is no safe king move, block or capture to stop the check.';
  }
  function inspect(g,lan){
    const pre=new Chess(g.fen()),m=g.move(lan),own=m.color,other=g.turn();
    const man=names[m.piece],subject=m.san;
    const pieces=g.board().flat().filter(Boolean);
    const attacked=sq=>controls(g,sq,own).includes(m.to);
    const threats=pieces.filter(p=>p.color===other&&p.type!=='k'&&attacked(p.square))
      .sort((a,b)=>values[b.type]-values[a.type]);
    const defended=pieces.filter(p=>p.color===own&&p.type!=='k'&&attacked(p.square)&&
      pre.isAttacked(p.square,other)&&!controls(pre,p.square,own).includes(m.from));
    const central=center.filter(attacked);
    const detail=[];
    if(g.isCheckmate())return subject+' is checkmate. '+mateReason(g,m);
    if(g.isStalemate())return subject+' leaves the other side with no legal move but no check, so the game ends in stalemate.';
    if(g.isInsufficientMaterial())return subject+' leaves too little material for either player to deliver mate.';
    if(/[kq]/.test(m.flags)){
      const rook=(m.to[0]==='g'?'f':'d')+m.to[1];
      const shield=pieces.filter(p=>p.type==='p'&&p.color===own&&p.square[1]===(own==='w'?'2':'7')&&Math.abs(p.square.charCodeAt(0)-m.to.charCodeAt(0))<=1);
      return subject+' moves the king away from the center'+(shield.length===3?' behind a shield of three pawns':'')+' and brings the rook into play on '+rook+'.';
    }
    if(m.promotion)detail.push('promotes the pawn to a '+names[m.promotion]);
    if(m.captured){
      const recapture=g.moves({verbose:true}).find(x=>x.to===m.to&&x.captured);
      const victim=names[m.captured]+' on '+captureSquare(m);
      detail.push('takes the '+victim+(m.flags.includes('e')?' en passant':''));
      if(!recapture&&!g.isCheck()&&!m.promotion)detail.push('leaves no immediate recapture on '+m.to);
    }
    if(g.isCheck()){
      const n=g.moves().length;
      if(threats.length&&values[threats[0].type]>=3)detail.push('checks the king while attacking the '+target(threats[0]));
      else detail.push('gives check'+(n===1?', forcing '+g.moves()[0]:' and limits the reply to '+n+' legal moves'));
    }else if(pre.isCheck()&&!m.captured){
      detail.push(m.piece==='k'?'moves the king out of check':'blocks the check on '+m.to);
    }
    if(detail.length)return subject+' '+join(detail)+'.';
    const escaping=pre.isAttacked(m.from,other)&&!g.isAttacked(m.to,other);
    if(escaping)detail.push('moves the '+man+' out of attack');
    const home=own==='w'?'1':'8';
    if('bn'.includes(m.piece)&&m.from[1]===home&&m.to[1]!==home)detail.push('develops the '+man+' off the back rank');
    if(threats.length>1&&values[threats[1].type]>=3)
      detail.push('attacks both the '+target(threats[0])+' and the '+target(threats[1]));
    else if(threats.length){
      const t=threats[0],support=controls(g,t.square,own).filter(s=>s!==m.to);
      if(support.length&&controls(g,t.square,other).length===1)
        return subject+' joins the '+names[g.get(support[0]).type]+' on '+support[0]+' in attacking the '+target(t)+', which has just one defender.';
      else detail.push('attacks the '+target(t));
    }
    if(defended.length)detail.push('adds a defender to the '+target(defended[0]));
    if(m.piece==='p'){
      if(center.includes(m.to))detail.push('puts a pawn in the center');
      const freed=pieces.find(p=>p.color===own&&p.type==='b'&&p.square[1]===home&&
        controls(g,m.from,own).includes(p.square)&&Math.abs(p.square.charCodeAt(0)-m.from.charCodeAt(0))===1&&m.from[1]!==home);
      if(freed)detail.push('opens the diagonal for the bishop on '+freed.square);
      if(['a','h'].includes(m.from[0])&&pre.get((m.from[0]==='a'?'b':'g')+home)?.type==='k'&&!g.isAttacked(m.from,other))
        detail.push('creates an escape square on '+m.from+' for the king');
    }
    const extra=central.filter(s=>!threats.some(p=>p.square===s)&&!defended.some(p=>p.square===s));
    if(extra.length)detail.push('controls '+join(extra)+' in the center');
    if(!detail.length&&m.piece==='r'&&!pieces.some(p=>p.type==='p'&&p.square[0]===m.to[0]))
      detail.push('puts the rook on the open '+m.to[0]+'-file');
    if(!detail.length){
      const gained=squares.filter(s=>attacked(s)&&!pre.isAttacked(s,own));
      const lost=squares.filter(s=>pre.isAttacked(s,own)&&!g.isAttacked(s,own));
      if(gained.length)detail.push('extends control to '+join(gained.slice(0,2)));
      if(lost.length)detail.push('gives up control of '+join(lost.slice(0,2)));
      if(!detail.length){
        const protection=pieces.find(p=>p.color===own&&attacked(p.square));
        detail.push(protection?'supports the '+target(protection):'moves the '+man+' to '+m.to+' without creating a direct threat to a piece');
      }
    }
    return subject+' '+join(detail.slice(0,2))+'.';
  }
  function consequence(before,after,m,pv){
    if(!pv.length)return '';
    const g=new Chess(after),prior=new Chess(before);
    const reply=g.move(pv[0]);
    if(g.isCheckmate())return m.san+' allows '+reply.san+', checkmate. '+mateReason(g,reply);
    if(reply.captured){
      const square=captureSquare(reply),victim=names[reply.captured]+' on '+square;
      const recapture=g.moves({verbose:true}).find(x=>x.to===reply.to&&x.captured);
      const left=prior.attackers(square,m.color).includes(m.from)&&!new Chess(after).attackers(square,m.color).includes(m.to);
      const lead=left?m.san+' stops defending the '+victim+', so '+reply.san+' takes it':
        'After '+m.san+', '+reply.san+' takes your '+victim;
      const cost=!recapture?' with no immediate recapture':values[reply.captured]>values[reply.piece]?' for a less valuable '+names[reply.piece]:'';
      return lead+cost+'.';
    }
    const line=[reply.san];
    for(const lan of pv.slice(1,5)){
      let step;
      try{step=g.move(lan)}catch{break}
      line.push(step.san);
      if(g.isCheckmate()&&step.color!==m.color)return 'After '+m.san+', one way the danger can develop is '+line.join(' ')+'.';
      if(step.color!==m.color&&step.captured&&values[step.captured]>=3)
        return 'After '+m.san+', the line '+line.join(' ')+' lets your opponent take the '+names[step.captured]+' on '+step.to+'.';
    }
    return 'After '+m.san+', '+inspect(new Chess(after),pv[0]);
  }
  return function explain(before,after,m,top,reply){
    const played=inspect(new Chess(before),m.lan);
    const altBoard=new Chess(before);
    let alternative=top.pv[0]&&top.pv[0]!==m.lan?inspect(altBoard,top.pv[0]):'';
    const problem=['Inaccuracy','Mistake','Blunder'].includes(m.grade);
    const consequenceText=problem?consequence(before,after,m,reply.pv):'';
    if(problem&&alternative&&reply.pv[0]&&reply.mate===1){
      const answer=new Chess(after).move(reply.pv[0]);
      const response=altBoard.moves({verbose:true}).find(c=>c.lan===answer.lan);
      const alt=altBoard.history({verbose:true})[0];
      if(!response&&alt.captured&&alt.to===answer.from)
        alternative=alt.san+' prevents mate by taking the attacking '+names[answer.piece]+'.';
      else if(!response&&'brq'.includes(answer.piece)&&!altBoard.attackers(answer.to,answer.color).includes(answer.from))
        alternative=alt.san+' blocks the '+names[answer.piece]+'’s path from '+answer.from+' to '+answer.to+'.';
      else if(response?.san.endsWith('+')){
        altBoard.move(response.lan);
        alternative=alt.san+' avoids mate by letting you answer '+response.san+' with '+altBoard.moves()[0]+'.';
      }
    }
    let local=consequenceText||played;
    if(problem&&alternative)local+=' Instead, '+alternative;
    else if(!problem&&reply.pv[0]&&reply.pv[1]){
      const g=new Chess(after),answer=g.move(reply.pv[0]);
      if(answer.captured||answer.san.includes('+'))local+=' If your opponent plays '+answer.san+', '+inspect(g,reply.pv[1]);
    }
    return {played,alternative,consequence:consequenceText,local};
  };
})();
let reviewState=null, batchEngine, playback;
const grades={
  Brilliant:['!!','#128d8b'],Great:['!','#397fba'],Best:['★','#518a39'],
  Good:['✓','#657c51'],Inaccuracy:['?!','#aa7818'],Mistake:['?','#c86225'],Blunder:['??','#cc424a']
};
function medal(name){
  const [symbol,color]=grades[name];
  return '<span class="medal" title="'+name+'" style="--grade:'+color+'">'+symbol+'</span>';
}
const probability=cp=>1/(1+Math.exp(-.003682*cp));
function classify(m,choices,after,sacrifice=false){
  const [top,next]=choices;
  const best=m.lan===top.pv[0];
  const loss=best?0:Math.max(0,top.cp+after.cp);
  const drop=best?0:Math.max(0,probability(top.cp)-probability(-after.cp));
  let grade=loss<=10?'Best':loss<60?'Good':loss<120?'Inaccuracy':loss<200?'Mistake':'Blunder';
  if(best&&next&&top.cp>=140&&next.cp<60&&top.cp-next.cp>=180)grade='Great';
  if(best&&sacrifice&&-after.cp>=100&&top.cp+after.cp<=45)grade='Brilliant';
  return {loss,drop,grade};
}
function sanLine(fen,pv){
  const g=new Chess(fen),out=[];
  for(const move of pv.slice(0,10)){
    try{out.push(g.move(move).san)}catch{break}
  }
  return out;
}
function scoreText(line,side){
  const n=line.cp*(side==='w'?1:-1);
  if(line.mate!=null)return (n<0?'-':'')+'M'+Math.abs(line.mate);
  return (n>0?'+':'')+(n/100).toFixed(2);
}
function evaluateMove(r,i){
  const m=r.moves[i-1],choices=r.scores[i-1],top=choices[0],reply=r.scores[i][0];
  const before=r.fens[i-1],after=r.fens[i];
  const value={p:1,n:3,b:3,r:5,q:9,k:0};
  const offered=new Chess(after).moves({verbose:true}).some(c=>c.to===m.to&&c.captured&&
    value[c.captured]-(value[m.captured]||0)>=3&&value[c.piece]<value[c.captured]);
  Object.assign(m,classify(m,choices,reply,offered));
  const bestLine=sanLine(before,top.pv),replyLine=sanLine(after,reply.pv);
  const from=scoreText(top,m.color),to=scoreText(reply,m.color==='w'?'b':'w');
  const bestMove=bestLine[0];
  const {local,...boardFacts}=chessReasons(before,after,m,top,reply);
  r.feedback[i]={previousFen:before,currentFen:after,san:m.san,uci:m.lan,
    movingSide:m.color==='w'?'White':'Black',classification:m.grade,
    before:from,after:to,bestMove,bestLine,replyLine,
    boardFacts,local};
}
function reviewTab(id){
  document.querySelectorAll('.reviewPane').forEach(el=>el.hidden=el.id!==id);
  document.querySelectorAll('#reviewNav button').forEach(el=>el.classList.toggle('active',el.dataset.review===id));
  if(id==='table')scrollTable();
}
function openReview(){
  const saved={prefs,start,log,index,flipped,headers,paused};
  prefs={...prefs,mode:'study',live:true};
  paused=false;
  document.body.dataset.review='on';
  $('main>aside').hidden=true;
  $('#transport').hidden=$('#reviewPanel').hidden=false;
  $('#openReview').textContent='Back to Play';
  $('#variations').append($('#lines'));
  $('#showThree').checked=prefs.multi;
  loadReview(saved,start,log.map(m=>m.lan),index);
  if(!log.length)reviewTab('importer');
}
function exitReview(){
  stopPlayback();batchEngine?.stop();coach.display(null);
  const {light,sound,multi}=prefs;
  ({prefs,start,log,index,flipped,headers,paused}=reviewState.saved);
  Object.assign(prefs,{light,sound,multi});
  reviewState=null;
  game=new Chess(start);
  for(const m of log.slice(0,index))game.move(m.lan);
  delete document.body.dataset.review;
  $('main>aside').hidden=false;
  $('#transport').hidden=$('#reviewPanel').hidden=true;
  $('#openReview').innerHTML=icon('chart')+'Game Review';
  $('#analysis').append($('#lines'));
  refresh();
}
function loadReview(saved,fen,sequence,at,parent=null,source=parent,tags=headers){
  const replay=new Chess(fen),moves=[],fens=[fen],ends=[replay.isGameOver()];
  for(const lan of sequence){
    const m=replay.move(lan);
    moves.push({...record(m),hash:replay.hash()});
    fens.push(replay.fen());ends.push(replay.isGameOver());
  }
  stopPlayback();batchEngine?.stop();
  headers=tags;
  const r=reviewState={saved,moves,fens,ends,parent,scores:[],feedback:[]};
  if(source){
    const n=source.fens.findIndex((s,i)=>s!==fens[i]);
    const common=n===-1?source.fens.length:n;
    r.scores=source.scores.slice(0,common);
    r.feedback=source.feedback.slice(0,r.scores.length);
    for(let i=1;i<r.scores.length;i++)Object.assign(moves[i-1],source.moves[i-1]);
  }
  start=fen;log=moves;game=replay;index=log.length;
  reviewTab('table');
  jump(at);
  runPass(r);
}
// One worker walks the game independently of interactive analysis and playback.
function runPass(r){
  if(r!==reviewState||r.scores.length===r.fens.length)return;
  const i=r.scores.length,fen=r.fens[i],g=new Chess(fen);
  function commit(rows){
    if(reviewState!==r)return;
    r.scores.push(rows);
    if(i)evaluateMove(r,i);
    if(i===index&&!lines.length)analysisView();
    renderReview(false);
    setTimeout(()=>runPass(r),0);
  }
  if(r.ends[i]){
    const mate=g.isCheckmate();
    commit([{cp:mate?-10000:0,mate:mate?0:null,pv:[]}]);
    return;
  }
  batchEngine??=new Engine(()=>{});
  let rows=[];
  batchEngine.search(fen,10,true,updates=>{rows=updates},()=>{
    if(!rows.length){
      if(batchEngine.sf){
        batchEngine.fallback();
        runPass(r);
      }else $('#progress').textContent='Review paused';
      return;
    }
    commit(rows);
  },r.moves.slice(0,i).map(m=>m.hash),260,10);
}
function stopPlayback(){
  clearInterval(playback);playback=null;$('#auto').textContent='▶ Auto-play';
}
function seek(n,automatic=false){
  if(!automatic)stopPlayback();
  const pos=Math.max(0,Math.min(n,log.length));
  if(reviewState.retry&&pos!==reviewState.retry-1)reviewState.retry=null;
  jump(pos);
  if(pos===log.length)stopPlayback();
}
function decorate(){
  $('#board .medal')?.remove();
  const m=log[index-1];
  if(m?.grade)cell(m.to).insertAdjacentHTML('beforeend',medal(m.grade));
}
function graph(r){
  const svg=$('#graph'),x=i=>6+388*i/Math.max(1,log.length);
  const pts=r.scores.map(([s],i)=>{
    const cp=s.cp*(r.fens[i].split(' ')[1]==='w'?1:-1);
    return x(i)+','+(41-36*Math.tanh(cp/420));
  });
  svg.setAttribute('aria-valuemax',log.length);
  svg.setAttribute('aria-valuenow',index);
  svg.innerHTML='<path d="M0 41H400" stroke="var(--dim)" stroke-dasharray="4 4" opacity=".45"/>'+
    (pts.length?'<polygon points="6,41 '+pts.join(' ')+' '+x(pts.length-1)+',41" fill="var(--accent)" opacity=".16"/><polyline points="'+pts.join(' ')+'" stroke="var(--accent)" fill="none" stroke-width="2.2" stroke-linejoin="round"/>':'')+
    '<path d="M'+x(index)+' 0v82" stroke="var(--text)" opacity=".65"/>'+
    (pts[index]?'<circle cx="'+x(index)+'" cy="'+pts[index].split(',')[1]+'" r="4" fill="var(--text)"/>':'');
  const s=r.scores[index]?.[0];
  $('#ply').textContent=(s?scoreText(s,game.turn())+'   ·   ':'')+index+' / '+log.length;
}
function statistics(r){
  const groups=['w','b'].map(c=>log.filter(m=>m.color===c&&m.grade));
  function accuracy(moves){
    if(!moves.length)return '—';
    const mean=moves.reduce((s,m)=>s+m.drop,0)/moves.length;
    return (100*Math.exp(-5*mean)).toFixed(1)+'%';
  }
  const row=(name,fn)=>'<div>'+name+groups.map(ms=>'<b>'+fn(ms)+'</b>').join('')+'</div>';
  $('#stats').innerHTML='<div><span>Estimated accuracy</span><b>White</b><b>Black</b></div>'+
    row('<span>Accuracy</span>',accuracy)+Object.keys(grades).map(name=>
      row('<span>'+medal(name)+name+'</span>',ms=>ms.filter(m=>m.grade===name).length)).join('')+
    '<p>Based on average win probability lost per move. Estimates update during review.</p>';
}
function scrollTable(){
  const el=$('#table .current'),pane=$('#table');
  if(el&&!pane.hidden)pane.scrollTop+=el.getBoundingClientRect().top-pane.getBoundingClientRect().top-pane.clientHeight/2;
}
function moveTable(scroll){
  const pane=$('#table'),first=Number(start.split(' ')[5])*2+(start.split(' ')[1]==='b'?1:0);
  let html='';
  for(let i=0;i<log.length;i++){
    const n=first+i,m=log[i];
    if(!i||n%2===0)html+='<div><small>'+Math.floor(n/2)+'.</small>'+(n%2?'<span>…</span>':'');
    html+='<button data-ply="'+(i+1)+'" class="'+(i+1===index?'current':'')+'">'+m.san+(m.grade?medal(m.grade):'')+'</button>';
    if(n%2||i===log.length-1)html+='</div>';
  }
  pane.innerHTML=html||'<p>Play a move on the board or import a game.</p>';
  if(scroll)scrollTable();
}
function renderReview(scroll){
  const r=reviewState,m=log[index-1],data=r.retry?null:r.feedback[index],done=r.scores.length===r.fens.length;
  $('#progress').textContent=done?'Review complete':'Analyzing '+r.scores.length+' / '+r.fens.length;
  $('#verdict').textContent=r.retry?'Try another move':data?m.san+' · '+(m.grade==='Best'?'Best Move':m.grade):m?'Analyzing '+m.san:'Starting position';
  coach.display(data||{local:r.retry?'Play your alternative on the board.':m?'The engine is checking this move locally.':log.length?'Step through the moves or select a point on the graph.':'Paste a PGN or FEN below, or play on the board to start.'});
  $('#retry').disabled=!m||!!r.retry;
  $('#bestLine').disabled=!data?.bestLine.length;
  $('#returnLine').hidden=!r.parent&&!r.retry;
  $('#first').disabled=$('#back').disabled=!index;
  $('#last').disabled=$('#forward').disabled=index===log.length;
  $('#auto').disabled=!log.length;
  decorate();graph(r);statistics(r);moveTable(scroll);
}
function reviewMove(sequence,dragged=false){
  const r=reviewState,variation=log.slice(0,index).map(m=>m.lan);
  const test=new Chess(game.fen());
  let last;
  for(const lan of sequence){
    if(test.isGameOver())break;
    last=test.move(lan);variation.push(lan);
  }
  if(!last)return;
  const parent=r.parent||{...r,at:r.retry||index};
  loadReview(r.saved,start,variation,variation.length,parent,r);
  if(!dragged)slide(last.from,last.to);
  playSound(last,result);
}
$('#openReview').onclick=()=>reviewState?exitReview():openReview();
$('#rotate').onclick=()=>flip();
$('#first').onclick=()=>seek(0);
$('#back').onclick=()=>seek(index-1);
$('#forward').onclick=()=>seek(index+1);
$('#last').onclick=()=>seek(log.length);
$('#auto').onclick=()=>{
  if(playback)return stopPlayback();
  if(index===log.length)seek(0);
  $('#auto').textContent='Ⅱ Pause';
  playback=setInterval(()=>seek(index+1,true),1500);
};
$('#graph').onclick=e=>{
  const box=e.currentTarget.getBoundingClientRect();
  seek(Math.round(((e.clientX-box.left)/box.width*400-6)/388*log.length));
};
$('#table').onclick=e=>{
  const b=e.target.closest('[data-ply]');
  if(b)seek(Number(b.dataset.ply));
};
$('#bestLine').onclick=()=>{
  const r=reviewState,at=index,seq=r.scores[at-1][0].pv.slice(0,10);
  const moves=log.slice(0,at-1).map(m=>m.lan).concat(seq);
  loadReview(r.saved,start,moves,at,r.parent||{...r,at});
  if(index<log.length)$('#auto').click();
};
$('#retry').onclick=()=>{
  reviewState.retry=index;
  seek(index-1);
};
$('#returnLine').onclick=()=>{
  const r=reviewState.parent;
  if(!r){const pos=reviewState.retry;reviewState.retry=null;seek(pos);return}
  loadReview(r.saved,r.fens[0],r.moves.map(m=>m.lan),r.at,null,r);
};
$('#showThree').onchange=e=>{prefs.multi=e.target.checked;analysisView();save()};
document.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>reviewTab(b.dataset.review));
$('#runReview').onclick=()=>{
  const text=$('#notationInput').value.trim();
  try{
    if(!text)throw Error();
    const g=new Chess();
    if(/^([prnbqkPRNBQK1-8]+\/){7}/.test(text))g.load(text);
    else g.loadPgn(text);
    const moves=g.history({verbose:true});
    loadReview(reviewState.saved,moves[0]?.before||g.fen(),moves.map(m=>m.lan),moves.length,null,null,g.getHeaders());
    $('#importError').textContent='';
  }catch{$('#importError').textContent='Check the FEN or PGN and try again.'}
};


