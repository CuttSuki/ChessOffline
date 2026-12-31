/** @param {string} fen @returns {string} */
function normalizeFen(fen){
  return fen.trim().split(/\s+/,4).join(' ');
}

const analysisConfig=Object.freeze({
  MAX_BOOK_PLY:36, BEST_CP:10, EXCELLENT_CP:30, INACCURACY_CP:60,
  MISTAKE_CP:120, BLUNDER_CP:200, MISS_GAIN_CP:120, MISS_GRACE_CP:40,
  CLEAR_ADVANTAGE_CP:150, MATE_CP:100000, GREAT_CP:140,
  GREAT_GAP_CP:180, BRILLIANT_CP:100, SACRIFICE_LOSS_CP:45,
  WIN_PROBABILITY_SCALE:0.003682
});


/**
 * @typedef {'book'|'best'|'excellent'|'good'|'inaccuracy'|'mistake'|'blunder'|'miss'} MoveClass
 * @typedef {{cp:number,mate?:number|null,pv?:string[]}} EngineLine UCI side-to-move score.
 * @typedef {{code:string,family:string,variation:string|null,side:string}} OpeningLabel
 * @typedef {{inBook:boolean,shared:OpeningLabel|null,departurePly:number|null}} BookState
 * @typedef {{isBook:boolean,openingName:string|null,eco:string|null,variation:string|null,departurePly:number|null}} OpeningInfo
 * @typedef {{bestEval:number,playedEval:number,evalDrop:number,isMateLost:boolean,
 *   allowsMate:boolean,prevEvalBeforeOpp:number|null,oppLastMoveClass:MoveClass|null}} Evaluation
 * @typedef {{bestEval:number,classification:MoveClass}} PreviousMove
 * @typedef {OpeningInfo & Evaluation & {classification:MoveClass,grade:string,loss:number,drop:number,replyEval:number,replyMate:number|null}} MoveAnalysis
 * @typedef {{move:{lan:string,color:'w'|'b'},choices:EngineLine[],reply:EngineLine,
 *   opening:BookState,previous?:PreviousMove|null,sacrifice?:boolean}} AnalysisInput
 */

/** @param {BookState} state @returns {OpeningInfo} */
function openingInfo(state){
  const label=state.shared;
  return {isBook:state.inBook,openingName:label?.family??null,eco:label?.code??null,
    variation:label?.variation??null,departurePly:state.departurePly};
}

/**
 * Positive UCI mate N takes 2N-1 plies. Mate zero means already checkmated.
 * @param {EngineLine} line @param {'w'|'b'} turn @param {'w'|'b'} mover
 * @returns {number}
 */
function moverScore({cp,mate},turn,mover){
  const sign=turn===mover?1:-1;
  if(mate==null)return sign*cp || 0;
  const distance=2*Math.abs(mate)-(mate>0?1:0);
  return sign*(mate>0?1:-1)*(analysisConfig.MATE_CP-distance);
}

/** @param {Evaluation & {isBook:boolean}} e @returns {MoveClass} */
function classifyMove(e){
  const c=analysisConfig;
  if(e.isBook)return 'book';
  if(e.allowsMate)return 'blunder';
  if(e.evalDrop<=c.BEST_CP)return 'best';
  if(e.evalDrop<=c.EXCELLENT_CP)return 'excellent';
  if(e.evalDrop<c.INACCURACY_CP)return 'good';
  if(e.isMateLost)return e.playedEval>=c.CLEAR_ADVANTAGE_CP?'miss':'blunder';
  const prior=e.prevEvalBeforeOpp;
  if(prior!=null && ['mistake','blunder'].includes(e.oppLastMoveClass) &&
     e.bestEval-prior>=c.MISS_GAIN_CP && e.evalDrop>=c.MISTAKE_CP &&
     e.playedEval>=prior-c.MISS_GRACE_CP)return 'miss';
  if(e.evalDrop>=c.BLUNDER_CP)return 'blunder';
  return e.evalDrop>=c.MISTAKE_CP?'mistake':'inaccuracy';
}

/** @param {AnalysisInput} input @returns {MoveAnalysis} */
function analyzeMove({move,choices,reply,opening,previous,sacrifice=false}){
  const c=analysisConfig,[top,next]=choices,side=move.color,other=side==='w'?'b':'w';
  const bestEval=moverScore(top,side,side),replyEval=moverScore(reply,other,side);
  // Use the same search for an exact PV match unless a forced mate is involved.
  const matched=move.lan===top.pv?.[0];
  const playedEval=matched && top.mate==null && reply.mate==null ? bestEval : replyEval;
  const info=openingInfo(opening);
  const evaluation={
    bestEval,playedEval,evalDrop:bestEval-playedEval,
    isMateLost:top.mate>0 && !(reply.mate!=null && reply.mate<=0),
    allowsMate:reply.mate>0 && !(top.mate<0),
    // The previous best score was already normalized for the opposite player.
    prevEvalBeforeOpp:previous?.bestEval==null?null:(-previous.bestEval || 0),
    oppLastMoveClass:previous?.classification??null
  };
  const classification=classifyMove({...evaluation,isBook:info.isBook});
  let grade=classification[0].toUpperCase()+classification.slice(1);
  // Keep Tempo's special review medals separate from the base classification.
  if(classification==='best' && matched){
    const second=next && moverScore(next,side,side);
    if(next && bestEval>=c.GREAT_CP && second<c.INACCURACY_CP && bestEval-second>=c.GREAT_GAP_CP)grade='Great';
    if(sacrifice && replyEval>=c.BRILLIANT_CP && bestEval-replyEval<=c.SACRIFICE_LOSS_CP)grade='Brilliant';
  }
  const probability=cp=>1/(1+Math.exp(-c.WIN_PROBABILITY_SCALE*cp));
  const loss=info.isBook?0:Math.max(0,evaluation.evalDrop);
  const drop=info.isBook?0:Math.max(0,probability(bestEval)-probability(playedEval));
  return {...info,...evaluation,classification,grade,loss,drop,replyEval,replyMate:reply.mate??null};
}

if(typeof module!=='undefined')module.exports={normalizeFen,analysisConfig,openingInfo,moverScore,classifyMove,analyzeMove};
