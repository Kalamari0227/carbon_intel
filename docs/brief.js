'use strict';
const feedUrl='https://carbon-intelligence.srv1716940.hstgr.cloud/public/updates.json';
let ref,edition,online=false;
const entries=Object.entries;
const kst=s=>s?new Date(Date.parse(s)+32400000).toISOString().slice(0,16).replace('T',' ')+' KST':'확인 전';
const readJson=async url=>{
  const res=await fetch(url,{credentials:'omit',cache:'no-cache',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Error('자료 응답 오류');
  return res.json();
};
async function loadPublic(){
  try{
    [ref,edition]=await Promise.all([readJson('./insights.json'),readJson('./updates.json')]);
    counts();
    if(location.origin!=='https://kalamari0227.github.io')return;
    refreshPublic();
    setInterval(()=>{if(!document.hidden)refreshPublic();},900000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-Date.parse(edition.generated)>3600000)refreshPublic();});
  }catch{ref=null;}
}
function counts(){
  for(const [key,count] of entries({analysis:Object.keys(ref.topics).length,company:Object.keys(ref.metrics).length,us:edition.notices.length}))
    by('tab-'+key).querySelector('span').textContent=count;
}
async function refreshPublic(){
  try{
    const next=await readJson(feedUrl);
    if(next.format!==1||!next.days?.length||!next.weeks?.length||!next.notices?.length||Date.parse(next.generated)<Date.parse(edition.generated))throw Error();
    const changed=['days','weeks','notices','issues','checks','agenda'].some(k=>JSON.stringify(next[k])!==JSON.stringify(edition[k]));
    edition=next;online=true;counts();
    if(changed&&mode==='brief'&&!location.hash.includes('?')&&window.scrollY<20){
      activate();
    }else if(changed&&newTabs.includes(mode)&&!by('refreshNotice')){
      const b=makeButton('새 자료 보기',()=>activate(),'more');
      b.id='refreshNotice';by('reports').prepend(b);
    }
  }catch{online=false;}
  if(newTabs.includes(mode))feedStamp();
}
function feedStamp(){
  const old=Date.now()-Date.parse(edition.generated)>7200000;
  by('stamp').textContent=mode==='company'?'공시 지표 검토 기준 2026-12-27':
    (old?'갱신 지연 · 마지막 공개본 ':online?'자동 갱신 · ':'저장된 공개본 ')+kst(edition.generated);
}
const container=(cls='',...nodes)=>{const box=el('div','',cls);box.append(...nodes);return box;};
const note=t=>el('p',t,'note');
const para=(title,text)=>container('explain',el('h3',title),el('p',text));
const navLink=(t,url)=>internal(t,url,'more');
function picker(title,choices,value,fn){
  const s=el('select');s.setAttribute('aria-label',title);
  for(const [k,v] of choices)s.add(new Option(v,k));
  s.value=value;s.onchange=()=>fn(s.value);return s;
}
function searchBox(label,fn){
  const i=el('input');i.type='search';i.placeholder=label;i.setAttribute('aria-label',label);i.oninput=()=>fn(i.value);return i;
}
function matches(q,...fields){
  const text=fields.join(' ').toLowerCase().normalize('NFKC');
  return q.trim().toLowerCase().normalize('NFKC').split(/\s+/).every(k=>text.includes(k));
}
function download(name,lines){
  const a=el('a');a.download=name+'.txt';
  const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\n')],{type:'text/plain;charset=utf-8'}));
  a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const reviewedTitles={'32026R2859':'포장재 생산자책임 대리인 관련 조치','32026R2819':'철강 관세할당 배분 규정','32026R2756':'열연 스테인리스 강판·코일 반덤핑 조치'};
function eventName(e){
  const label=reviewedTitles[e.code]||content.policies.flatMap(p=>p.docs).find(d=>d.id===e.code)?.label;
  return label?label+' · '+e.stage:e.stage;
}
const docUrl=code=>/^\d+$/.test(code)?'https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/'+encodeURIComponent(code)+'_en':
  'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:'+encodeURIComponent(code);
const usUrl=n=>'https://www.govinfo.gov/content/pkg/FR-'+encodeURIComponent(n.day)+'/html/'+encodeURIComponent(n.code)+'.htm';
const mapTopic=k=>({quota:'steel',origin:'steel',remedy:'remedies','wind-tower':'remedies',goes:'power',circular:'materials',alloy:'materials','packaging-call':'ppwr'})[k]||k;
const euName=k=>ref.profiles[k]?.title||ref.topics[k]?.title||'기타';
const metricLink=k=>{
  const f=ref.metrics[k];
  return internal(f.label+'  ·  '+f.value+'  /  '+f.period,'company/'+k);
};
function lastCheck(key){
  const c=edition.checks[key];
  return note((c.delayed?'조회 지연 · ':'')+'최근 확인 '+kst(c.at));
}
function renderPublic(tab,id,params){
  const root=by('reports');root.replaceChildren();
  if(!ref){root.append(note('분석 자료를 열 수 없습니다. 기존 자료실은 위 메뉴에서 이용할 수 있습니다.'));return;}
  feedStamp();
  if(tab==='brief')briefPage(root,id,params);
  if(tab==='analysis')analysisPage(root,id,params);
  if(tab==='company')companyPage(root,id);
  if(tab==='us')usPage(root,id);
  if(tab==='search')searchPage(root);
}
function briefPage(root,id,params){
  const views={daily:'일일 브리핑',weekly:'EU 주간 비교',kotra:'KOTRA 호별 비교',peers:'글로벌 철강사 비교'};
  const view=Object.hasOwn(views,id)?id:'daily';
  const bar=container('switches');
  for(const [k,v] of entries(views)){
    const a=internal(v,'brief/'+k,'choice');if(k===view)a.setAttribute('aria-current','page');bar.append(a);
  }
  root.append(bar);
  if(view==='peers')return peerComparison(root);
  if(view==='weekly')return weekly(root,params.get('week'));
  if(view==='kotra')return kotra(root);
  const d=edition.days.find(x=>x.day===params.get('day'))||edition.days[0];
  const prior=edition.days[edition.days.indexOf(d)+1];
  const day=picker('브리핑 기준일',edition.days.map(e=>[e.day,e.day]),d.day,v=>location.hash='brief/daily?day='+v);
  const report=[d.day+' 철강·탄소 통상 브리핑','공개 자료 기반의 검토 가설입니다. 회사의 공식 입장이 아닙니다.'];
  const top=container('reporttop',container('',el('p','POSCO  /  공개 자료 분석','kicker'),el('h2','우선 검토할 세 가지 쟁점')),
    container('tools',day,makeButton('요약 저장 ↓',()=>download('Carbon-'+d.day,report))));
  const cards=container('picks');
  d.picks.forEach((key,n)=>{
    const t=ref.topics[key],s=d.choices[key],a=internal('','analysis/'+key+'?day='+d.day,'priority');
    const fresh=prior&&!prior.picks.includes(key);
    a.append(container('row',el('span','0'+(n+1),'rank'),pill(fresh?'직전 판 대비 신규':t.sector,fresh?'warm':'teal')),
      el('h3',t.title),el('p',t.channel),el('strong',s?'AI 검토 가설 · '+s+' →':'관련 근거 확인 →'));
    cards.append(a);
    report.push('',(n+1)+'. '+t.title,t.channel,'위험 가설 · '+t.risk,'기회 가설 · '+t.opportunity,
      '검토 제안 · '+t.action,...t.metrics.map(k=>{const m=ref.metrics[k];return m.label+' '+m.value+' · '+m.period+' · '+ref.sources[m.doc].url;}));
  });
  root.append(top,cards,note('분석 기준일 '+d.day+' · AI가 선택한 가설과 공개 지표를 함께 봅니다. 우선순위는 실제 손실이나 수주 가능성을 뜻하지 않습니다.'));
  const left=container('panel',container('row',el('h3','EU 이번 주 기록'),navLink('주간 비교 →','brief/weekly')));
  const w=edition.weeks[0];left.append(note(w.start+' ~ '+w.end+' · 브뤼셀 기준'));
  for(const t of w.topics.slice(0,4))left.append(internal(eventName(t.items[0])+'  ('+t.items[0].day+')','brief/weekly?week='+w.start));
  if(!w.topics.length)left.append(note('이번 주 확인된 새 기록이 없습니다.'));
  const right=container('panel',container('row',el('h3','미국 통상 공고'),navLink('전체 보기 →','us')),lastCheck('us'));
  for(const n of edition.notices.slice(0,3))right.append(internal(n.day+' · '+ref.products[n.product]+' '+n.kind+' '+n.stage,'us/'+n.code+'-'+n.product));
  root.append(container('pair',left,right));
  const next=allEvents().slice(0,4);
  const deadlines=edition.agenda.filter(e=>Date.parse(e.at)>=Date.now());
  if(deadlines.length){
    const calls=container('panel',el('h3','EU 주간 조회에서 확인한 의견 마감'),lastCheck('eu'));
    for(const e of deadlines)calls.append(officialRow(e));
    root.append(calls);
  }
  const calendar=container('panel',container('row',el('h3','다가오는 일정'),navLink('일정 전체 →','agenda')),note('정책 목록 게시 기준 '+content.asof.slice(0,10)));
  for(const e of next)calendar.append(eventRow(e,e.policy));
  root.append(calendar);
}
function officialRow(e){
  let label=e.day+' · '+eventName(e)+' · '+e.code;
  if(e.at)label+=' · 브뤼셀 '+e.at.slice(0,19).replace('T',' ')+' / 한국 '+e.korea.slice(0,19).replace('T',' ');
  return link(label,docUrl(e.code),'sourceLine');
}
function weekly(root,selected){
  const w=edition.weeks.find(x=>x.start===selected)||edition.weeks[0];
  const choice=picker('주간 비교 기간',edition.weeks.map(x=>[x.start,x.start+' ~ '+x.end]),w.start,v=>location.hash='brief/weekly?week='+v);
  root.append(container('reporttop',container('',el('h2','EU 공식 기록의 변화'),lastCheck('eu')),choice));
  if(!w.topics.length)root.append(note('이 기간에 확인된 새 기록이 없습니다.'));
  for(const t of w.topics){
    const p=ref.profiles[t.key],key=mapTopic(t.key);
    const box=container('panel',container('row',el('h3',euName(t.key)),pill(t.prior.length?'연속 관찰':'직전 주 기록 없음','teal')));
    const pair=container('pair');
    for(const [title,events] of [['선택한 주',t.items],['직전 주',t.prior]]){
      const col=container('compare',el('strong',title));
      for(const e of new Map(events.map(e=>[JSON.stringify(e),e])).values())col.append(officialRow(e));
      if(!events.length)col.append(note('추적 범위에서 확인된 기록이 없습니다.'));
      pair.append(col);
    }
    box.append(pair);
    if(p)box.append(para('영향 가설',p.impact),para('검토 제안',p.action));
    if(ref.topics[key])box.append(navLink('주제별 분석 →','analysis/'+key));
    root.append(box);
  }
}
function kotra(root){
  root.append(container('reporttop',container('',el('h2','브뤼셀 경제통상 브리핑'),lastCheck('koebag')),navLink('기존 브리핑 목록 →','trade?kind=briefing')),
    note('재독한국경제인협회 배포가 확인된 호만 발행월 기준으로 비교합니다. 주제는 자체 분류이며 호별 기사 전체를 뜻하지 않습니다.'));
  edition.issues.forEach((r,i)=>{
    const prev=edition.issues[i+1],compare=prev&&prev.issue.slice(0,2)===r.issue.slice(0,2)&&Number(prev.issue.slice(3))+1===Number(r.issue.slice(3));
    const box=container('panel',container('row',el('h3',r.issue+'호 · '+r.month),link('협회 게시물','https://www.koebag.org/?kboard_content_redirect='+Number(r.bulletin))));
    if(!r.topics.length)box.append(note('공개 분류에 맞는 주제가 없습니다.'));
    for(const k of r.topics){
      const key=mapTopic(k),title=euName(k)+(compare?(prev.topics.includes(k)?' · 연속 주제':' · 직전 호 대비 신규'):'');
      box.append(ref.topics[key]?internal(title,'analysis/'+key):el('p',title));
    }
    if(compare){const missing=prev.topics.filter(k=>!r.topics.includes(k));if(missing.length)box.append(note('직전 호에서만 확인 · '+missing.map(euName).join(', ')));}
    root.append(box);
  });
}
function explorer(root,{title,rows,id,placeholder,choices,detail,extra,route}){
  const list=container('resultList'),box=container('panel reading'),count=note('');
  box.tabIndex=-1;
  const input=searchBox(placeholder,filter),select=picker('분류',choices,'',filter);
  const clear=makeButton('초기화',()=>{input.value=select.value='';filter();},'more');
  const pane=container('panel side',container('tools',input,select),container('row summary',count,clear),list);
  root.append(container('reporttop',el('h2',title),extra||note('')),container('layout',pane,box));
  let active=id,filtered=[];
  function show(row,click=false){
    box.replaceChildren();box.scrollTop=0;
    if(!row){box.append(note('검색 조건에 맞는 결과가 없습니다.'));return;}
    active=row.key;
    for(const b of list.children)b.setAttribute('aria-pressed',b.dataset.id===active);
    detail(box,row);
    if(click){
      history.replaceState(null,'','#'+route(row));
      if(matchMedia('(max-width:790px)').matches){box.focus({preventScroll:true});box.scrollIntoView({block:'start'});}
    }
  }
  function filter(){
    filtered=rows.filter(r=>(!select.value||r.group===select.value)&&matches(input.value,r.title,r.label,r.sub,r.text));
    clear.hidden=!(input.value||select.value);
    count.textContent=filtered.length+'건 / 전체 '+rows.length+'건';
    list.replaceChildren();
    for(const r of filtered){
      const b=makeButton('',()=>show(r,true),'pick');b.dataset.id=r.key;
      b.append(container('tagline',el('span',r.label,'agency'),el('span',r.badge||'','tiny')),el('strong',r.title),note(r.sub));list.append(b);
    }
    show(filtered.find(r=>r.key===active)||filtered[0]);
    const selected=list.querySelector('[aria-pressed=true]');
    list.scrollTop=selected?selected.offsetTop:0;
  }
  filter();
  if(id&&matchMedia('(max-width:790px)').matches)requestAnimationFrame(()=>box.scrollIntoView({block:'start'}));
}
function groups(rows,label){return [['',label],...Array.from(new Set(rows.map(r=>r.group)),v=>[v,v])];}
function analysisPage(root,id,params){
  const day=edition.days.find(d=>d.day===params.get('day'))||edition.days[0];
  const order=[...new Set([...day.picks,...Object.keys(ref.topics)])];
  const rows=order.map(key=>{
    const t=ref.topics[key],s=day.choices[key];
    return {key,title:t.title,group:t.sector,label:t.sector,sub:s?'AI 선택 · '+s:'검토 가설 2개',badge:day.picks.includes(key)?'우선 검토':'',text:[t.question,t.risk,t.action,t.opportunity,key,...Object.keys(t.options)].join(' ')};
  });
  const extra=picker('분석 기준일',edition.days.map(d=>[d.day,d.day]),day.day,v=>location.hash='analysis/'+(location.hash.split('?')[0].split('/')[1]||'')+'?day='+v);
  explorer(root,{title:'철강산업 영향 분석',rows,id,placeholder:'주제 또는 검토 조건 검색',choices:groups(rows,'전 분야'),extra,route:r=>'analysis/'+r.key+'?day='+day.day,
    detail(box,r){
      const t=ref.topics[r.key],s=day.choices[r.key];
      box.append(pill('검토 가설','teal'),el('h2',t.title),el('p',t.question,'lead'),note('가설 선택 기준 '+day.day+' · 지표와 관련 자료는 현재 공개본 기준입니다.'));
      const facts=group(box,'관련 공개 지표');
      for(const k of t.metrics)facts.append(metricLink(k));
      box.append(para('영향 경로',t.channel),para('위험 가설',t.risk),para('기회 가설',t.opportunity),para('대응 제안 · '+t.when,t.action));
      const tests=group(box,'가설을 확인하는 방법');
      tests.append(note(s?'공개 자료를 바탕으로 AI가 우선 검토할 조건을 선택했습니다.':'현재 판본에서 AI가 선택한 조건은 없습니다.'));
      for(const [key,[condition,check]] of entries(t.options).sort(([a],[b])=>Number(b===s)-Number(a===s))){
        const d=el('details');d.open=key===s;
        d.append(el('summary',(key===s?'AI 선택 · ':'')+key),el('p',condition),el('p',check));tests.append(d);
      }
      const sources=group(box,'관련 자료와 공식 근거');
      if(['decarbon','transition','materials','outlook'].includes(r.key))sources.append(internal('글로벌 철강사 전기로 비교','brief/peers'));
      if(lookup(r.key))sources.append(internal('EU 정책과 일정 · '+t.title,'policies/'+r.key));
      const topic=({outlook:'steel','wind-orders':'power',construction:'power',automotive:'steel',cert:'decarbon'})[r.key]||r.key;
      const links=content.industry.filter(v=>v.topics.includes(topic)).slice(0,3);
      if(r.key==='remedies')sources.append(internal('미국 관보에서 사건번호 확인','us'));
      for(const x of links)sources.append(internal(x.title,'industry/'+x.id));
      for(const x of content.trade.filter(v=>v.policies.includes(r.key)).slice(0,2))sources.append(internal(x.title,'trade/'+x.id));
      box.append(makeButton('분석 저장 ↓',()=>download(t.title,[day.day+' · '+t.title,'공개 정보 기반 가설',t.question,t.channel,t.risk,t.opportunity,t.action,...(s?[s,...t.options[s]]:[]),...t.metrics.map(k=>{const f=ref.metrics[k];return [f.period,f.scope,f.label,f.value,ref.sources[f.doc].url].join(' · ');})]),'save'));
    }});
}
function companyPage(root,id){
  const rows=entries(ref.metrics).map(([key,m])=>({key,title:m.label,sub:m.scope,label:m.period,badge:m.value,group:ref.sources[m.doc].title,text:[m.locator,m.note,m.value,m.unit].join(' ')}));
  explorer(root,{title:'포스코 공개 지표',rows,id,placeholder:'지표·기간·법인 검색',choices:groups(rows,'전체 공시·발표'),route:r=>'company/'+r.key,
    detail(box,r){
      const m=ref.metrics[r.key],source=ref.sources[m.doc];
      box.append(pill(m.period,'teal'),el('h2',m.label),el('strong',m.value,'metric'),el('p',m.scope),note(m.change||'비교 기간 수치 없음'));
      if(m.previous!==null&&m.before){
        const a=Number(m.previous),b=Number(m.number),max=Math.max(Math.abs(a),Math.abs(b),1);
        for(const [period,val] of [[m.before,a],[m.period,b]]){
          const bar=el('meter');bar.min=0;bar.max=max;bar.value=Math.abs(val);bar.setAttribute('aria-label',period+' 절댓값');
          box.append(container('comparison',el('span',period),bar,el('strong',val.toLocaleString('ko-KR',{maximumFractionDigits:5})+' '+m.unit)));
        }
      }
      box.append(para('해석할 때 유의할 점',m.note),para('원문 위치',m.locator),note(source.date),link(source.title,source.url,'sourceLine'));
      const themes=entries(ref.topics).filter(([,t])=>t.metrics.includes(r.key));
      if(themes.length){const g=group(box,'이 지표와 연결된 가설');for(const [k,t] of themes)g.append(internal(t.title,'analysis/'+k));}
    }});
}
function usPage(root,id){
  const rows=edition.notices.map(n=>({key:n.code+'-'+n.product,title:ref.products[n.product]+' · '+n.stage,label:n.kind,badge:n.day,sub:n.cases.join(' · ')||n.code,group:ref.products[n.product],text:n.code,n}));
  const selected=rows.find(r=>r.key===id||r.n.code===id);
  const recent=edition.notices.filter(r=>/조사|개시|신청|예비|예고/.test(r.stage)&&r.checked).slice(0,3);
  if(recent.length){
    const box=container('panel signals',el('h3','먼저 확인할 공고'),note('사건번호가 대조된 조사·재심 개시, 신청 안내, 예고 및 예비 결과 중 최근 항목입니다. 적용 범위와 기한은 관보에서 확인하세요.'));
    for(const n of recent)box.append(internal(n.day+' · '+ref.products[n.product]+' · '+n.kind+' '+n.stage+' · '+n.cases.join(', '),'us/'+n.code+'-'+n.product));
    root.append(box);
  }
  explorer(root,{title:'미국 반덤핑·상계관세',rows,id:selected?.key,placeholder:'사건번호·품목·AD·CVD 검색',choices:groups(rows,'전 품목'),extra:container('',note('공고 '+new Set(edition.notices.map(n=>n.code)).size+'건 · 품목별로 구분'),lastCheck('us')),route:r=>'us/'+r.key,
    detail(box,r){
      const n=r.n;
      box.append(pill(n.kind,'blue'),el('h2',r.title),note(n.day+' · 연방관보 '+n.code));
      facts(box,[['사건번호',n.cases.join(', ')||'원문 확인 필요'],['대조 상태',n.checked?'사건번호 대조 완료':'원문 추가 확인 필요'],['공고 유형',n.stage]]);
      box.append(link('미국 연방관보 원문',usUrl(n),'primary'));
      const warning=/예비|개시|신청|조사|예고/.test(n.stage)?'조사·재심 단계와 최종 판정을 구분하세요. 신청 기한과 조사 대상 기간을 먼저 확인합니다.':'공고의 적용일과 대상 기간, 수출자·생산자 조합, 정정 및 후속 판결을 확인하세요.';
      box.append(para('조기경보 · 확인할 사항',warning),note('공고 분류만으로 특정 회사의 관세율을 판단할 수 없습니다.'),internal('철강 무역구제 영향 분석','analysis/remedies'));
      const other=rows.filter(v=>v.n.code!==n.code&&v.n.cases.some(c=>n.cases.includes(c))).slice(0,6);
      if(other.length){const g=group(box,'같은 사건번호의 다른 공고');for(const v of other)g.append(internal(v.badge+' · '+v.title,'us/'+v.key));}
    }});
}
function searchPage(root){
  const links=[];
  const add=(group,title,key,terms='')=>links.push({group,title,key,terms});
  for(const v of peers())add('글로벌 비교',v.name+' · '+v.site,'brief/peers',v.stage+' 전기로 철강사 탈탄소');
  for(const [k,t] of entries(ref.topics))add('영향 분석',t.title,'analysis/'+k,[t.question,t.risk,t.opportunity,t.action,k].join(' '));
  for(const [k,m] of entries(ref.metrics))add('포스코 공시',m.label+' · '+m.value+' · '+m.period,'company/'+k,m.scope+' '+m.locator);
  for(const [key,label] of [['policies','EU 정책'],['trade','통상자료'],['industry','철강·에너지']])
    for(const d of content[key])add(label,d.title,key+'/'+d.id,searchText(d));
  for(const w of edition.weeks)for(const t of w.topics)add('EU 주간',w.start+' · '+euName(t.key),'brief/weekly?week='+w.start,t.items.map(e=>e.code+' '+eventName(e)).join(' '));
  for(const i of edition.issues)add('KOTRA',i.issue+'호 · '+i.topics.map(euName).join(', '),'brief/kotra',i.month);
  for(const n of edition.notices)add('미국 AD/CVD',n.day+' · '+ref.products[n.product]+' · '+n.kind+' '+n.stage,'us/'+n.code+'-'+n.product,n.code+' '+n.cases.join(' '));
  const panel=container('panel'),list=container('searchResults'),count=note(''),input=searchBox('주제, 기업, 사건번호, 문서 번호 검색',renderResults),select=picker('검색 범위',groups(links,'전체 자료'),'',renderResults);
  function renderResults(){
    list.replaceChildren();
    const results=links.filter(r=>(!select.value||r.group===select.value)&&matches(input.value,r.group,r.title,r.terms));
    count.textContent=results.length+'건';
    for(const r of results){const a=internal('' ,r.key);a.append(pill(r.group,'teal'),el('span',r.title));list.append(a);}
    if(!results.length)list.append(note('검색어를 줄이거나 검색 범위를 바꿔보세요.'));
  }
  count.setAttribute('role','status');panel.append(el('h2','통합검색'),container('tools',input,select),count,list);root.append(panel);renderResults();input.focus({preventScroll:true});
}

function peers(){
  return [
    {name:'POSCO',site:'한국 광양',capacity:250,stage:'준공 발표',date:'2026-06-17',milestone:'2026년 6월 준공. 가동률과 강종별 인증은 별도 확인이 필요합니다.',url:ref.sources.plant.url},
    {name:'일본제철',site:'일본 야하타',capacity:200,stage:'투자 계획',date:'2026-05-14',milestone:'2029 회계연도 하반기 생산 개시 목표. 다른 제철소의 증설분은 제외했습니다.',url:'https://www.nipponsteel.com/en/ir/library/strategy/pdf/20260514_100.pdf#page=21'},
    {name:'ArcelorMittal',site:'프랑스 됭케르크',capacity:200,stage:'건설 확정 발표',date:'2026-02-10',milestone:'2029년 가동 목표. 발표 투자액은 13억 유로입니다.',url:'https://corporate.arcelormittal.com/media/news/regulatory-news/arcelormittal-confirms-the-construction-of-an-electric-arc-furnace-in-dunkirk-france-a-13-billion-investment-supporting-an-important-step-in-its-decarbonisation'}
  ];
}
function peerComparison(root){
  root.append(container('reporttop',el('h2','주요 철강사 전기로 투자 비교'),navLink('저탄소강 영향 분석 →','analysis/decarbon')),
    note('각 사 발표 시점의 사업장별 설비 규모입니다. 연산 능력과 실제 생산량, 준공과 상업 가동을 구분해 보세요.'));
  const cards=container('picks');
  for(const x of peers()){
    const bar=el('meter');bar.min=0;bar.max=250;bar.value=x.capacity;bar.setAttribute('aria-label',x.name+' 연산 설비 규모, 만 톤');
    cards.append(container('panel peer',pill(x.stage,'teal'),el('h3',x.name+' · '+x.site),el('strong',x.capacity+'만 톤/년','metric'),bar,
      el('p',x.milestone),link(x.date+' 기업 발표',x.url,'sourceLine')));
  }
  root.append(cards,container('panel',para('비교할 때 확인할 조건','광양의 준공 실적과 야하타·됭케르크의 가동 목표는 서로 다른 단계입니다. 같은 설비 규모라도 전력의 배출계수, 스크랩 성분, 제품별 고객 승인에 따라 공급 가능한 저탄소강 물량이 달라집니다.'),internal('포스코 국내 전기로 조강 비중','company/eaf'),internal('철스크랩과 원료 공급','analysis/materials')));
}
