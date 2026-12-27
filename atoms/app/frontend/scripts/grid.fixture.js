function App(){
  const h=React.createElement;
  const [state,set]=React.useState(()=>window.pico.load()||{board:[2,2,...Array(14).fill(0)],score:0});
  function move(dir){
    const board=Array(16).fill(0);let score=state.score;
    for(let r=0;r<4;r++){
      const ids=[0,1,2,3].map(i=>dir<2?r*4+i:i*4+r);
      if(dir%2)ids.reverse();
      const row=ids.map(i=>state.board[i]).filter(Boolean);
      let n=0;
      for(let i=0;i<row.length;i++){
        let v=row[i];if(v===row[i+1]){v*=2;score+=v;i++}
        board[ids[n++]]=v;
      }
    }
    if(board.every((v,i)=>v===state.board[i]))return;
    const empty=board.indexOf(0);if(empty!==-1)board[empty]=2;
    const next={board,score};set(next);window.pico.save(next);
  }
  return h('main',null,h('h1',null,'2048'),h('output',null,state.score),h('section',null,...state.board.map((v,i)=>h('b',{key:i},v||''))),...['左','右','上','下'].map((v,i)=>h('button',{key:i,type:'button',onClick:()=>move(i)},v)));
}
