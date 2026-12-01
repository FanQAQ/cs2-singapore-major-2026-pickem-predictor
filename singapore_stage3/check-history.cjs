'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {fieldFor,evidence,shifts,adjust}=require('../stage_transfer/evaluate.cjs');
require('../final_card/rules.js');
const seeds=[33719,35783,39079],budget=24000;
const catalog=PickLab.allEvents.filter(e=>e.hasResults);
const earlierPublished=require('../final_card/report.json').stages;
const rows=[];
for(const event of catalog.filter(e=>e.stage===3)) {
  const stage1=fieldFor(catalog.find(e=>e.id===event.parent));
  const stage2=fieldFor(catalog.find(e=>e.parent===event.parent && e.stage===2));
  const target=fieldFor(event);
  assert(stage1.end<stage2.start && stage2.end<target.start);
  const forTwo=evidence(stage2.teams,[stage1]);
  const revisedTwo=adjust(stage2.matrix,shifts([forTwo],16));
  const games=stage2.records.map(g=>({...g,p:revisedTwo['bo'+g.bo][g.a][g.b]}));
  const fromOne=evidence(target.teams,[stage1]), fromTwo=evidence(target.teams,[{...stage2,records:games}]);
  const delta=fromOne.map((s,i)=>s.residual/(5+s.information)+fromTwo[i].residual/(5+s.information+fromTwo[i].information));
  const revised=adjust(target.matrix,delta);
  const points=event.teams.map(t=>t.points),prior=event.stage3AllocationProfile.prior;
  const published=earlierPublished.find(s=>s.id===event.id).results.historical;
  function score(matrix) {
    const hits=seeds.map(seed=>{
      const sim=CS.run(matrix,budget,seed,[],{seedConditionalCard:true});
      return CS.actualScore(PickFinalCard.card('historical',sim,points,prior),target.actual);
    });
    const errors={};
    for(const bo of [1,3]) {
      const played=target.records.filter(r=>r.bo===bo);
      const ps=played.map(g=>matrix['bo'+bo][g.y?g.a:g.b][g.y?g.b:g.a]);
      errors['bo'+bo]={n:ps.length,brier:ps.length?ps.reduce((s,p)=>s+(1-p)**2,0)/ps.length:null,
        logLoss:ps.length?ps.reduce((s,p)=>s-Math.log(p),0)/ps.length:null};
    }
    return {hits,errors};
  }
  const base=score(target.matrix), withStages=score(revised);
  assert.equal(base.hits[0],published.hits[0]);
  rows.push({edition:event.parent,stage3Start:target.start,stage1End:stage1.end,stage2End:stage2.end,base,withStages});
}
assert.equal(rows.length,3);
const aggregate={};
for(const key of ['base','withStages']){
  const hits=seeds.map((seed,i)=>({seed,passes:rows.filter(r=>r[key].hits[i]>=5).length,
    hits:rows.reduce((sum,r)=>sum+r[key].hits[i],0)}));
  const errors={};
  for(const bo of ['bo1','bo3']){
    const e=rows.map(r=>r[key].errors[bo]).filter(x=>x.n),n=e.reduce((s,g)=>s+g.n,0);
    errors[bo]={n,brier:e.reduce((s,g)=>s+g.brier*g.n,0)/n,logLoss:e.reduce((s,g)=>s+g.logLoss*g.n,0)/n};
  }
  aggregate[key]={hits,errors};
}
const out={seeds,budget,rows,aggregate};
const file=path.join(__dirname,'historical.json');
if(process.argv.includes('--check'))assert.deepEqual(out,JSON.parse(fs.readFileSync(file,'utf8')));
else fs.writeFileSync(file,JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify(aggregate));
