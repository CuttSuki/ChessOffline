// Classical chess only. The generated trie and position index are shared by all games.
/** @typedef {BookState & {ply:number,status:string,match:string|null,w:OpeningLabel|null,b:OpeningLabel|null,
 * departure:{ply:number,side:string,san:string,lan:string}|null}} OpeningState */
/** @typedef {{after:string,lan:string,san:string,color:'w'|'b'}} OpeningMove
 * @typedef {{key:string,depth:number,named:boolean,children:Map<string,BookNode>,
 * shared:OpeningLabel|null,w:OpeningLabel|null,b:OpeningLabel|null}} BookNode
 * @typedef {{node?:BookNode,state:OpeningState,move?:OpeningMove}} BookFrame */
const OpeningDetector = (() => {
  const {rows,labels} = openingBook;
  const nodes = [], positions = new Map();
  const initial = rows[0][2];
  const sameName = (a,b) => a?.family===b?.family && a?.variation===b?.variation;
  const attributed = (label,side) => label ? Object.freeze({...label,side}) : null;

  for(const [parent,lan,key,id] of rows){
    const prev=nodes[parent];
    const node={key,children:new Map(),depth:prev?prev.depth+1:0,
      named:!!id,shared:prev?.shared??null,w:prev?.w??null,b:prev?.b??null};
    nodes.push(node);
    if(prev)prev.children.set(lan,node);
    // Prefer a named endpoint, then the shortest route to the position.
    const old=positions.get(key);
    if(!old || node.named>old.named || (node.named===old.named && node.depth<old.depth))
      positions.set(key,node);

    const label=labels[id];
    if(!label)continue;
    node.shared=attributed(label,'both');
    // ECO describes positions. Credit the first move introducing a name,
    // without transferring the same choice on a subsequent ECO code change.
    const side=node.depth%2?'w':'b';
    // Some defenses are first catalogued after White commits to a setup.
    const defense=/Defense$|Gambit (Accepted|Declined)$/.test(label.family);
    if(defense && node.b?.family!==label.family)
      node.b=attributed({...label,variation:null},'b');
    if(!sameName(label,prev.shared)){
      const owner=defense && !label.variation ? 'b' : side;
      node[owner]=attributed(label,owner);
    }
    if(node.depth===2 && sameName(label,prev.shared)){
      const pair=rows[parent][1]+lan;
      const family={e2e4e7e5:'Open Game',d2d4d7d5:'Closed Game'}[pair];
      if(family)node.b=attributed({...label,family},'b');
    }
    // The d6 move order is labelled simply "Sicilian Defense" at 3.d4.
    if(node.depth===5 && lan==='d2d4' && label.family==='Sicilian Defense' && !label.variation)
      node.w=attributed({...label,variation:'Open'},'w');
  }

  /** @param {string} key Normalized FEN. @param {number} ply @returns {BookNode|undefined} */
  function lookup(key,ply){
    return ply<=analysisConfig.MAX_BOOK_PLY ? positions.get(key) : undefined;
  }

  /** @param {BookFrame} prev @param {OpeningMove} move @returns {BookFrame} */
  function advance(prev,move){
    const ply=prev.state.ply+1;
    const key=normalizeFen(move.after);
    const position=lookup(key,ply);
    const exact=prev.node?.children.get(move.lan);
    const node=position && exact?.key===key ? exact : position;
    const match=node?.named ? node : position?.named ? position :
      node && node!==exact ? node : prev.state;
    const departure=node ? null : prev.state.departure ?? Object.freeze({
      ply,side:move.color,san:move.san,lan:move.lan
    });
    const state=Object.freeze({
      ply,status:node?'in-book':'out-of-book',inBook:!!node,
      match:!node?null:node===exact?'moves':'position',
      shared:match.shared,w:match.w,b:match.b,
      departure,departurePly:departure?.ply??null
    });
    return {node,state,move};
  }

  return class OpeningDetector {
    /** @param {string} fen @param {number} ply @returns {OpeningLabel|null|undefined} Null for an unnamed prefix, undefined outside book. */
    static lookup(fen,ply){
      return lookup(normalizeFen(fen),ply)?.shared;
    }

    /** @param {string} [fen] @param {string} [variant] */
    constructor(fen=new Chess().fen(),variant='Standard'){
      this.supported=/^(standard|chess|normal)$/i.test(variant) &&
        normalizeFen(fen)===initial;
      this.frames=[{node:nodes[0],state:Object.freeze({
        ply:0,status:this.supported?'pending':'custom',inBook:this.supported,
        match:null,shared:null,w:null,b:null,departure:null,departurePly:null
      })}];
    }
    // A log contains immutable move identities. Replacing a continuation
    // creates new records. Grades can change without invalidating a frame.
    /** @param {OpeningMove[]} log
     * @param {number} [ply] @returns {OpeningState} */
    at(log,ply=log.length){
      if(!Number.isInteger(ply)||ply<0||ply>log.length)throw RangeError('Invalid ply');
      const frames=this.frames;
      if(!this.supported)return Object.freeze({...frames[0].state,ply});
      let i=ply;
      while(i && frames[i]?.move!==log[i-1])i--;
      if(i<ply){
        frames.length=i+1;
        while(i<ply){
          frames.push(advance(frames[i],log[i]));
          i++;
        }
      }
      return frames[ply].state;
    }
  };
})();
