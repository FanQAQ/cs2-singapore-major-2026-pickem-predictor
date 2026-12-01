'use strict';
// Test only the two sweep slots. Field, probabilities, eight qualifiers and both 0–3 picks are fixed.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {fieldFor,evidence,shifts,adjust}=require('../stage_transfer/evaluate.cjs');
const {pass}=require('../final_card/path_weights/weighted.cjs');
const {samples}=require('../ml_allocation/draw.cjs');
require('../final_card/rules.js');

const frozenFile=path.join(__dirname,'../forecast_archive/singapore-stage3-scenarios-2026-12-01.json');
const bytes=fs.readFileSync(frozenFile);
const frozen=JSON.parse(bytes);
const sealedHash='0632c5335064c8eaeefb6d3c3d603444b694bdcb79efc3036f3e1f0e8dc75ae4';
assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),sealedHash);
const training={seed:73523,paths:24000};
const evaluation={seeds:[49619,58403,66943],pathsPerSeed:12000};
const keys=['original','topSeed','marginal','conditional','threshold'];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const pop=new Uint8Array(65536);
for(let i=1;i<pop.length;i++)pop[i]=pop[i>>>1]+(i&1);

function terminalHits(card,paths) {
  const bits=[0,0,0];
  card.forEach((slot,i)=>{if(slot<3)bits[slot]|=1<<i;});
  return Uint8Array.from({length:paths.length/3},(_,j)=>
    pop[bits[0]&paths[3*j]]+pop[bits[1]&paths[3*j+1]]+pop[bits[2]&paths[3*j+2]]);
}

function validate(cardScores,originalScores,seed) {
  let gained=0,lost=0,passes=0,hits=0;
  cardScores.forEach((n,i)=>{
    hits+=n;passes+=Number(n>=5);
    gained+=Number(n>=5 && originalScores[i]<5);
    lost+=Number(n<5 && originalScores[i]>=5);
  });
  return {seed,n:cardScores.length,hits,passes,gained,lost,deltaPP:100*(gained-lost)/cardScores.length};
}

function evaluate(matrix,teams,original,actual) {
  const eight=original.flatMap((v,i)=>v<2?[i]:[]);
  assert.equal(eight.length,8);
  function card(pair) {
    assert.equal(new Set(pair).size,2);
    assert(pair.every(i=>eight.includes(i)));
    return original.map((v,i)=>v<2?Number(!pair.includes(i)):v);
  }
  const train=samples({},matrix,training.paths,training.seed,'major');
  const freq=train.frequencies;
  function largest(metric) {
    return card(eight.slice().sort((a,b)=>metric(b)-metric(a)||a-b).slice(0,2));
  }
  const candidates=[];
  for(const [r,a] of eight.entries()) for(const b of eight.slice(r+1)){
    const picks=card([a,b]);
    candidates.push({picks,pass:pass(picks,train.outcomes)});
  }
  assert.equal(candidates.length,28);
  // Enumeration order is the tiebreaker; a validation draw never selects a card.
  const best=candidates.reduce((a,b)=>b.pass>a.pass?b:a);
  const cards={original,topSeed:card(eight.slice(0,2)),
    marginal:largest(i=>freq[i][0]),
    conditional:largest(i=>freq[i][0]/(freq[i][0]+freq[i][1]||1)),
    threshold:best.picks};
  const checks=Object.fromEntries(keys.map(k=>[k,[]]));
  for(const seed of evaluation.seeds){
    const paths=CS.sampleTerminalMasks(matrix,evaluation.pathsPerSeed,seed);
    const originalScores=terminalHits(original,paths);
    for(const k of keys)checks[k].push(validate(terminalHits(cards[k],paths),originalScores,seed));
  }
  const policies={};
  for(const k of keys){
    const perSeed=checks[k],n=sum(perSeed.map(r=>r.n));
    const gained=sum(perSeed.map(r=>r.gained)),lost=sum(perSeed.map(r=>r.lost));
    policies[k]={card:cards[k],threeZero:teams.filter((_,i)=>cards[k][i]===0),
      validation:{n,passProbability:sum(perSeed.map(r=>r.passes))/n,
        expectedHits:sum(perSeed.map(r=>r.hits))/n,deltaPP:100*(gained-lost)/n,gained,lost,perSeed}};
    if(actual)policies[k].actualHits=CS.actualScore(cards[k],actual);
  }
  return policies;
}

function adjustedField(event,catalog) {
  // Same sequential, pre-stage transfers as the Singapore forecast and check-history.cjs.
  const first=fieldFor(catalog.find(e=>e.id===event.parent));
  const second=fieldFor(catalog.find(e=>e.parent===event.parent && e.stage===2));
  const target=fieldFor(event);
  assert(first.end<second.start && second.end<target.start);
  const twoOdds=adjust(second.matrix,shifts([evidence(second.teams,[first])],16));
  const games=second.records.map(g=>({...g,p:twoOdds['bo'+g.bo][g.a][g.b]}));
  const a=evidence(target.teams,[first]),b=evidence(target.teams,[{...second,records:games}]);
  const delta=a.map((r,i)=>r.residual/(5+r.information)+b[i].residual/(5+r.information+b[i].information));
  return {...target,matrix:adjust(target.matrix,delta)};
}

const scenarios=frozen.scenarios.map(branch=>{
  const teams=branch.teams.map(t=>t.name);
  return {winner:branch.winner,teams,policies:evaluate(branch.matrix,teams,branch.card),
    originalEight:teams.flatMap((name,i)=>branch.card[i]<2?[{
      name,seed:i+1,firstOpponent:teams[(i+8)%16],openingWin:branch.matrix.bo3[i][(i+8)%16],
      p30:branch.probabilities[i][0],pOrdinary:branch.probabilities[i][1],
      pAdvance:branch.probabilities[i][0]+branch.probabilities[i][1]
    }]:[])};
});
const eventCatalog=PickLab.allEvents.filter(e=>e.hasResults);
const officialHistory=require('./historical.json').rows;
const history=eventCatalog.filter(e=>e.stage===3).map(event=>{
  const target=adjustedField(event,eventCatalog);
  const sim=CS.run(target.matrix,24000,33719,[],{seedConditionalCard:true});
  const original=PickFinalCard.card('historical',sim,event.teams.map(t=>t.points),event.stage3AllocationProfile.prior);
  const names=target.teams.map(t=>t.name);
  const policies=evaluate(target.matrix,names,original,target.actual);
  assert.equal(policies.original.actualHits,officialHistory.find(s=>s.edition===event.parent).withStages.hits[0]);
  return {edition:event.parent,stageStart:target.start,allBo3:!!target.matrix.allBo3,teams:names,policies};
});
assert.equal(history.length,3);
const historicTotals=Object.fromEntries(keys.map(k=>[k,{
  passed:history.filter(row=>row.policies[k].actualHits>=5).length,
  hits:sum(history.map(row=>row.policies[k].actualHits))}]));
const output={sealedForecastSha256:sealedHash,training,evaluation,scenarios,history,historicTotals};
const file=path.join(__dirname,'sweep-slots.json');
if(process.argv.includes('--check'))assert.deepEqual(output,JSON.parse(fs.readFileSync(file,'utf8')));
else fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({scenarios:scenarios.map(b=>[b.winner,Object.fromEntries(keys.map(k=>[
  k,[b.policies[k].threeZero,b.policies[k].validation.passProbability,b.policies[k].validation.deltaPP]]))]),historicTotals}));
