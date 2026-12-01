'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../engine/engine.js');
const forecast = require('../forecast_archive/singapore-stage2-2026-11-27.json');
const snapshot = require('./results-input.json');
const {readResults} = require('../stage_goals/prospective.cjs');

function scoreboard(finalFile) {
  const names = forecast.teams.map(t => t.name);
  assert.deepEqual(snapshot.teamOrder,names);
  assert.deepEqual(snapshot.rounds.map(r => r.length),[8,8,8,6,2]);
  const index = name => { const i=names.indexOf(name); assert(i>=0); return i; };
  const count = names.map(()=>[0,0]);
  const rounds = snapshot.rounds.map(row => row.map(game => {
    const w=index(game.winner), l=index(game.loser);
    count[w][0]++; count[l][1]++;
    return [w,l];
  }));
  const finalists = snapshot.finalists;
  const remaining = names.filter((_,i) => count[i][0]<3 && count[i][1]<3);
  assert.deepEqual(remaining,finalists);
  const alternatives = finalists.map((winner,j) => {
    const full = rounds.map(r=>r.slice());
    full[4].push([index(winner),index(finalists[1-j])]);
    const replay=CS.replay(full);
    assert(replay.ok && replay.matched===33);
    return {winner, records:replay.records, A:CS.actualScore(forecast.card,replay.actual),
      B:CS.actualScore(forecast.baseCard,replay.actual)};
  });
  let resolvedWinner=null, asOf=snapshot.observedAt, records=count.map(r=>r.join('-'));
  if(fs.existsSync(finalFile)) {
    const result=readResults(finalFile,'singapore-2026',2,forecast.startsAt,'mixed',names);
    const official=result.rounds.flat();
    assert(rounds.flat().every(([a,b])=>official.some(([w,l])=>a===w && b===l)));
    const decider=result.rounds[4].find(pair=>pair.every(i=>finalists.includes(names[i])));
    assert(decider);
    resolvedWinner=names[decider[0]];
    records=alternatives.find(s=>s.winner===resolvedWinner).records.map(r=>r.replace('–','-'));
    asOf=result.verified.publishedAt;
  }
  return {records, resolvedWinner, source:snapshot.source, asOf, alternatives};
}
const finalFile=path.join(__dirname,'../forecast_archive/prospective/results/singapore-2026-stage2.json');
module.exports={scoreboard,finalFile};
if(require.main===module) console.log(JSON.stringify(scoreboard(finalFile),null,2));
