/** @typedef {{lan:string,color:'w'|'b',grade?:string,isBook?:boolean,eco?:string|null,
 * openingName?:string|null,variation?:string|null,playedEval?:number,replyEval?:number,replyMate?:number|null}} ExportMove
 * @typedef {{bestLine:string[],local:string}} ExportFeedback */

/** @param {ExportMove} move @param {ExportFeedback} [feedback] @returns {string} */
function analysisComment(move,feedback){
  const parts=[move.grade];
  if(move.isBook && move.openingName){
    parts.push([move.eco,move.openingName,move.variation].filter(Boolean).join(' '));
  }
  if(move.playedEval!=null){
    const whiteScore=(move.replyEval??move.playedEval)*(move.color==='w'?1:-1);
    const score=move.replyMate==null ? (whiteScore/100).toFixed(2)
      : '#'+(whiteScore<0?'-':'')+Math.abs(move.replyMate);
    parts.push('[%eval '+score+']');
  }
  if(feedback?.bestLine.length)parts.push('Best line: '+feedback.bestLine.join(' '));
  if(feedback?.local)parts.push(feedback.local);
  return parts.filter(Boolean).join(' | ').replace(/[{}]/g,'');
}

/**
 * Replay the exported line independently of the board's navigation cursor.
 * @param {{start:string,moves:ExportMove[],headers:Record<string,string|null>,
 * annotated:boolean,feedback?:ExportFeedback[],keepResult:boolean}} options
 * @returns {string}
 */
function gamePgn({start,moves,headers,annotated,feedback=[],keepResult}){
  const g=new Chess(start);
  for(const [key,value] of Object.entries(headers)){
    if(value!=null && !['FEN','SetUp','Result'].includes(key))g.setHeader(key,value);
  }
  moves.forEach((move,i)=>{
    g.move(move.lan);
    if(annotated){
      const comment=analysisComment(move,feedback[i+1]);
      if(comment)g.setComment(comment);
    }
  });
  const result=g.isCheckmate()?(g.turn()==='w'?'0-1':'1-0'):
    g.isDraw()?'1/2-1/2':keepResult && headers.Result?headers.Result:'*';
  g.setHeader('Result',result);
  return g.pgn({maxWidth:100}).replace(/\[%eval\s+/g,'[%eval ');
}
