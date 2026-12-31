const levels = [
  [400,0,1,100], [650,2,2,150], [900,4,3,250], [1150,6,4,400],
  [1400,9,6,600], [1650,12,8,800], [1900,15,10,1000],
  [2150,17,12,1500], [2450,19,15,2000], ['2800+',20,18,3000]
];

// Serialized with the local rules into a blob so file:// needs no script fetch.
function localSearch({data:{fen,depth,time,level,count,history}}) {
  const {Chess,algebraic}=chessRules();
  const g=new Chess(fen), start=performance.now(), deadline=start+time;
  const values={p:100,n:320,b:330,r:500,q:920,k:0};
  const tables={};
  for(const piece in values) {
    tables[piece]=Array.from({length:128},(_,s)=>{
      const x=Math.abs((s&7)-3.5), y=s>>4, center=7-x-Math.abs(y-3.5);
      return Math.round(({p:(6-y)*8+center*4-x*3,n:center*11-34,
        b:center*6-14,r:y===1?22:4-x,q:center*2,k:y===7&&x>=1.5?28:-center*9})[piece]);
    });
  }
  function evaluate(){
    let score=0;
    for(let i=0;i<120;i++){
      if(i&8){i+=7;continue}
      const p=g._board[i];
      if(p) score+=(p.color==='w'?1:-1)*(values[p.type]+tables[p.type][p.color==='w'?i:i^112]);
    }
    return g.turn()==='w'?score:-score;
  }
  const key=m=>algebraic(m.from)+algebraic(m.to)+(m.promotion||'');
  const priority=m=>(values[m.captured]||0)*10+(values[m.promotion]||0)-values[m.piece]/10;
  const sort=moves=>moves.sort((a,b)=>priority(b)-priority(a));
  const path=history.slice(), cache=new Map();
  let nodes=0,iteration=1;
  function search(d,a,b,ply){
    if(++nodes%128===0 && performance.now()>deadline) throw 'timeout';
    const hash=g.hash();
    if(path.includes(hash)&&path.indexOf(hash)!==path.lastIndexOf(hash))return [0,[]];
    const entry=cache.get(hash);
    if(entry && entry.d>=d && entry.ply===ply && g._halfMoves<90) return entry.result;
    const check=g.isCheck();
    const moves=g._moves({legal:false});
    const us=g.turn();
    function legal(m){
      g._makeMove(m);
      const valid=!g._isKingAttacked(us);
      g._undoMove();
      return valid;
    }
    if(!moves.some(legal))return [check?ply-30000:0,[]];
    if(g._halfMoves>=100||g.isInsufficientMaterial())return [0,[]];
    let best=-Infinity, pv=[];
    const original=a;
    if(d<=0&&!check){
      best=evaluate();
      if(best>=b||d<=-5)return [best,[]];
      a=Math.max(a,best);
    }
    if(d< -7)return [evaluate(),[]];
    path.push(hash);
    for(const m of sort(d<=0&&!check?moves.filter(m=>m.captured||m.promotion):moves)){
      g._makeMove(m);
      if(g._isKingAttacked(us)){g._undoMove();continue}
      const [v,line]=search(d-1,-b,-a,ply+1);
      g._undoMove();
      if(-v>best){best=-v;pv=[key(m),...line]}
      a=Math.max(a,best);
      if(a>=b)break;
    }
    path.pop();
    const result=[best,pv];
    if(d>0&&best>original&&best<b&&cache.size<60000)cache.set(hash,{d,ply,result});
    return result;
  }
  let roots=sort(g._moves()), last=[];
  // Guarantee a legal result on slow devices even if quiescence runs over time.
  last=roots.map(m=>{
    g._makeMove(m);
    const cp=-evaluate();
    g._undoMove();
    return {m,value:cp,cp,pv:[key(m)],depth:1};
  }).sort((a,b)=>b.cp-a.cp);
  postMessage({lines:last.slice(0,count)});
  try{
    for(;iteration<=depth;iteration++){
      const lines=[];
      for(const m of roots){
        const floor=lines[count-1]?.value??-Infinity;
        g._makeMove(m);
        const [score,pv]=search(iteration-1,-Infinity,-floor,1);
        g._undoMove();
        const value=-score, mate=Math.abs(value)>29000;
        lines.push({m,value,cp:mate?Math.sign(value)*10000:value,
          mate:mate?Math.sign(value)*Math.ceil((30000-Math.abs(value))/2):null,
          pv:[key(m),...pv],depth:iteration});
        lines.sort((a,b)=>b.value-a.value);
      }
      last=lines;
      roots=lines.map(l=>l.m);
      const nps=Math.round(nodes*1000/Math.max(1,performance.now()-start));
      postMessage({lines:lines.slice(0,count).map(l=>({...l,nps}))});
      if(performance.now()>=deadline)break;
    }
  }catch(e){if(e!=='timeout')throw e}
  const chance=[0,.58,.41,.28,.19,.12,.08,.05,.025,.01,0][level];
  const index=Math.random()<chance?Math.floor(Math.random()*Math.min(last.length,level<4?24:4)):0;
  postMessage({best:last[index]?.pv[0]||null});
}

