/* Singapore's frozen predictions, match results and conditional Stage 3 forecasts. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pct = p => (100*p).toFixed(1)+'%';
  const labels = ['3–0 全胜','3–1 / 3–2 普通晋级','0–3 全败'];
  const secondDownload = 'forecasts/singapore-stage2-2026-11-27.json';
  const thirdDownload = 'forecasts/singapore-stage3-scenarios-2026-12-01.json';
  const data = globalThis.SingaporeLiveData;
  const latest = globalThis.SingaporeStage3;
  if (!data) return;

  function stageURL(stage, view='picks') {
    const url=new URL(location.href);
    url.searchParams.set('stage',String(stage));
    if(stage!==3){
      url.searchParams.delete('winner');
      url.searchParams.delete('allocation');
    }
    url.hash=view;
    return url.href;
  }
  function stagePicker(number,view) {
    const nav=byId('forecast-stages');
    nav.replaceChildren();
    const status=latest?['已完赛',latest.stage2.resolvedWinner?'已完赛':'末场待确认',latest.stage2.resolvedWinner?'赛前预测':'两种晋级情景']:['已完赛','赛前预测','待晋级队确定'];
    for(const [index,label] of status.entries()){
      const stage=index+1, b=document.createElement('button');
      b.type='button';b.dataset.stage=stage;b.setAttribute('aria-pressed',String(stage===number));
      b.innerHTML='<strong>Stage '+stage+'</strong><span>'+label+'</span>';
      b.disabled=stage===3&&!latest;
      if(stage!==number&&!b.disabled)b.onclick=()=>location.assign(stageURL(stage,view));
      nav.append(b);
    }
  }
  function record(i) { return String(data.stage1.records[i]).replace(/[-−–—]/g,'–'); }
  function actualSlot(i) {
    const r=record(i);
    return r==='3–0'?0:['3–1','3–2'].includes(r)?1:r==='0–3'?2:3;
  }
  function hits(card) {
    return card.reduce((sum,v,i)=>sum+Number(v<3&&v===actualSlot(i)),0);
  }
  let archiveView='A';
  function archiveCard(){return archiveView==='model'?null:data.stage1['card'+archiveView];}
  function columns(card,render) {
    return '<div class="ticket-slots">'+labels.map((label,k)=>'<section class="ticket-slot ticket-slot-'+k+'"><h3>'+label+'</h3><div class="ticket-teams">'+
      card.map((v,i)=>v===k?render(i,k):'').join('')+'</div></section>').join('')+'</div>';
  }
  function scorecard(teamMarkup, sandbox) {
    const {cardA,cardB}=data.stage1;
    const switches=[['A','A · 正式推荐',hits(cardA)],['B','B · 同阵容往届经验',hits(cardB)],['model','模型试算',null]];
    const tabs='<div class="major-score-tabs" role="group" aria-label="查看首阶段预测">'+switches.map(([id,label,n])=>
      '<button type="button" data-archive-view="'+id+'" aria-pressed="'+(archiveView===id)+'">'+label+(n===null?'':'　'+n+'/10')+'</button>').join('')+'</div>';
    if(archiveView==='model') return tabs+sandbox();
    const card=archiveView==='A'?cardA:cardB;
    const checked=columns(card,(i,k)=>{
      const ok=actualSlot(i)===k;
      return '<div class="ticket-team result-team">'+teamMarkup(i)+'<span class="pick-outcome '+(ok?'hit':'miss')+'">'+(ok?'✓ 命中':'× 落空')+' · '+record(i)+'</span></div>';
    });
    return '<section class="panel ticket archive-ticket"><div class="ticket-head"><div><h2>Stage 1 封存预测成绩</h2><p>11 月 21 日封存 · 11 月 27 日按最终战绩评分</p></div><strong class="score-verdict">'+(hits(card)>=5?'过关':'未过关')+' · '+hits(card)+'/10</strong></div>'+
      tabs+checked+'<div class="ticket-foot"><span>普通晋级只计 3–1 和 3–2。<a href="forecasts/singapore-stage1-results-2026-11-27.json" download>下载完整赛果与计分</a></span><a href="'+stageURL(2)+'">查看 Stage 2 预测</a></div></section>';
  }
  function selectArchive(v){if(['A','B','model'].includes(v))archiveView=v;}
  function urlStage() {
    const n=new URL(location.href).searchParams.get('stage');
    if(n==='1'||n==='2'||(n==='3'&&latest))return Number(n);
    return /^(#picks\/|#verify\/)/.test(location.hash)?1:latest?3:2;
  }
  function mountLaterStage(stage) {
    const third=stage===3, workspace=byId('workspace');
    const research=latest?.scenarios, results=latest?.stage2;
    const alternatives=research?.scenarios||[];
    const url=new URL(location.href);
    const winner=results?.resolvedWinner||url.searchParams.get('winner');
    const branch=alternatives.find(b=>b.winner===winner)||alternatives[0];
    if(third && results.resolvedWinner && url.searchParams.has('winner')){
      url.searchParams.delete('winner');
      history.replaceState(history.state,'',url.href);
    }
    const f=third?branch:data.stage2, teams=f.teams.map(t=>t.name);
    const sweeps=third?globalThis.SingaporeSweep?.branches:null;
    const sweep=sweeps?.find(row=>row.winner===f.winner);
    const useSweep=Boolean(sweep && new URL(location.href).searchParams.get('allocation')==='sweep');
    function baseSlots(b){
      return useSweep?(sweeps.find(row=>row.winner===b.winner)?.card||b.card):b.card;
    }
    const download=third?thirdDownload:secondDownload;
    const startingTime=third?research.startsAt:f.startsAt;
    const title='Stage '+stage;
    const opponent=side=>side==='Natus Vincere'?'NAVI':side;
    const displayRecord=r=>String(r||'—').replace(/[-−–—]/g,'–');
    const sealDate=utc=>new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'}).format(new Date(utc));
    const logos=new Map();
    for(const e of globalThis.PickLab.allEvents)for(const [name,file] of Object.entries(e.logos||{}))logos.set(name,file);
    for(const [name,slug] of Object.entries({'FUT ESPORTS':'fut-esports','Nemiga Gaming':'nemiga','G2 Esports':'g2-esports','The One':'the-one','Natus Vincere':'natus-vincere','Astralis':'astralis','The MongolZ':'the-mongolz'}))logos.set(name,'logos/'+slug+'.png');
    for(const [name,slug] of Object.entries({'Team Vitality':'vitality','MOUZ':'mouz','FURIA':'furia','Aurora Gaming':'aurora-gaming','Team Spirit':'spirit','BB TEAM':'betboom','Team Falcons':'falcons','Legacy':'legacy'}))logos.set(name,'logos/'+slug+'.png');
    function team(i){
      const name=teams[i],src=logos.get(name);
      const badge=src?'<img class="team-logo" alt="" src="'+esc(src)+'">':'<span class="team-initial" aria-hidden="true">'+esc(name.slice(0,2).toUpperCase())+'</span>';
      return '<span class="team-ident">'+badge+'<span class="team-text">'+esc(name)+'</span></span>';
    }
    const summary=esc(third && results.resolvedWinner
      ? '模型用 11 月 2 日 Valve 积分、赛前比赛和赛会首发估计实力，再按同一选手核心在前两阶段的实际胜负与赛前预期之差修正。按本届 16 队种子模拟全 BO3 瑞士轮，得出各队全胜、普通晋级和全败的概率。'
      : third?research.methodSummary:f.methodSummary);
    let locks=[],left=0,right=8,manual=null,scenarioResult=null;
    let secondView='A';
    const slots=()=>manual||scenarioResult?.card||baseSlots(f);
    const probabilities=()=>scenarioResult?.probs||f.probabilities;
    const view=()=>['bracket','duel','verify'].includes(location.hash.slice(1))?location.hash.slice(1):'picks';
    function options(exclude){return teams.map((t,i)=>i===exclude?'':'<option value="'+i+'">'+esc(t)+'</option>').join('');}
    function branchPicker(){
      const buttons=alternatives.map(row=>{
        const active=row===f;
        return '<button type="button" data-major-winner="'+esc(row.winner)+'" aria-pressed="'+active+'"><b>'+esc(opponent(row.winner))+' 晋级</b><small>条件预测</small></button>';
      }).join('');
      const expl='截至北京时间 '+esc(sealDate(results.asOf))+'，末场胜者待确认。选择晋级队，查看对应预测。';
      return '<section class="panel major-branch-panel"><div><h2>Stage 2 末场结果</h2><p>'+expl+'</p></div><div class="major-branches" role="group" aria-label="选择晋级情景">'+buttons+'</div></section>';
    }
    function scoreSecond(){
      const choices={A:f.card,B:f.baseCard}, names={A:'A · 计入 Stage 1',B:'B · 赛前实力对照'};
      // A 2–2 team can still go through as an ordinary qualifier or exit at 2–3.
      const terminal=[[3,0,0],[3,1,1],[3,2,1],[0,3,2],[1,3,3],[2,3,3]];
      function outcome(i,slot){
        const [w,l]=displayRecord(results.records[i]).split('–').map(Number);
        const ends=terminal.filter(([a,b])=>a>=w && b>=l && (w<3 || a===w&&b===l) && (l<3 || a===w&&b===l));
        return ends.every(([, ,c])=>c===slot)?'hit':ends.some(([, ,c])=>c===slot)?'pending':'miss';
      }
      function summaryFor(card){
        const marks=card.map((slot,i)=>slot<3?outcome(i,slot):'unused');
        return {hit:marks.filter(m=>m==='hit').length,pending:marks.filter(m=>m==='pending').length};
      }
      const card=choices[secondView];
      const totals=summaryFor(card), tabs=Object.keys(choices).map(k=>{
        const counts=summaryFor(choices[k]);
        return '<button type="button" data-major-archive="'+k+'" aria-pressed="'+(secondView===k)+'">'+names[k]+'　'+counts.hit+'/10'+(counts.pending?' · '+counts.pending+' 格待定':'')+'</button>';
      }).join('');
      const grid=columns(card,(i,k)=>{
        const mark=outcome(i,k);
        return '<div class="ticket-team result-team">'+team(i)+'<span class="pick-outcome '+mark+'">'+({hit:'✓ 命中',miss:'× 落空',pending:'待定'}[mark])+' · '+displayRecord(results.records[i])+'</span></div>';
      });
      const verdict=totals.hit>=5?'已过关':totals.hit+totals.pending<5?'未过关':'过关待定';
      const breakdown=results.resolvedWinner?['3–0','普通晋级','0–3'].map((label,k)=>{
        const indices=card.flatMap((slot,i)=>slot===k?[i]:[]);
        return label+' '+indices.filter(i=>outcome(i,k)==='hit').length+'/'+indices.length;
      }).join(' · '):'';
      return '<section class="panel ticket archive-ticket"><div class="ticket-head"><div><h2>Stage 2 封存预测成绩</h2><p>11 月 27 日赛前封存 · '+(results.resolvedWinner?'全部赛果已确认':'按已完赛场次计分')+'</p></div><strong class="score-verdict">'+verdict+' · '+totals.hit+'/10</strong></div>'+
        '<div class="major-score-tabs" role="group" aria-label="切换 Stage 2 封存预测">'+tabs+'</div>'+grid+
        '<div class="ticket-foot"><span>'+(breakdown||'普通晋级只计 3–1 和 3–2。')+'</span><a href="'+esc(results.webFile||download)+'" download>下载'+(results.webFile?'逐格计分':'赛前预测')+'</a></div></section>';
    }
    function duel(){
      const evidence=[left,right].map(i=>{
        const t=f.teams[i],update=t.stage1Update;
        const form=third?(t.stage2Record?'Stage 2 '+esc(displayRecord(t.stage2Record)):'Stage 3 直邀'):(update?.series?'Stage 1 实际赢 '+update.wins+' 场，赛前预期 '+update.expectedWins.toFixed(1)+' 场':'Stage 2 直邀');
        return '<li><b>'+esc(teams[i])+'</b> · Valve '+t.points+' 分 · '+form+'<br>首发：'+t.roster.map(esc).join('、')+'</li>';
      }).join('');
      return '<section class="panel"><div class="panel-head"><h2>'+title+' 两队交手胜率</h2></div><div class="panel-body"><div class="duel-teams"><label>左侧战队<select id="major-left">'+options(right)+'</select></label><span>VS</span><label>右侧战队<select id="major-right">'+options(left)+'</select></label></div>'+
      (third?['bo3']:['bo1','bo3']).map(bo=>{const p=f.matrix[bo][left][right];return '<div class="duel-format"><h3>'+bo.toUpperCase()+'</h3><div class="duel-values"><strong>'+pct(p)+'</strong><strong>'+pct(1-p)+'</strong></div><div class="duel-bar"><i style="width:'+pct(p)+'"></i></div></div>';}).join('')+
      '<h3>赛前阵容与本届表现</h3><ul>'+evidence+'</ul><p>'+summary+'</p></div></section>';
    }
    function probabilityTable(){
      const rows=probabilities().map((p,i)=>'<tr><td>'+(i+1)+'</td><td><button type="button" class="team-name team-link" data-major-duel="'+i+'">'+team(i)+'</button></td>'+p.slice(0,3).map(x=>'<td>'+pct(x)+'</td>').join('')+'<td>'+esc((third?f.teams[i].stage2Record:f.teams[i].stage1Record)||'直邀')+'</td></tr>').join('');
      return '<section class="panel prob-panel"><div class="panel-head"><div><h2>各队'+(!third&&results?'赛前':'')+'战绩概率</h2><p>按本阶段种子排序，点击队名查看对阵。</p></div></div><div class="table-wrap"><table class="prob-table"><thead><tr><th>种子</th><th>战队</th><th>3–0</th><th>3–1 / 3–2</th><th>0–3</th><th>Stage '+(stage-1)+'</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>';
    }
    function picks(){
      if(!third && results && !scenarioResult && !manual)return '<div class="picks-home">'+scoreSecond()+probabilityTable()+'</div>';
      const html=columns(slots(),i=>'<button type="button" data-major-swap="'+i+'" class="ticket-team">'+team(i)+'</button>');
      const note=manual?'手动换位':scenarioResult?'按已指定赛果重新模拟':useSweep?'赛前换位对照':'赛前推荐';
      const simulated=manual?'':pct(scenarioResult?scenarioResult.pass:useSweep?sweep.pass:f.passProbability);
      const rateLabel=third&&sweep&&!scenarioResult?(useSweep?'三组模拟平均过关率':'封存时模拟过关率'):'模拟过关率';
      const tabs=sweep&&!manual&&!scenarioResult?'<div class="major-score-tabs" role="group" aria-label="选择 3–0 填法">'+
        '<button type="button" data-major-allocation="group" aria-pressed="'+(!useSweep)+'">分组填法 · 正式封存</button>'+
        '<button type="button" data-major-allocation="sweep" aria-pressed="'+useSweep+'">按本届 3–0 概率换位</button></div>':'';
      const footer=manual||scenarioResult?'<button type="button" class="text-button" data-major-reset>恢复'+(useSweep?'赛前换位对照':'赛前预测')+'</button>':
        '<a href="'+(useSweep?'forecasts/singapore-stage3-sweep-2026-12-01.json':download)+'" download>'+(useSweep?'下载换位对照':'下载赛前预测')+'</a>';
      return '<div class="picks-home"><section class="panel ticket"><div class="ticket-head"><div><h2>'+title+' 预测'+(third?' · '+esc(opponent(f.winner))+' 晋级':'')+'</h2><p>'+note+(third?' · 全 BO3':'')+' · 10 格中命中 5 格即可过关'+(simulated?' · '+rateLabel+' '+simulated:'')+'</p></div></div>'+tabs+html+'<div class="ticket-foot"><span>点队名换队</span>'+
        footer+'</div></section>'+probabilityTable()+'</div>';
    }
    function sources(){
      return ((third?research.sources:f.sources)||[]).map(src=>{const url=typeof src==='string'?src:src.url;
        return /^https?:\/\//.test(url)?'<li><a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(src.label||src.title||new URL(url).hostname)+'</a></li>':'';}).join('');
    }
    function verify(){
      const projectUrl=location.hostname.endsWith('.chatgpt.site')?'downloads/pickem-lab.zip':'https://github.com/FanQAQ/cs2-singapore-major-2026-pickem-predictor/archive/refs/heads/main.zip';
      return '<section class="panel"><div class="panel-head"><h2>'+title+' 数据来源与赛前预测下载</h2></div><div class="panel-body"><p>'+summary+'</p><p><a href="'+download+'" download>下载'+(third?'两种情景的':'')+'十格选择、16 队概率与胜率矩阵</a> · <a href="'+projectUrl+'">下载项目与回测数据</a></p><ul class="sources">'+sources()+'</ul></div></section>';
    }
    function sidebar(){
      const aside=document.querySelector('.history-sidebar');
      if(third){
        const other=alternatives.find(b=>b.winner!==f.winner);
        const selected=(b,k)=>b.teams.filter((_,i)=>baseSlots(b)[i]===k).map(t=>t.name);
        const changed=other && !results.resolvedWinner?labels.map((label,k)=>{
          const previous=selected(other,k),now=selected(f,k);
          const added=now.filter(t=>!previous.includes(t)),removed=previous.filter(t=>!now.includes(t));
          return added.length?'<li><b>'+label+'</b>　'+esc(removed.join('、'))+' → '+esc(added.join('、'))+'</li>':'';
        }).join(''):'';
        const changes=f.card.filter((slot,i)=>slot!==f.baseCard[i]).length;
        const priorDiff=f.teams.map((t,i)=>({name:t.name,delta:f.probabilities[i][0]+f.probabilities[i][1]-f.baseProbabilities[i][0]-f.baseProbabilities[i][1]}))
          .sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0];
        const fixed=f.audit.pairedSeeds[0].frozenCardsOnAdjusted;
        const comparison=sweep?'<h3>3–0 位置怎么填？</h3><p>在预测晋级的八队中，'+
          sweep.card.flatMap((slot,i)=>slot===0?[esc(teams[i])+'（'+pct(f.probabilities[i][0])+'）']:[]).join('、')+
          '的 3–0 概率最高。三组独立模拟让两套填法走相同的瑞士轮路径，封存分组填法的平均过关率为 '+pct(sweep.officialPass)+'，把这两队换入全胜位后为 '+pct(sweep.pass)+'。</p>':'';
        aside.innerHTML='<div class="history-heading"><h2 id="history-title">这份预测怎么选</h2></div><div class="panel-body"><p>'+summary+'</p>'+
          comparison+
          (other && !results.resolvedWinner?'<h3>与 '+esc(opponent(other.winner))+' 晋级相比</h3>'+(changed?'<ul class="major-changes">'+changed+'</ul>':'<p>两种情景的十格相同。</p>'):'')+
          '<h3>前两阶段的影响</h3><p>固定参赛名单和种子，加入本届表现后，封存分组填法'+(changes?'有 '+changes+' 支队伍的位置变化。':'的十格选择相同。')+esc(priorDiff.name)+' 的模拟晋级概率'+(priorDiff.delta>=0?'上调':'下调')+' '+(100*Math.abs(priorDiff.delta)).toFixed(1)+' 个百分点。</p>'+
          '<details class="major-allocation"><summary>同一套胜率，换填法会怎样？</summary><p>主种子独立验证中，分组填法的模拟过关率为 '+pct(fixed.withStages.pass)+'，旧版普通填法为 '+pct(fixed.standardAllocation.pass)+'。两份结果使用相同的对局胜率和模拟路径。</p></details>'+
          '<div class="major-history-links"><a href="'+stageURL(1)+'">Stage 1 实际命中</a><a href="'+stageURL(2)+'">Stage 2 封存成绩</a></div></div>';
        return;
      }
      if(results){
        const decider=results.decider;
        const finish=decider?esc(opponent(decider.winner))+' 以 '+esc(decider.winnerMaps)+'–'+esc(decider.loserMaps)+' 击败 '+esc(opponent(decider.loser))+'，拿到最后一个晋级名额。':
          results.resolvedWinner?'胜者为 '+esc(opponent(results.resolvedWinner))+'。':'NAVI 与 The MongolZ 的胜负决定最后一席。';
        const conditions=(results.alternatives||[]).filter(a=>!results.resolvedWinner||a.winner===results.resolvedWinner).map(a=>
          '<li>'+esc(opponent(a.winner))+' 晋级 · A '+a.A+'/10，B '+a.B+'/10</li>').join('');
        aside.innerHTML='<div class="history-heading"><h2 id="history-title">Stage 2 末场与预测成绩</h2></div><div class="panel-body"><p>'+finish+'</p><ul class="major-changes">'+conditions+'</ul><p>来源为 PGL 赛果，截至北京时间 '+esc(sealDate(results.asOf))+'。</p>'+
          '<a href="'+esc(results.source)+'" target="_blank" rel="noopener noreferrer">核对 PGL 赛果 ↗</a><div class="major-history-links"><a href="'+stageURL(3)+'">查看 Stage 3 预测</a><a href="'+stageURL(1)+'">Stage 1 实际命中</a></div></div>';
        return;
      }
      const changes=f.card.map((v,i)=>v===f.baseCard[i]?'':'<li>'+esc(teams[i])+'：'+(labels[f.baseCard[i]]||'未入选')+' → '+(labels[v]||'未入选')+'</li>').join('');
      const hundred=teams.indexOf('100 Thieves'),fly=teams.indexOf('FlyQuest');
      const zeroNote=hundred>=0&&fly>=0&&f.card[hundred]===2?'<h3>为什么 0–3 选 100 Thieves？</h3><p>模型给 100 Thieves 的 0–3 概率为 '+pct(f.probabilities[hundred][2])+'，FlyQuest 为 '+pct(f.probabilities[fly][2])+'。沿用的填法先确定八支晋级队，再从其余队伍里取种子最低的两支填 0–3。</p>':'';
      aside.innerHTML='<div class="history-heading"><h2 id="history-title">Stage 1 对这份预测的影响</h2></div><div class="panel-body"><p>'+summary+'</p>'+
        (changes?'<h3>加入首阶段表现后</h3><ul class="major-changes">'+changes+'</ul><p>三组种子对这一换位的支持并不一致，两队接近。</p>':'<p>同批模拟路径下，加入首阶段表现前后十格选队相同。</p>')+zeroNote+
        '<a href="'+stageURL(1)+'">查看 Stage 1 实际命中</a></div>';
    }
    function board(){
      const path=CS.scenario(locks);
      for(const r of path.rounds)for(const m of r.matches){
        if(third)m.bo=3;
        m.probability=f.matrix[m.bo===3?'bo3':'bo1'][m.a][m.b];
      }
      return SwissBoard.render({path,teamNames:teams,teamMarkup:team,allBo3:third});
    }
    let swap=null;
    const dialog=byId('team-dialog');
    function render(){
      const name=view();
      workspace.dataset.view=name;
      document.querySelector('.history-sidebar').hidden=name!=='picks';
      for(const button of document.querySelectorAll('.workspace-tabs button'))button.setAttribute('aria-pressed',String(button.dataset.view===name));
      stagePicker(stage,name);
      workspace.innerHTML=(third&&!results.resolvedWinner?branchPicker():'')+(name==='picks'?picks():name==='duel'?duel():name==='bracket'?board():verify());
      if(name==='bracket')SwissBoard.mount(workspace);
      if(name==='duel'){byId('major-left').value=left;byId('major-right').value=right;}
      workspace.setAttribute('aria-busy','false');
    }
    for(const b of document.querySelectorAll('.workspace-tabs button'))b.onclick=()=>{location.hash=b.dataset.view;};
    byId('close-dialog').onclick=()=>dialog.close();
    byId('dialog-teams').onclick=e=>{
      const b=e.target.closest('[data-major-candidate]');if(!b)return;
      const index=Number(b.dataset.majorCandidate);
      manual=slots().slice();
      [manual[swap],manual[index]]=[manual[index],manual[swap]];
      dialog.close();render();
    };
    workspace.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-major-allocation')){
        const next=b.dataset.majorAllocation==='sweep';
        if(sweep && useSweep!==next){
          const url=new URL(stageURL(3,view()));
          if(next)url.searchParams.set('allocation','sweep');
          else url.searchParams.delete('allocation');
          location.assign(url.href);
        }
      }else if(b.hasAttribute('data-major-winner')){
        if(b.dataset.majorWinner!==f.winner){
          const url=new URL(stageURL(3,view()));url.searchParams.set('winner',b.dataset.majorWinner);location.assign(url.href);
        }
      }else if(b.hasAttribute('data-major-archive')){
        secondView=b.dataset.majorArchive;render();
      }else if(b.hasAttribute('data-major-duel')){
        left=Number(b.dataset.majorDuel);if(left===right)right=(left+8)%16;location.hash='duel';
      }else if(b.hasAttribute('data-major-swap')){
        swap=Number(b.dataset.majorSwap);byId('dialog-title').textContent='替换 '+teams[swap];
        byId('dialog-teams').innerHTML=teams.map((t,i)=>'<button type="button" class="dialog-team" data-major-candidate="'+i+'"'+(swap===i?' disabled':'')+'>'+team(i)+' <span class="small-tag">'+(labels[slots()[i]]||'未入卡')+'</span></button>').join('');
        dialog.showModal();
      }else if(b.dataset.action==='clear-locks'||b.hasAttribute('data-major-reset')){
        locks=[];manual=null;scenarioResult=null;render();
      }else if(b.hasAttribute('data-lock')){
        const {lock,lockRound,match}=b.dataset,r=Number(lockRound),i=Number(match),t=Number(lock);
        const current=CS.scenario(locks).rounds[r-1]?.matches[i];if(!current)return;
        locks=CS.setWinner(locks,r,i,current.winner===t?null:t);manual=null;
        scenarioResult=locks.some(row=>row.some(Number.isInteger))?CS.run(f.matrix,4000,33719,locks,{seedConditionalCard:true}):null;
        render();
      }
    };
    workspace.onchange=e=>{
      if(e.target.id==='major-left')left=Number(e.target.value);
      else if(e.target.id==='major-right')right=Number(e.target.value);
      else return;
      render();byId(e.target.id)?.focus();
    };
    document.querySelector('.strategy-board').classList.add('major-stage-two');
    document.querySelector('.method-panel').hidden=true;
    document.querySelector('.stage-tag').textContent=title.toUpperCase();
    byId('mode-label').textContent=third?(results.resolvedWinner?'赛前预测':'条件预测'):results?(results.resolvedWinner?'已完赛 · 封存预测计分':'末场待确认 · 封存预测计分'):'赛前预测';
    byId('metadata').textContent='16 支战队 · 8 席晋级'+(third?' · 全 BO3':'');
    const opener=document.querySelector('.event-opener'), time=opener.querySelector('time');
    const start=new Date(startingTime);
    if(Number.isFinite(+start)){
      const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Shanghai'}).formatToParts(start).map(p=>[p.type,p.value]));
      time.dateTime=start.toISOString();time.textContent=parts.month+'.'+parts.day+' '+parts.hour+':'+parts.minute;
      opener.setAttribute('aria-label',title+' 首场北京时间 '+time.textContent+'，查看官方赛程');
    }else opener.hidden=true;
    sidebar();render();window.addEventListener('hashchange',render);
  }
  globalThis.CurrentMajor={stagePicker,scorecard,selectArchive,archiveCard,urlStage,mountLaterStage,hits,data};
})();
