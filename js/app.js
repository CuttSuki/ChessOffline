const defaults={mode:'ai',side:'w',level:5,board:'blue',light:false,sound:true,multi:false,live:false};
let prefs={...defaults},game=new Chess(),start=game.fen(),log=[],index=0,flipped=false;
let result='',lines=[],hinting=false,busy=false,paused=false,headers={},pending,paint,notice;
const names={ai:'Play vs AI',local:'Local 2-Player',study:'Analysis Mode'};
const colors={w:'White',b:'Black'};
const engine=new Engine(s=>$('#engine').textContent=s);
const dialog=$('#dialog');
function save(){
  const state=reviewState?{...reviewState.saved,prefs:{...reviewState.saved.prefs,light:prefs.light,sound:prefs.sound,multi:prefs.multi}}:{prefs,start,log,index,flipped,headers,paused};
  try{localStorage.setItem('tempo.v1',JSON.stringify(state))}
  catch{toast('Could not save in this browser')}
}
function restore(){
  try{
    const data=JSON.parse(localStorage.getItem('tempo.v1'));
    if(!data)return;
    const g=new Chess(data.start);
    for(const m of data.log){
      const step=g.move(m.lan);
      m.after=step.after;
      if(m.grade && !m.classification)m.classification=m.grade.toLowerCase();
    }
    for(let i=data.log.length;i>data.index;i--)g.undo();
    game=g;
    ({start,log,index,flipped,headers,paused}=data);
    Object.assign(prefs,data.prefs);
  }catch{toast('Could not restore previous game')}
}
function toast(text){
  $('#toast').textContent=text;$('#toast').hidden=false;
  clearTimeout(notice);notice=setTimeout(()=>$('#toast').hidden=true,2300);
}
function tab(id){
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));
  document.querySelectorAll('.pane').forEach(el=>el.hidden=el.id!==id);
  if(id==='moves')scrollLog();
}
function settings(){
  document.body.className=prefs.board+(prefs.light?' light':'');
  $('#theme').innerHTML=icon(prefs.light?'moon':'sun');
  $('#audio').innerHTML=icon(prefs.sound?'audio':'mute');
  $('#audio').title=prefs.sound?'Mute sound':'Enable sound';
  for(const key of ['sound','live','multi'])$('#'+key).checked=prefs[key];
  document.querySelectorAll('[data-board]').forEach(b=>b.classList.toggle('active',b.dataset.board===prefs.board));
  $('#mode b').textContent=names[prefs.mode];
  $('#mode i').innerHTML=icon({ai:'game',local:'user',study:'chart'}[prefs.mode]);
  $('#difficulty').hidden=prefs.mode!=='ai';
  $('#difficulty label').textContent='Level '+prefs.level+({1:' · Beginner',10:' · Maximum'}[prefs.level]||'');
  $('#difficulty span').textContent='~'+levels[prefs.level-1][0]+' Elo';
  $('#level').value=prefs.level;
  $('#level').style.setProperty('--percent',(prefs.level-1)/9*100+'%');
}
function outcome(){
  if(game.isCheckmate())return (game.turn()==='w'?'Black':'White')+' wins by checkmate';
  if(game.isStalemate())return 'Draw by stalemate';
  if(game.isThreefoldRepetition())return 'Draw by repetition';
  if(game.isDrawByFiftyMoves())return 'Draw by 50-move rule';
  if(game.isInsufficientMaterial())return 'Draw by insufficient material';
  return '';
}
const aiTurn=()=>prefs.mode==='ai'&&prefs.side!==game.turn()&&!paused&&!result;
const locked=()=>!!result||aiTurn()||dialog.open||$('#coachDrawer').open;
function players(){
  for(const color of ['w','b']){
    const bot=prefs.mode==='ai'&&prefs.side!==color,active=game.turn()===color;
    const name=prefs.mode==='ai'?(bot?'Computer':'You'):colors[color];
    const taken=log.slice(0,index).filter(m=>m.color===color&&m.captured).map(m=>piece(m.captured,color==='w'?'b':'w')).join('');
    const status=result|| (game.inCheck()?'Check':bot?'Thinking…':prefs.mode==='ai'?'Your turn':colors[color]+' to move');
    $(color===(flipped?'w':'b')?'#top':'#bottom').innerHTML=
      `<div class="avatar ${bot?'bot':''}">${icon(bot?'bot':'user')}</div><div><b>${name}</b>${prefs.mode==='ai'?'<small class="'+(color==='b'?'black':'')+'">'+colors[color]+(bot?' · Level '+prefs.level:'')+'</small>':''}</div><div class="captures">${taken}</div>${active?'<span class="status">'+status+'</span>':''}`;
  }
}
function badge(m){
  if(!m?.grade)return '';
  return `<mark class="${m.classification==='blunder'?'bad':m.loss>=analysisConfig.INACCURACY_CP?'warn':''}" title="${m.loss} cp loss">${m.grade}</mark>`;
}
function scrollLog(){
  const cur=$('#history .current'),pane=$('#moves');
  if(cur)pane.scrollTop+=cur.getBoundingClientRect().top-pane.getBoundingClientRect().top-pane.clientHeight/2;
  else pane.scrollTop=0;
}
function historyView(){
  $('#empty').hidden=!!log.length;
  let html='';
  const first=Number(start.split(' ')[5])*2+(start.split(' ')[1]==='b'?1:0);
  for(let i=0;i<log.length;i++){
    const n=first+i,m=log[i];
    if(i===0||n%2===0)html+='<div><span>'+Math.floor(n/2)+'.</span>'+(n%2?'<span>…</span>':'');
    html+='<button data-index="'+(i+1)+'" class="'+(i+1===index?'current':'')+'">'+m.san+badge(m)+'</button>';
    if(n%2||i===log.length-1)html+='</div>';
  }
  $('#history').innerHTML=html;
  scrollLog();
  const m=log[index-1];
  $('#quality').innerHTML=m?.grade?m.san+' '+badge(m)+' · '+m.loss+' cp loss':'';
  $('#undo').disabled=!index||(prefs.mode==='ai'&&index===1&&log[0].color!==prefs.side&&!paused);
  $('#redo').disabled=index>=log.length;
}
function record(m){return {after:m.after,from:m.from,to:m.to,lan:m.lan,san:m.san,color:m.color,captured:m.captured,hash:game.hash()}}
const liveScores=new WeakMap();
function grade(m,before,after){
  if(!before||!after)return;
  const first=log.indexOf(m);
  if(first<0)return;
  liveScores.set(m,{choices:[before],reply:after});
  // A queued score can arrive after the next live search. Refresh its dependents.
  for(let i=first;i<log.length;i++){
    const move=log[i],scores=liveScores.get(move);
    if(!scores)break;
    Object.assign(move,analyzeMove({move,...scores,opening:detector.at(log,i+1),previous:log[i-1]}));
  }
}
// Short independent searches fill gaps when play outruns the live panel.
let reviewer,reviewQueue=Promise.resolve(),outstanding;
function reviewPosition(fen){
  reviewer??=new Engine(()=>{});
  return new Promise(resolve=>{
    let first;
    reviewer.search(fen,10,true,updates=>first=updates[0],()=>resolve(first),[],360);
  });
}
function queueGrade(item){
  reviewQueue=reviewQueue.then(async()=>{
    const {m,before,after,prev,terminal}=item;
    if(m.bestEval!=null||!log.includes(m))return;
    const baseline=prev||await reviewPosition(before);
    const reply=terminal||await reviewPosition(after);
    if(m.bestEval==null&&log.includes(m)){
      grade(m,baseline,reply);
      historyView();save();
    }
  });
}
function play(lan,dragged=false){
  if(reviewState)return reviewMove([lan],dragged);
  const prev=prefs.live?lines[0]:null;
  const m=game.move(lan);
  log.length=index;
  log.push(record(m));index++;
  paused=false;
  refresh(dragged?null:m,prev);
  if(prefs.live&&log[index-1].bestEval==null){
    outstanding={m:log[index-1],prev,before:m.before,after:m.after,terminal:result?lines[0]:null};
    if(!prev){queueGrade(outstanding);outstanding=null}
  }
  playSound(m,result);
  if(result)modal(result,'<button class="primary" id="again">New Game</button><button id="review">Review board</button>',()=>{
    $('#again').onclick=newGame;
    $('#review').onclick=()=>{dialog.close();openReview()};
  });
}
function attempt(from,to,dragged){
  if(locked())return;
  if(game.get(from).type==='p'&&/[18]/.test(to)){
    modal('Promote pawn','<div class="row">'+['q','r','b','n'].map((p,i)=>'<button aria-label="'+['Queen','Rook','Bishop','Knight'][i]+'" data-promote="'+p+'">'+piece(p,game.turn())+'</button>').join('')+'</div>',()=>{
      dialog.querySelectorAll('[data-promote]').forEach(b=>b.onclick=()=>{dialog.close();play(from+to+b.dataset.promote,dragged)});
    });
  }else play(from+to,dragged);
}
function jump(to,review=false){
  while(index>to){game.undo();index--}
  while(index<to){game.move(log[index].lan);index++}
  paused=review&&prefs.mode==='ai'&&index<log.length;
  refresh();
}
function undo(){
  if(reviewState)return seek(index-1);
  if($('#undo').disabled)return;
  const pair=prefs.mode==='ai'&&!paused&&index>1&&log[index-1].color!==prefs.side;
  jump(index-(pair?2:1),paused);
}
function redo(){
  if(reviewState)return seek(index+1);
  if(index===log.length)return;
  const pair=prefs.mode==='ai'&&!paused&&log[index].color===prefs.side&&index+1<log.length;
  jump(index+(pair?2:1),paused);
}
function score(line){
  const sign=game.turn()==='w'?1:-1;
  if(line.mate!=null)return (line.mate*sign<0?'-':'')+'M'+Math.abs(line.mate);
  const v=sign*line.cp/100;
  return (v>0?'+':'')+v.toFixed(1);
}
function analysisView(){
  const visible=lines.length?lines:(reviewState?.scores[index]||[]);
  const meter=$('#meter'),first=visible[0];
  meter.hidden=!prefs.live;
  meter.classList.toggle('reverse',flipped);
  const cp=first?first.cp*(game.turn()==='w'?1:-1):0;
  $('#meter div').style.height=(50+47*Math.tanh(cp/500))+'%';
  $('#meter strong').textContent=first?score(first):'0.0';
  $('#meter strong').style.color=cp< -300?'white':'#20242a';
  arrows(!result&&(prefs.live||hinting)&&!reviewState?.retry?visible:[]);
  if(!prefs.live||!first||result){
    $('#lines').innerHTML='<p>'+(result||(!prefs.live?'Turn on live analysis to see the top three lines.':'Evaluating position…'))+'</p>';
    return;
  }
  $('#lines').innerHTML=visible.map((line,i)=>{
    const g=new Chess(game.fen());
    let html='<article><b>'+score(line)+'</b><small>Depth '+line.depth+(line.nps?' · '+line.nps.toLocaleString()+' nps':'')+'</small><div>';
    for(const [j,lan] of line.pv.slice(0,10).entries()){
      try{
        const n=g.turn()==='w'?g.moveNumber()+'. ':j===0?g.moveNumber()+'… ':'';
        const m=g.move(lan);
        html+='<button data-sequence="'+line.pv.slice(0,j+1).join(' ')+'">'+n+m.san+'</button>';
      }catch{break}
    }
    return html+'</div></article>';
  }).join('');
}
let openingLog,detector;
function applyOpening(move,state){
  Object.assign(move,openingInfo(state));
  if(state.inBook)Object.assign(move,{classification:'book',grade:'Book',loss:0,drop:0});
}
function updateOpening(){
  if(openingLog!==log){
    openingLog=log;
    detector=reviewState?.detector??new OpeningDetector(start,headers.Variant);
    if(!reviewState)for(let ply=1;ply<=log.length;ply++)applyOpening(log[ply-1],detector.at(log,ply));
  }
  const state=detector.at(log,index);
  if(index && !reviewState)applyOpening(log[index-1],state);
  if(window.tempoOpening===state)return;
  const panel=$('#opening'),anchor=$(reviewState?'#coachCard':'main>aside nav');
  if(panel.nextElementSibling!==anchor)anchor.before(panel);
  const name=line=>line ? [line.family,line.variation].filter(Boolean).join(': ') : '—';
  const title=state.shared ? state.shared.code+' · '+name(state.shared)
    : state.status==='custom'?'Custom / Unrecognized':'No opening identified';
  const d=state.departure;
  const status=d?'Out of book at '+Math.ceil(d.ply/2)+(d.side==='w'?'. ':'… ')+d.san
    : state.status==='in-book'?'In book':'';
  panel.querySelector('summary').textContent=[status,title].filter(Boolean).join(' · ');
  panel.querySelector('div').textContent='White · '+name(state.w)+'\nBlack · '+name(state.b);
  window.tempoOpening=state;
  window.dispatchEvent(new CustomEvent('tempo:opening',{detail:state}));
}
function refresh(move,prev){
  if(outstanding){
    if(outstanding.m.bestEval==null)queueGrade(outstanding);
    outstanding=null;
  }
  engine.stop();clearTimeout(pending);clearTimeout(paint);
  pending=null;busy=false;hinting=false;lines=[];
  endDrag();selected=null;
  result=outcome();
  settings();players();board(move);updateOpening();historyView();save();
  if(result){
    lines=[{pv:[],cp:game.isCheckmate()?-10000:0,mate:game.isCheckmate()?0:null}];
    if(prev){grade(log[index-1],prev,lines[0]);historyView();save()}
  }
  analysisView();
  $('#hint').disabled=!!result||aiTurn();
  if(reviewState)renderReview(true);
  if(result)return;
  if(prefs.live)analyze(prev);
  else if(aiTurn())computer();
}
function computer(){
  busy=true;
  const earliest=performance.now()+360;
  engine.search(game.fen(),prefs.level,false,()=>{},best=>{
    if(!best)best=game.moves({verbose:true})[0]?.lan;
    pending=setTimeout(()=>{
      if(aiTurn()&&best)play(best);
    },Math.max(0,earliest-performance.now()));
  },log.slice(0,index).map(m=>m.hash));
}
function analyze(prev){
  busy=true;
  let drawScheduled=false;
  function finish(){
    clearTimeout(paint);
    busy=false;
    if(prev&&lines[0]){grade(log[index-1],prev,lines[0]);historyView();save()}
    analysisView();
    if(aiTurn())computer();
  }
  engine.search(game.fen(),10,true,updates=>{
    lines=updates;
    if(!drawScheduled){
      drawScheduled=true;
      paint=setTimeout(()=>{drawScheduled=false;analysisView()},90);
    }
    if(prev&&lines[0]?.depth>=(engine.sf?8:2)&&log[index-1].bestEval==null){
      grade(log[index-1],prev,lines[0]);historyView();save();
    }
    if(aiTurn()&&lines[0]?.depth>=9){
      engine.stop();finish();
    }
  },finish,log.slice(0,index).map(m=>m.hash),aiTurn()?550:3000);
}
function hint(){
  if(locked())return;
  hinting=true;
  if(lines.length)arrows(lines);
  else if(!busy)analyze();
}
function toggleAnalysis(){
  if(reviewState){
    prefs.live=!prefs.live;
    reviewTab('variations');refresh();return;
  }
  prefs.live=!prefs.live;
  tab(prefs.live?'analysis':'moves');
  refresh();
}
function flip(){
  flipped=!flipped;endDrag();selected=null;
  players();board();analysisView();save();
  if(reviewState)decorate();
}
function modal(title,contents,bind){
  dialog.innerHTML='<h2>'+title+'</h2><button id="close" aria-label="Close">'+icon('close')+'</button>'+contents;
  $('#close').onclick=()=>dialog.close();
  bind();
  if(!dialog.open)dialog.showModal();
}
function newGame(){
  modal('New Game',`
    <label>Mode<select id="nextMode">${Object.entries(names).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')}</select></label>
    <label>Play as<select id="side"><option value="w">White</option><option value="b">Black</option><option value="random">Random</option></select></label>
    <label>Difficulty<select id="nextLevel">${levels.map(([elo],i)=>'<option value="'+(i+1)+'">Level '+(i+1)+' · ~'+elo+' Elo</option>').join('')}</select></label>
    <button id="begin" class="primary">Start Game</button>`,()=>{
    const mode=$('#nextMode');
    mode.value=prefs.mode;
    $('#side').value=prefs.side;
    $('#nextLevel').value=prefs.level;
    mode.onchange=()=>$('#side').parentElement.hidden=$('#nextLevel').parentElement.hidden=mode.value!=='ai';
    mode.onchange();
    $('#begin').onclick=()=>{
      prefs.mode=mode.value;prefs.live=prefs.mode==='study';
      prefs.level=Number($('#nextLevel').value);
      prefs.side=$('#side').value;
      if(prefs.side==='random')prefs.side=Math.random()<.5?'w':'b';
      flipped=prefs.mode==='ai'&&prefs.side==='b';
      game=new Chess();start=game.fen();log=[];headers={};index=0;paused=false;
      engine.reset=true;
      dialog.close();tab(prefs.live?'analysis':'moves');refresh();
    };
  });
}
function notation(){
  const review=reviewState;
  if(review)stopPlayback();
  modal(review?'Export analysis':'Game notation',`
    <label>Format<select id="format"><option>FEN</option><option>PGN</option><option value="analysis">Annotated PGN</option></select></label>
    <textarea id="text" rows="7" spellcheck="false" aria-label="Game notation"></textarea>
    <div class="row"><button id="copy">Copy</button><button id="download">Download</button></div>
    <p id="formatNote"></p>
    ${review?'':'<p>Paste a position or game above to open it in analysis mode.</p><p id="error" role="alert"></p><button class="primary" id="load">Import</button>'}`,()=>{
    const fmt=$('#format'),field=$('#text');
    field.readOnly=!!review;
    if(review)fmt.value='analysis';
    fmt.onchange=()=>{
      const annotated=fmt.value==='analysis';
      const moves=review?log:log.slice(0,index);
      field.value=fmt.value==='FEN'?game.fen():gamePgn({start,moves,headers,annotated,
        feedback:review?.feedback,keepResult:!review?.parent && moves.length===log.length});
      $('#copy').textContent='Copy';
      if(!review)$('#error').textContent='';
      let note=review?'Full current line.':'Moves through the current position.';
      if(fmt.value==='FEN')note='Current position only. FEN cannot store analysis.';
      else if(annotated){
        note+=' Includes available analysis from White’s perspective.';
        if(review && review.scores.length<review.fens.length)
          note+=' Review in progress. The preview will refresh when complete.';
      }
      $('#formatNote').textContent=note;
    };
    fmt.onchange();
    $('#copy').onclick=async()=>{
      field.select();
      try{await navigator.clipboard.writeText(field.value);$('#copy').textContent='Copied'}
      catch{$('#copy').textContent=document.execCommand('copy')?'Copied':'Press Ctrl+C'}
    };
    $('#download').onclick=()=>{
      const a=document.createElement('a');
      a.download=fmt.value==='analysis'?'tempo-analysis.pgn':'tempo.'+fmt.value.toLowerCase();
      a.href=URL.createObjectURL(new Blob([field.value],{type:'text/plain'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    };
    if(review)return;
    $('#load').onclick=()=>{
      try{
        const text=field.value.trim(),g=new Chess();
        if(!text)throw Error('Enter a position or a game.');
        if(fmt.value==='FEN')g.load(text);
        else g.loadPgn(text);
        const tags=g.getHeaders(),moves=g.history({verbose:true});
        const initial=moves[0]?.before||g.fen(),replay=new Chess(initial);
        const records=moves.map(m=>{
          replay.move(m.lan);
          return {...record(m),hash:replay.hash()};
        });
        game=replay;start=initial;log=records;index=log.length;headers=tags;
        prefs.mode='study';prefs.live=true;paused=false;engine.reset=true;
        dialog.close();tab('analysis');refresh();
      }catch(e){$('#error').textContent=e.message}
    };
  });
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
document.querySelectorAll('[data-board]').forEach(b=>b.onclick=()=>{prefs.board=b.dataset.board;settings();save()});
$('#level').oninput=e=>{prefs.level=Number(e.target.value);settings();players();save()};
$('#level').onchange=()=>{if(aiTurn())refresh()};
$('#new').onclick=$('#mode').onclick=newGame;
$('#live').onchange=toggleAnalysis;
$('#multi').onchange=()=>{prefs.multi=!prefs.multi;analysisView();save()};
$('#audio').onclick=$('#sound').onchange=()=>{prefs.sound=!prefs.sound;settings();save()};
$('#theme').onclick=()=>{prefs.light=!prefs.light;settings();save()};
$('#flip').onclick=flip;$('#undo').onclick=undo;$('#redo').onclick=redo;
$('#hint').onclick=hint;$('#io').onclick=$('#exportReview').onclick=notation;
$('#history').onclick=e=>{
  const b=e.target.closest('[data-index]');
  if(b)jump(Number(b.dataset.index),true);
};
$('#lines').onclick=e=>{
  const b=e.target.closest('[data-sequence]');
  if(!b||aiTurn())return;
  const seq=b.dataset.sequence.split(' ');
  if(reviewState)return reviewMove(seq);
  if(seq.length===1)return play(seq[0]);
  prefs.mode='study';
  for(const lan of seq){
    if(outcome())break;
    const m=game.move(lan);
    log.length=index;log.push(record(m));index++;
    updateOpening();
    queueGrade({m:log[index-1],before:m.before,after:m.after,terminal:outcome()?{cp:game.isCheckmate()?-10000:0,mate:game.isCheckmate()?0:null}:null});
  }
  refresh();
};
document.addEventListener('keydown',e=>{
  if(dialog.open||$('#coachDrawer').open||e.target.matches('textarea,input:not([type=range])')||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(reviewState&&['ArrowRight','ArrowLeft'].includes(e.key)){
    e.preventDefault();seek(index+(e.key==='ArrowRight'?1:-1));return;
  }
  const action={f:flip,z:undo,a:toggleAnalysis,h:hint}[e.key.toLowerCase()];
  if(action){e.preventDefault();unlock();action()}
});
restore();tab(prefs.live?'analysis':'moves');refresh();

