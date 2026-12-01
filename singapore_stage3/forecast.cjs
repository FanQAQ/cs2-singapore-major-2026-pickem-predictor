'use strict';
// Condition on either series winner only. Completed Stage 3 matches never enter this build.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
require('../strategy_v4/predict.js');
require('../region_vrs_model/model.js');
require('../engine/engine.js');
require('../final_card/rules.js');

const read = file => JSON.parse(fs.readFileSync(path.join(__dirname,file),'utf8'));
const digest = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,file))).digest('hex');
const seeds = [33719,35783,39079], budget=24000;
const onePath='../forecast_archive/singapore-stage1-region-vrs-2026-11-21.json';
const twoPath='../forecast_archive/singapore-stage2-2026-11-27.json';
const one=read(onePath), two=read(twoPath);
const previous=read('../singapore_stage2/inputs.json'), direct=read('direct.json'), partial=read('results-input.json');
const fullOne=read('../forecast_archive/prospective/results/singapore-2026-stage1.json');
const calendar=read('../stage_goals/singapore-schedule.json');
const start=calendar.stages[2].firstMatchScheduledUtc;
const groupHistory=read('../multi_stage/inputs.json');
const pastEditions=read('../major_form/all_stages.json').editions;
const groupedHistory=groupHistory.filter(s=>s.stage>1 && pastEditions[s.parent].end<calendar.stages[0].firstMatchScheduledUtc.slice(0,10))
  .map(s=>{
    const played=CS.replay(s.rounds);
    assert(played.ok && played.matched===33);
    return {id:s.id,points:s.teams.map(t=>t.points),actual:played.actual};
  });
const firstNames=one.teams.map(t=>t.name), secondNames=two.teams.map(t=>t.name);
assert.deepEqual(partial.teamOrder,secondNames);
assert.deepEqual(partial.rounds.map(r=>r.length),[8,8,8,6,2]);
assert.equal(direct.pointsAsOf,previous.pointsAsOf);
assert.equal(direct.trainingSeries,previous.trainingSeries);
const input={...previous.teams,...direct.teams};
const names=Object.keys(input);
assert.equal(names.length,32);
const index=new Map(names.map((n,i)=>[n,i]));
const event={
  asOf:direct.pointsAsOf,teams:names.map(name=>({name,...input[name]})),
  v4Model:{...read('../strategy_v4/models.json').singapore,teams:Object.fromEntries(names.map(n=>[n,input[n].profile]))},
  regionVrsModel:{...read('../region_vrs_model/events.json').singapore,teams:input}
};
const ranking=names.map(n=>input[n].points);
function preMajor(a,b) {
  if(a===b)return .5;
  const i=index.get(a), j=index.get(b);
  return PickRegionVrs.apply(event,i,j,PickV4.probability(event,PickV4.preset,ranking,i,j)).probability;
}
const canonical=s=>s.normalize('NFKC').trim().toLowerCase();
const correction=(p,da,db)=>1/(1+Math.exp(-Math.log(p/(1-p))-da+db));
const close=(x,y,label)=>assert(Math.abs(x-y)<1e-8,label);
function outcomes(order,rounds) {
  const indices=new Map(order.map((name,i)=>[name,i]));
  const replay=CS.replay(rounds.map(row=>row.map(g=>[indices.get(g.winner),indices.get(g.loser)])));
  assert(replay.ok && replay.matched===33,replay.error);
  const rows=order.map((name,i)=>({name,seed:i+1,wins:0,losses:0,buchholz:0,opponents:[]}));
  for(const round of rounds)for(const game of round) {
    const w=rows[indices.get(game.winner)],l=rows[indices.get(game.loser)];
    assert.equal(game.bestOf,CS.bestOf(w.wins,w.losses));
    w.wins++;l.losses++;w.opponents.push(l);l.opponents.push(w);
  }
  for(const row of rows)row.buchholz=row.opponents.reduce((n,t)=>n+t.wins-t.losses,0);
  return new Map(rows.map(r=>[r.name,r]));
}
function observations(teams,matrix,rounds) {
  const acc=Object.fromEntries(names.map(name=>[name,{series:0,wins:0,expectedWins:0,information:0}]));
  const axis=new Map(teams.map((t,i)=>[t.name,i]));
  for(const game of rounds.flat()) {
    if(game.played===false)continue;
    const wi=axis.get(game.winner),li=axis.get(game.loser);
    const p=matrix['bo'+game.bestOf][wi][li];
    for(const [i,y,prob] of [[wi,1,p],[li,0,1-p]]) {
      const source=teams[i], roster=new Set(source.roster.map(canonical));
      for(const name of names) {
        const n=input[name].roster.map(canonical).filter(x=>roster.has(x)).length;
        if(n<3)continue;
        const row=acc[name],w=n/5;
        row.series++;row.wins+=w*y;row.expectedWins+=w*prob;row.information+=w*prob*(1-prob);
      }
    }
  }
  return acc;
}
const act1=outcomes(firstNames,fullOne.rounds);
const first=observations(one.teams,one.seriesMatrices,fullOne.rounds);
for(const s of Object.values(first))s.shift=(s.wins-s.expectedWins)/(5+s.information);
for(const [i,a] of secondNames.entries()) {
  close(first[a].shift,two.teams[i].stage1Update.shift,'Stage 1 transfer mismatch for '+a);
  for(const [j,b] of secondNames.entries()) {
    for(const bo of ['bo1','bo3']){
      close(preMajor(a,b),two.baseMatrix[bo][i][j],'Stage 2 base matrix');
      close(correction(preMajor(a,b),first[a].shift,first[b].shift),two.matrix[bo][i][j],'Stage 2 adjusted matrix');
    }
  }
}
for(const [i,a] of firstNames.entries())for(const [j,b] of firstNames.entries())
  close(preMajor(a,b),one.seriesMatrices.bo3[i][j],'Stage 1 base matrix');
