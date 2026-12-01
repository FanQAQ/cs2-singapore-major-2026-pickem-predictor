'use strict';
// Synthetic results stay in a temporary directory. Exercise each possible qualifier once.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {publicRecords}=require('./public-records.cjs');
const {scoreboard}=require('../singapore_stage3/stage2-score.cjs');
const partial=require('../singapore_stage3/results-input.json');
const scenarios=require('../singapore_stage3/scenarios.json');
const archive=path.resolve(__dirname,'../forecast_archive');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pickem-sg-branches-'));
const clock=Date.now;
try {
  const dir=path.join(temp,'prospective'),dest=path.join(dir,'results');
  fs.mkdirSync(dest,{recursive:true});
  for(const n of ['singapore-stage2-2026-11-27.json','singapore-stage3-scenarios-2026-12-01.json'])
    fs.copyFileSync(path.join(archive,n),path.join(temp,n));
  for(const n of ['singapore-2026-stage1.json','pgl-stage1-2026-11-27.json'])
    fs.copyFileSync(path.join(archive,'prospective/results',n),path.join(dest,n));
  const final=path.join(dest,'singapore-2026-stage2.json');
  const raw='synthetic-test-only.txt';
  fs.writeFileSync(path.join(dest,raw),'Generated test data only.');
  const partialScore=scoreboard(final);
  assert.equal(partialScore.resolvedWinner,null);
  assert.equal(publicRecords('singapore-2026',dir).length,2);
  Date.now=()=>Date.parse('2027-01-01T00:00:00Z');
  for(const branch of scenarios.scenarios) {
    const rounds=structuredClone(partial.rounds);
    rounds[4].push({winner:branch.winner,loser:branch.loser,bestOf:3});
    const at='2026-12-01T15:59:00Z';
    const src={kind:'results',file:raw,publishedAt:at,url:partial.source};
    fs.writeFileSync(final, JSON.stringify({edition:'singapore-2026',stage:2,endAt:at,
      source:src,teamOrder:partial.teamOrder,rounds}));
    const official=publicRecords('singapore-2026',dir);
    const expected=partialScore.alternatives.find(b=>b.winner===branch.winner);
    assert.deepEqual(official[1].cards.map(c=>c.hits),[expected.A,expected.B]);
    assert.equal(official[2].qualifier,branch.winner);
    assert.deepEqual(official[2].cards.map(c=>c.hits),[null]);
    assert.deepEqual(official[2].cards[0].groups,[0,1,2].map(k=>
      branch.teams.filter((_,i)=>branch.card[i]===k).map(t=>t.name)));
    const names=branch.teams.map(t=>t.name);
    const mapName=n=>names[partial.teamOrder.indexOf(n)];
    const synthetic=rounds.map(r=>r.map(m=>({winner:mapName(m.winner),loser:mapName(m.loser),bestOf:3})));
    const thirdFile=path.join(dest,'singapore-2026-stage3.json'), endAt='2026-12-06T16:00:00Z';
    fs.writeFileSync(thirdFile,JSON.stringify({edition:'singapore-2026',stage:3,teamOrder:names,endAt,
      source:{...src,publishedAt:endAt,url:'https://news.pglesports.com/api/groupStageEndpoint?stage=3'},rounds:synthetic}));
    const [card]=publicRecords('singapore-2026',dir)[2].cards;
    assert.equal(card.formats.bo3.n,33);
    assert.equal(card.hits,card.bucketHits.flat().length);
    fs.unlinkSync(thirdFile);
  }
  console.log('Both Stage 2 outcomes select and score exactly one frozen Stage 3 prediction.');
} finally {
  Date.now=clock;
  assert.equal(path.dirname(temp),path.resolve(os.tmpdir()));
  assert(path.basename(temp).startsWith('pickem-sg-branches-'));
  fs.rmSync(temp,{force:true,recursive:true});
}