function parseInfo(line){
  const score=/\bscore\s+(cp|mate)\s+([+-]?\d+)\b/.exec(line);
  const pv=/\bpv\s+((?:[a-h][1-8][a-h][1-8][qrbn]?\b\s*)+)/.exec(line);
  if(!score||!pv||/\b(?:upperbound|lowerbound)\b/.test(line))return;
  const field=name=>Number(line.match(new RegExp('\\b'+name+'\\s+(\\d+)'))?.[1]||0);
  const mate=score[1]==='mate'?Number(score[2]):null;
  return {index:(field('multipv')||1)-1,depth:field('depth'),nps:field('nps'),
    cp:mate===null?Number(score[2]):Math.sign(mate)*10000,mate,pv:pv[1].trim().split(/\s+/)};
}

class Engine {
  constructor(status){
    this.status=status;
    this.blob=URL.createObjectURL(new Blob([chessRules.toString(),'\nonmessage=',localSearch.toString()],{type:'text/javascript'}));
    if(location.protocol==='file:')return this.fallback();
    try{
      const w=this.sf=new Worker('./engine/stockfish-19-lite-single.js');
      w.onerror=e=>{e.preventDefault();this.fallback()};
      w.onmessage=e=>{
        if(w!==this.sf)return;
        for(const s of String(e.data).split(/\r?\n/))this.message(s.trim());
      };
      this.guard(10000);
      w.postMessage('uci');
    }catch{this.fallback()}
  }
  guard(ms){
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>this.fallback(),ms);
  }
  fallback(){
    clearTimeout(this.timer);
    this.sf?.terminate();
    this.sf=null;
    this.ready=true;
    this.active=null;
    this.status('Built-in JS Engine');
    this.run();
  }
  message(s){
    if(s==='uciok'){
      this.sf.postMessage('ucinewgame');
      this.sf.postMessage('isready');
    }else if(s==='readyok'){
      clearTimeout(this.timer);
      this.ready=true;
      this.status('Stockfish (Local Worker)');
      this.run();
    }else if(s.startsWith('bestmove')){
      clearTimeout(this.timer);
      const job=this.active;
      this.active=null;
      if(job&&job===this.job){
        this.job=null;
        const move=s.split(/\s+/)[1];
        job.done(/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)?move:null);
      }
      this.run();
    }else if(s.startsWith('info ')&&this.active&&this.active===this.job){
      const info=parseInfo(s);
      if(info&&info.index<this.job.count){
        this.job.lines[info.index]=info;
        this.job.update(this.job.lines.filter(Boolean));
      }
    }
  }
  stop(){
    this.job=null;
    if(this.local){this.local.terminate();this.local=null;this.active=null}
    if(this.sf&&this.active&&!this.active.stopped){
      this.active.stopped=true;
      this.sf.postMessage('stop');
      this.guard(2000);
    }
  }
  search(fen,level,analysis,update,done,history=[],limit=3000,analysisDepth=18){
    this.stop();
    const [,skill,depth,time]=analysis?[0,20,analysisDepth,limit]:levels[level-1];
    this.job={fen,level:analysis?10:level,skill,depth,time,count:analysis?3:1,lines:[],update,done,history};
    this.run();
  }
  run(){
    if(!this.ready||this.active||!this.job)return;
    const j=this.active=this.job;
    if(this.sf){
      if(this.reset){this.sf.postMessage('ucinewgame');this.reset=false}
      for(const cmd of ['setoption name Skill Level value '+j.skill,
        'setoption name MultiPV value '+j.count,'position fen '+j.fen,
        'go depth '+j.depth+' movetime '+j.time])this.sf.postMessage(cmd);
      this.guard(j.time+4000);
    }else{
      const w=this.local=new Worker(this.blob);
      w.onmessage=({data})=>{
        if(this.job!==j)return;
        if(data.lines)j.update(data.lines);
        else{
          this.job=this.active=this.local=null;
          w.terminate();
          j.done(data.best);
        }
      };
      const {update,done,...params}=j;
      w.postMessage(params);
    }
  }
}