const directs=Object.keys(direct.teams).sort((a,b)=>input[a].vrsRank-input[b].vrsRank);
assert.equal(directs.length,8);
function record(standing) {return standing ? standing.wins+'–'+standing.losses : null;}
function summarize(result) {return {pass:result.pass,expected:result.expected};}
function branch(winner) {
  const loser=partial.finalists.find(n=>n!==winner);
  const rounds=partial.rounds.map(r=>r.slice());
  rounds.at(-1).push({winner,loser,bestOf:3});
  const act2=outcomes(secondNames,rounds);
  const through=[...act2.values()].filter(t=>t.wins===3)
    .sort((a,b)=>a.losses-b.losses || b.buchholz-a.buchholz || a.seed-b.seed);
  const field=directs.concat(through.map(t=>t.name));
  assert.equal(new Set(field).size,16);
  assert(field.includes(winner) && !field.includes(loser));
  const second=observations(two.teams,two.matrix,rounds);
  for(const [name,s] of Object.entries(second))
    s.shift=(s.wins-s.expectedWins)/(5+first[name].information+s.information);
  function odds(update) {
    const d=n=>update ? first[n].shift+second[n].shift : 0;
    const m=field.map(a=>field.map(b=>a===b?.5:correction(preMajor(a,b),d(a),d(b))));
    return {bo1:m,bo3:m,allBo3:true};
  }
  const matrix=odds(true),baseMatrix=odds(false),points=field.map(n=>input[n].points);
  const prior=PickFinalCard.prior(points,groupedHistory);
  function simulate(m,seed) {
    const sim=CS.run(m,budget,seed,[],{seedConditionalCard:true});
    const card=PickFinalCard.card('historical',sim,points,prior);
    return {sim,card,score:sim.score(card)};
  }
  const current=simulate(matrix,seeds[0]),baseline=simulate(baseMatrix,seeds[0]);
  const pairedSeeds=seeds.map((seed,i)=>{
    const a=i===0?current:simulate(matrix,seed),b=i===0?baseline:simulate(baseMatrix,seed);
    return {seed,fittedGroupedOnAdjusted:summarize(a.score),fittedGroupedOnBase:summarize(b.score),
      frozenCardsOnAdjusted:{withStages:summarize(a.sim.score(current.card)),withoutStages:summarize(a.sim.score(baseline.card)),
        standardAllocation:summarize(a.sim.score(current.sim.card))}};
  });
  return {winner,loser,teams:field.map((name,i)=>({
    name,seed:i+1,roster:input[name].roster,points:input[name].points,vrsRank:input[name].vrsRank,
    stage1Record:record(act1.get(name)),stage2Record:record(act2.get(name)),stage2Buchholz:act2.get(name)?.buchholz??null,
    stage1Update:first[name],stage2Update:second[name]
  })),card:current.card,baseCard:baseline.card,standardCard:current.sim.card,
    probabilities:current.sim.probs,baseProbabilities:baseline.sim.probs,matrix,baseMatrix,prior,
    passProbability:current.score.pass,expectedHits:current.score.expected,
    basePassProbability:baseline.score.pass,baseExpectedHits:baseline.score.expected,
    audit:{pairedSeeds,seed:seeds[0],searchPaths:current.sim.searchN,evaluationPaths:current.sim.evalN}};
}
const output=path.join(__dirname,'scenarios.json'),checking=process.argv.includes('--check');
const scenarios=partial.finalists.map(branch);
const sealedAt=checking?read('scenarios.json').sealedAt:new Date().toISOString();
assert(Date.parse(partial.observedAt)<=Date.parse(sealedAt) && Date.parse(sealedAt)<Date.parse(start));
const data={stage:3,id:'singapore-2026-stage3',startsAt:start,sealedAt,evidenceCutoff:partial.observedAt,
  finalists:partial.finalists,categoryOrder:two.categoryOrder,scenarios,
  methodSummary:'以 11 月 2 日 Valve 积分、赛前比赛和赛会首发为基础。按相同核心在前两阶段每场实际胜负相对赛前预期的偏差修正实力。每个末场胜者都重新排列种子，按全 BO3 模拟瑞士轮，再结合往届直邀与晋级队的表现分配十格。',
  sources:[{label:'PGL 第一阶段赛果',url:fullOne.source.url},{label:'PGL 第二阶段赛果',url:partial.source},
    {label:'PGL 参赛首发',url:calendar.sources.rosters.url},{label:'PGL 第三阶段赛制与赛程',url:calendar.sources.schedule.url},
    ...two.sources.filter(s=>s.label.startsWith('Valve'))],
  audit:{stage1Completed:33,stage2Completed:32,stage2Assumed:1,stage3Used:0,trainingSeries:direct.trainingSeries,
    donorStages:groupedHistory.map(s=>s.id),sha256:Object.fromEntries([
      onePath,twoPath,'direct.json','results-input.json','../singapore_stage2/inputs.json',
      '../forecast_archive/prospective/results/singapore-2026-stage1.json','../final_card/rules.js','../engine/engine.js'
    ].map(f=>[f,digest(f)]))}};
if(checking)assert.deepEqual(data,read('scenarios.json'));
else fs.writeFileSync(output,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
for(const b of scenarios)console.log(JSON.stringify({if:b.winner,picks:[0,1,2].map(slot=>b.teams.filter((_,i)=>b.card[i]===slot).map(t=>t.name)),pass:b.passProbability,expected:b.expectedHits}));
