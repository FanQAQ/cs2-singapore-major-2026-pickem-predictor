'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../engine/engine.js');
const forecast = require('../forecast_archive/singapore-stage2-2026-11-27.json');
const names = forecast.teams.map(t=>t.name);
const aliases = {'Lynn Vision Gaming':'Lynn Vision', 'Imperial Esports':'Imperial',
  'Team Liquid':'Liquid', 'PVISION':'PARIVISION'};
const source = 'https://news.pglesports.com/api/groupStageEndpoint?stage=2';
const finalists = ['Natus Vincere', 'The MongolZ'];
function normalized(rows) {
  assert.equal(rows.length,33);
  const rounds = Array.from({length:5},()=>[]);
  let pending = null;
  for(const row of rows) {
    const teams = [row.leftTeam,row.rightTeam].map(n=>aliases[n]||n);
    assert(teams.every(n=>names.includes(n)));
    const round = row.round.startsWith('opening') ? 1 : Number(row.round.match(/^round (\d)\b/)[1]);
    if (row.status!=='end') {
      assert(!pending && round===5 && row.status==='live');
      assert.deepEqual(teams.slice().sort(),finalists.slice().sort());
      pending = teams;
      continue;
    }
    const scores = [row.leftScore,row.rightScore], bestOf=Number(row.format.slice(2));
    assert([1,3].includes(bestOf));
    assert.equal(Math.max(...scores),Math.ceil(bestOf/2));
    assert.notEqual(scores[0],scores[1]);
    const playedMaps=row.maps.filter(m=>m.leftScore>0 || m.rightScore>0);
    assert.equal(playedMaps.length,scores[0]+scores[1]);
    const won = scores[0]>scores[1]?0:1;
    const mapWins = playedMaps.filter(m=>m.leftScore>m.rightScore).length;
    assert(playedMaps.every(m=>m.leftScore!==m.rightScore));
    assert.equal(mapWins, scores[0]);
    rounds[round-1].push({winner:teams[won],loser:teams[1-won],bestOf});
  }
  assert.deepEqual(rounds.map(r=>r.length),[8,8,8,6,pending?2:3]);
  for (const winner of pending ? finalists : [null]) {
    const all = structuredClone(rounds);
    if (pending) all[4].push({winner,loser:finalists.find(n=>n!==winner), bestOf:3});
    const replay = CS.replay(all.map(games=>games.map(g=>[names.indexOf(g.winner),names.indexOf(g.loser)])));
    assert(replay.ok && replay.matched===33,replay.error);
  }
  return {rounds,pending};
}
function buildPartial(rows, observedAt, file) {
  const {rounds,pending}=normalized(rows);
  assert(pending);
  return {edition:'singapore-2026',stage:2,source,observedAt,sourceFile:file,teamOrder:names,rounds,finalists};
}
function buildFinal(rows, observedAt, file) {
  const {rounds,pending}=normalized(rows);
  assert.equal(pending,null);
  return {edition:'singapore-2026',stage:2,endAt:observedAt,teamOrder:names,
    source:{kind:'results',url:source,publishedAt:observedAt,file},rounds};
}
if (require.main===module) {
  const lineups=require('./lineup-check.json');
  const key=p=>lineups.aliases[p.toLowerCase()]||p.toLowerCase();
  assert.equal(new Set(lineups.teams.map(t=>t.team)).size,9);
  for (const t of lineups.teams) {
    const sealed=forecast.teams.find(f=>f.name===t.team);
    assert(sealed && t.players.length===5);
    assert.deepEqual(t.players.map(key).sort(),sealed.roster.map(key).sort());
  }
  const input=require('./results-input.json');
  assert.deepEqual(buildPartial(require('./'+input.sourceFile),input.observedAt,input.sourceFile),input);
  const final=path.join(__dirname,'../forecast_archive/prospective/results/singapore-2026-stage2.json');
  if(fs.existsSync(final)){
    const actual=require(final), data=require(path.join(path.dirname(final),actual.source.file));
    assert.deepEqual(buildFinal(data,actual.endAt,actual.source.file),actual);
    const removeDecider = structuredClone(actual.rounds);
    removeDecider[4] = removeDecider[4].filter(g=>!finalists.includes(g.winner)||!finalists.includes(g.loser));
    assert.deepEqual(removeDecider,input.rounds);
  }
}
module.exports = {buildPartial,buildFinal};
