const $=s=>document.querySelector(s);
const icons={
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon:'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10',
  audio:'M11 4L5 9H2v6h3l6 5z M15 8q4 4 0 8m3-11q7 7 0 14',
  mute:'M11 4L5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6',
  list:'M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13',
  chart:'M3 20h18M6 16v-5m6 5V4m6 12V8',
  settings:'M10 2h4l.7 2.6 2.2 1.3 2.6-.7 2 3.5-1.9 2v2.6l1.9 2-2 3.5-2.6-.7-2.2 1.3L14 22h-4l-.7-2.6-2.2-1.3-2.6.7-2-3.5 1.9-2v-2.6l-1.9-2 2-3.5 2.6.7 2.2-1.3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  undo:'M9 4L3 10l6 6M3 10h12a6 6 0 0 1 0 12',
  redo:'M15 4l6 6-6 6m6-6H9a6 6 0 0 0 0 12',
  flip:'M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6m6 5a9 9 0 0 1-16 4l-2-3m0 6v-6h6',
  hint:'M9 18c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zm1 4h4',
  plus:'M12 4v16M4 12h16',down:'M6 9l6 6 6-6',close:'M6 6l12 12M6 18L18 6',
  game:'M8 5h8q4 0 5 6l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-6 5-6zM6 11h4M8 9v4m7-1h.2m2-2h.2',
  bot:'M12 7V3H9M2 12v4m20-4v4M7 7h10q3 0 3 3v7q0 3-3 3H7q-3 0-3-3v-7q0-3 3-3zM9 12v3m6-3v3',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21q0-7 8-7t8 7',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 5h6'
};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));

