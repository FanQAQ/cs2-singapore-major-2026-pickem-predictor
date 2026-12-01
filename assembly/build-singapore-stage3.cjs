'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {scoreboard,finalFile} = require('../singapore_stage3/stage2-score.cjs');
const schedules = require('../stage_goals/singapore-schedule.json').stages;
const snapshot = require('../singapore_stage3/results-input.json');
const prior = require('../singapore_stage2/forecast.json');
const root = path.join(__dirname,'..');
const name = 'singapore-stage3-scenarios-2026-12-01.json';
const raw = fs.readFileSync(path.join(root,'singapore_stage3/scenarios.json'));
assert(raw.equals(fs.readFileSync(path.join(root,'forecast_archive',name))),'Stage 3 archive differs from prediction');
assert.equal(createHash('sha256').update(raw).digest('hex'),'0632c5335064c8eaeefb6d3c3d603444b694bdcb79efc3036f3e1f0e8dc75ae4');
const scenarios = JSON.parse(raw);
const stage2 = scoreboard(finalFile);
stage2.webFile = 'forecasts/singapore-stage2-scores-2026-12-01.json';
if (stage2.resolvedWinner) {
  const official = JSON.parse(fs.readFileSync(finalFile, 'utf8'));
  const rows = JSON.parse(fs.readFileSync(path.join(path.dirname(finalFile), official.source.file), 'utf8'));
  const decider = rows.find(m => m.round.startsWith('round 5') &&
    snapshot.finalists.includes(m.leftTeam) && snapshot.finalists.includes(m.rightTeam));
  assert(decider && decider.status === 'end');
  const winnerOnLeft = decider.leftScore > decider.rightScore;
  assert.equal(winnerOnLeft ? decider.leftTeam : decider.rightTeam, stage2.resolvedWinner);
  stage2.decider = {
    winner: stage2.resolvedWinner, loser: winnerOnLeft ? decider.rightTeam : decider.leftTeam,
    winnerMaps: Math.max(decider.leftScore, decider.rightScore), loserMaps: Math.min(decider.leftScore, decider.rightScore)
  };
}

assert.equal(Date.parse(scenarios.startsAt),Date.parse(schedules[2].firstMatchScheduledUtc));
assert(Date.parse(snapshot.observedAt)<=Date.parse(scenarios.sealedAt) &&
  Date.parse(scenarios.sealedAt)<Date.parse(scenarios.startsAt));
assert.deepEqual(scenarios.scenarios.map(s=>s.winner).sort(),snapshot.finalists.slice().sort());
for(const s of scenarios.scenarios) {
  assert.deepEqual(s.teams.map(t=>t.seed),Array.from({length:16},(_,i)=>i+1));
  const names=s.teams.map(t=>t.name);
  assert.equal(new Set(names).size,16);
  const branch=stage2.alternatives.find(b=>b.winner===s.winner);
  const qualifiers=prior.teams.filter((_,i)=>branch.records[i].startsWith('3')).map(t=>t.name);
  assert.deepEqual(names.slice(8).sort(),qualifiers.sort());
  assert.equal(s.matrix.allBo3,true);
  assert(s.probabilities.length===16 && s.probabilities.every(row=>row.length===4 &&
    row.every(p=>Number.isFinite(p) && p>=0 && p<=1) && Math.abs(row.reduce((a,b)=>a+b,0)-1)<1e-6));
  for (const card of [s.card,s.baseCard]) assert.deepEqual([0,1,2,3].map(k=>card.filter(x=>x===k).length),[2,6,2,6]);
  assert(s.matrix.bo3.length===16 && s.matrix.bo3.every((row,i)=>row.length===16 &&
    row.every((p,j)=>p>0 && p<1 && Math.abs(p+s.matrix.bo3[j][i]-1)<1e-8)));
}
const out=path.join(root,'dist');
fs.mkdirSync(path.join(out,'forecasts'),{recursive:true});
fs.writeFileSync(path.join(out,'forecasts',name),raw);
fs.writeFileSync(path.join(out,stage2.webFile),JSON.stringify({...stage2,teamOrder:snapshot.teamOrder,
  cardA:prior.card,cardB:prior.baseCard},null,2)+'\n');
fs.writeFileSync(path.join(out,'singapore-stage3-data.js'),'globalThis.SingaporeStage3='+
  JSON.stringify({scenarios,stage2})+';\n');
const sweepAudit=require('../singapore_stage3/sweep-slots.json');
assert.equal(sweepAudit.sealedForecastSha256,createHash('sha256').update(raw).digest('hex'));
fs.copyFileSync(path.join(root,'singapore_stage3/sweep-slots.json'),
  path.join(out,'forecasts/singapore-stage3-sweep-2026-12-01.json'));
const branches=scenarios.scenarios.map(s=>{
  const audit=sweepAudit.scenarios.find(b=>b.winner===s.winner);
  const original=audit.policies.original, swap=audit.policies.marginal;
  assert.deepEqual(original.card,s.card);
  assert.equal(swap.card.length,s.card.length);
  const advancing=s.card.flatMap((slot,i)=>slot<2?[i]:[]);
  const strongest=advancing.sort((a,b)=>s.probabilities[b][0]-s.probabilities[a][0]).slice(0,2);
  assert.deepEqual(swap.card,s.card.map((slot,i)=>slot<2 ? Number(!strongest.includes(i)) : slot));
  const pass=swap.validation.passProbability, officialPass=original.validation.passProbability;
  assert(pass>0 && pass<1 && officialPass>0 && officialPass<1);
  return {winner:s.winner,card:swap.card,pass,officialPass};
});
fs.writeFileSync(path.join(out,'singapore-stage3-sweep.js'),
  'globalThis.SingaporeSweep='+JSON.stringify({branches})+';\n');
console.log('Verified both Stage 3 fields and picks. SHA-256 '+createHash('sha256').update(raw).digest('hex'));
