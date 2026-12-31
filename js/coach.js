// Gemini is optional. No requests are made by page load, navigation or grading.
const coach=(()=>{
  const endpoint='https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent';
  const read=k=>{try{return localStorage.getItem('tempo.coach.'+k)}catch{return null}};
  const write=(k,v)=>{
    try{
      if(v)localStorage.setItem('tempo.coach.'+k,v);
      else localStorage.removeItem('tempo.coach.'+k);
      return true;
    }catch{return false}
  };
  let key=read('key')||'', enabled=read('enabled')==='1', failed=false, request=null, current=null;
  const cacheKey=data=>'move.v2.'+data.previousFen+' '+data.uci;
  const available=()=>enabled&&key&&navigator.onLine;
  function status(){
    const online=available()&&!failed;
    document.querySelectorAll('.connection').forEach(el=>{
      el.textContent=!key?'Coach: No API Key':online?'Coach: Online (Gemini 2.5 Flash-Lite)':'Coach: Offline — Analysis Only';
      el.classList.toggle('online',!!online);
    });
  }
  function cancel(){
    request?.abort();
    request=null;
  }
  function display(data){
    if(data!==current){cancel();current=data}
    status();
    const cached=available()&&data?.uci&&read(cacheKey(data));
    $('#advice').textContent=cached||data?.local||'';
    $('#explain').disabled=!data?.uci||!!request||!available()||!!cached;
    $('#explain').textContent=request?'Explaining…':cached?'Cached ✓':'Explain Move';
    $('#explain').title=available()?'':'Enable Gemini and add a key in Coach settings';
  }
  function prompt(data){
    const {local,...position}=data;
    return {
      systemInstruction:{parts:[{text:`Teach the chess idea behind this move in 2–3 short encouraging sentences.
Use boardFacts and the two positions to name the piece, square or line that changed and explain the practical consequence.
For a weak move, show what the opponent can do and how the alternative addresses the problem.
For a strong move, show the threat it creates, prevents, or the concrete improvement it makes.
Never cite an engine, move ranking, evaluation, probability or classification as a reason. Avoid generic praise.
Use only the supplied legal moves in exact SAN. Distinguish possible continuations from forced moves. Plain text only.`}]},
      contents:[{role:'user',parts:[{text:JSON.stringify(position)}]}],
      generationConfig:{temperature:0.2,maxOutputTokens:220}
    };
  }
  async function explain(){
    const data=current;
    if(!available()||!data?.uci||request||read(cacheKey(data)))return;
    const controller=request=new AbortController();
    display(data);
    const timeout=setTimeout(()=>controller.abort(),8000);
    try{
      const res=await fetch(endpoint,{method:'POST',signal:controller.signal,redirect:'error',
        headers:{'Content-Type':'application/json','x-goog-api-key':key},
        body:JSON.stringify(prompt(data))});
      if(!res.ok)throw Error();
      const candidate=(await res.json()).candidates?.[0];
      const text=candidate?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join(' ').trim();
      if(!text||text.length>800||candidate.finishReason==='MAX_TOKENS')throw Error();
      if(/\b(engine|stockfish|centipawns?|evaluation|top choice|computer recommends)\b/i.test(text))return;
      // Square names are useful even when they aren't pawn moves.
      const allowed=[data.san,...data.bestLine,...data.replyLine].map(s=>s.replace(/[+#]/g,''));
      const moves=text.match(/\b(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)\b/g)||[];
      if(moves.some(m=>!/^[a-h][1-8]$/.test(m)&&!allowed.includes(m)))return;
      if(!moves.length&&!/\b(pawn|knight|bishop|rook|queen|king|checkmate|castling)\b/i.test(text))return;
      if(controller!==request||controller.signal.aborted)return;
      failed=false;
      write(cacheKey(data),text);
    }catch{
      if(controller===request)failed=true;
    }finally{
      clearTimeout(timeout);
      if(controller===request){request=null;display(data)}
    }
  }
  function network(){cancel();failed=false;display(current)}
  window.addEventListener('offline',network);
  window.addEventListener('online',network);
  const drawer=$('#coachDrawer');
  document.querySelectorAll('.coachSettings').forEach(b=>b.onclick=()=>{
    if(typeof stopPlayback==='function')stopPlayback();
    $('#enabled').checked=enabled;$('#key').value=key;
    drawer.returnValue='';drawer.showModal();
  });
  drawer.onclose=()=>{
    if(drawer.returnValue==='save'){
      cancel();failed=false;
      key=$('#key').value.trim();enabled=$('#enabled').checked;
      if(!write('key',key)||!write('enabled',enabled?'1':''))toast('Browser storage unavailable');
      display(current);
    }
    $('#key').value='';
  };
  $('#explain').onclick=()=>{stopPlayback();explain()};
  status();
  return {display,cancel};
})();