// Silhouettes, then contrasting engraved details.
const shapes={
 p:['M10 42v-3q0-5 8-8l2-8q-7-1-5-5h3a8 8 0 1 1 12 0h3q2 4-5 5l2 8q8 3 8 8v3z','M18 18h12M20 23h8M18 31h12M11 38h26'],
 r:['M7 42v-5l5-4 2-13-5-5V6h7v5h5V6h6v5h5V6h7v9l-5 5 2 13 5 4v5z','M10 15h28M14 20h20M12 33h24M8 37h32'],
 n:['M7 42l2-6c3-8 14-7 16-19l-6 6-5 1-5 5-5-4 3-8 7-8-1-6 6 4 5-4 1 5q17 4 15 29l2 5z','M10 36h29M25 9q11 8 9 23M8 23l1-1M15 15l3-2-1 2z'],
 b:['M6 42q1-6 10-8l2-4q-7-4-5-11 1-4 9-11a3 3 0 1 1 4 0q8 7 9 11 2 7-5 11l2 4q9 2 10 8z','M18 30h12M16 34h16M14 26q10-3 20 0M24 18l6-6M9 39h30'],
 q:['M8 42l2-6 4-4L5 12l11 10-2-14 7 13 3-16 3 16 7-13-2 14 11-10-9 20 4 4 2 6z','M14 32q10-4 20 0M12 28q12-4 24 0M10 36q14-4 28 0M10 39h28'],
 k:['M9 42l1-10C-3 16 12 10 20 19q-5-9 4-9t4 9c8-9 23-3 10 13l1 10z','M10 32q14-6 28 0M10 36q14-6 28 0M10 40q14-6 28 0M20 19l4 9 4-9M14 27Q6 15 17 21m14 0q11-6 3 6']
};
function piece(type,color){
  const [body,detail]=shapes[type],white=color==='w';
  const orbs=type==='q'?[[5,12],[14,8],[24,5],[34,8],[43,12]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.5"/>').join(''):'';
  return `<svg class="piece" viewBox="0 0 48 48" fill="${white?'#fffefa':'#222631'}" stroke="#11151d" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    ${type==='k'?'<path stroke-width="3" d="M24 2v9M20 5h8"/>':''}
    <path d="${body}"/>${orbs}<path fill="none" stroke="${white?'#171b23':'#e0e6ed'}" stroke-width="${white?1.7:1.3}" d="${detail}"/></svg>`;
}
function point(square){
  const x=square.charCodeAt(0)-97,y=8-Number(square[1]);
  return flipped?[7-x,7-y]:[x,y];
}
function arrows(lines){
  $('#arrows').innerHTML=lines.slice(0,prefs.multi?3:1).map(({pv},i)=>{
    const [x,y]=point(pv[0]),[u,v]=point(pv[0].slice(2));
    const len=Math.hypot(u-x,v-y)*100-17;
    return `<path transform="translate(${x*100+50} ${y*100+50}) rotate(${Math.atan2(v-y,u-x)*180/Math.PI})" fill="${['#17bd73','#2979ff','#586077'][i]}" opacity="${i?.56:.86}" d="M0 -8H${len-36}v-16l36 24-36 24V8H0a8 8 0 0 1 0-16"/>`;
  }).reverse().join('');
}
function board(move){
  const last=log[index-1],check=game.inCheck(),cells=[];
  for(let i=0;i<64;i++){
    const j=flipped?63-i:i, file='abcdefgh'[j%8], rank=8-(j>>3), sq=file+rank, p=game.get(sq);
    const cls=['sq',((j%8+(j>>3))%2?'dark':''),p?'occupied':'',
      last&&[last.from,last.to].includes(sq)?'last':'',
      check&&p?.type==='k'&&p.color===game.turn()?'check':''].join(' ');
    cells.push(`<button data-sq="${sq}" aria-label="${sq} ${p?p.color+p.type:''}" class="${cls}">${i%8?'':'<small>'+rank+'</small>'}${i<56?'':'<em>'+file+'</em>'}${p?piece(p.type,p.color):''}</button>`);
  }
  $('#board').innerHTML=cells.join('');
  if(move){
    slide(move.from,move.to);
    if(move.flags.includes('k'))slide('h'+move.from[1],'f'+move.from[1]);
    if(move.flags.includes('q'))slide('a'+move.from[1],'d'+move.from[1]);
  }
}
const cell=s=>$('[data-sq="'+s+'"]');
function slide(from,to){
  const [x,y]=point(from),[u,v]=point(to);
  cell(to).querySelector('svg')?.animate([{transform:'translate('+(x-u)*107.53+'%,'+(y-v)*107.53+'%)'},{transform:'none'}],{duration:175,easing:'ease-out'});
}
let selected,drag;
function select(sq){
  document.querySelectorAll('.selected,.legal').forEach(el=>el.classList.remove('selected','legal'));
  selected=sq;
  if(sq){
    cell(sq).classList.add('selected');
    for(const m of game.moves({square:sq,verbose:true}))cell(m.to).classList.add('legal');
  }
}
function endDrag(){
  if(drag){drag.ghost?.remove();drag.source.style.opacity='';drag=null}
}
$('#board').onpointerdown=e=>{
  if(e.button||locked())return;
  const target=e.target.closest('.sq'), sq=target?.dataset.sq;
  if(!sq)return;
  if(target.classList.contains('legal'))return attempt(selected,sq);
  if(game.get(sq)?.color!==game.turn())return select(null);
  drag={sq,x:e.clientX,y:e.clientY,source:target.querySelector('svg'),again:selected===sq};
  $('#board').setPointerCapture(e.pointerId);
  select(sq);
};
$('#board').onpointermove=e=>{
  if(!drag)return;
  if(!drag.ghost){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
    drag.ghost=drag.source.cloneNode(true);
    const size=cell(drag.sq).offsetWidth;
    drag.ghost.style.cssText='position:fixed;z-index:10;transform:translate(-50%,-50%);width:'+size+'px;height:'+size+'px';
    document.body.append(drag.ghost);
    drag.source.style.opacity='.2';
  }
  drag.ghost.style.left=e.clientX+'px';
  drag.ghost.style.top=e.clientY+'px';
};
$('#board').onpointercancel=endDrag;
$('#board').onpointerup=e=>{
  if(!drag)return;
  const {sq,ghost,again}=drag;
  const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('.legal')?.dataset.sq;
  endDrag();
  if(ghost&&dest)attempt(sq,dest,true);
  else if(again&&!ghost)select(null);
};
let ctx;
function unlock(){
  if(prefs.sound&&window.AudioContext){
    ctx??=new AudioContext();
    if(ctx.state==='suspended')ctx.resume();
  }
}
document.addEventListener('pointerdown',unlock);
function playSound(m,over){
  if(!ctx||!prefs.sound)return;
  const tones=over?[490,370,245]:game.inCheck()?[680,810]:/[kq]/.test(m.flags)?[350,310]:m.captured?[195,145]:[355];
  tones.forEach((freq,i)=>{
    const t=ctx.currentTime+i*(over?.14:.075),osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='triangle';
    osc.frequency.setValueAtTime(freq,t);
    osc.frequency.exponentialRampToValueAtTime(freq*.46,t+.07);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(.2,t+.003);
    gain.gain.exponentialRampToValueAtTime(.0001,t+(over?.25:.09));
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);osc.stop(t+.26);
  });
}
