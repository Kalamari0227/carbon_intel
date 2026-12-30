'use strict';
const finlit=location.origin==='https://carbon-intelligence.finlit-ai.cloud';
const feedUrl=finlit?'/public/updates.json':'https://carbon-intelligence.srv1716940.hstgr.cloud/public/updates.json';
let ref,edition,online=false,research,remedies,remedyEvidence;
const entries=Object.entries;
const kst=s=>s?new Date(Date.parse(s)+32400000).toISOString().slice(0,16).replace('T',' ')+' KST':'확인 전';
const readJson=async url=>{
  const res=await fetch(url,{credentials:'omit',cache:'no-cache',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Error('자료 응답 오류');
  return res.json();
};
let base, busy=false, failed=false;
const drafts=new Map();
function displayMetric(key,m,data){
  const old=data.metrics[key];
  const source=data.sources[old.doc];
  old.checked=m.checked;
  old.method=m.method;
  if(['period','number','previous','before'].every(k=>old[k]===m[k])&&!m.url)return;
  const value=Number(m.number).toLocaleString('ko-KR',{maximumFractionDigits:6})+' '+old.unit;
  const doc='update-'+key;
  const names={opendart:'DART 정기공시',edgar:'SEC 기업공시','holdings-ir':'포스코홀딩스 IR','audit-pdf':'포스코 별도 재무제표',facilities:'포스코그룹 뉴스룸'};
  data.sources[doc]={url:m.url||source.url,date:m.published||m.period,title:names[m.method]||source.title.replace(/20\d\d/,m.period.slice(0,4))};
  Object.assign(old,m,{doc,value,change:m.previous===null?'비교 기간 수치 없음':'비교 수치가 있는 두 기간의 집계 범위를 확인하세요.',
    locator:old.scope+' · '+m.period+' · '+old.label,note:'단위는 '+old.unit+'입니다. 연결 범위와 단일 분기·누적 실적을 구분해 확인하세요.'});
}
function buildEdition(next){
  const c=next.catalog;
  if(!Array.isArray(next.days)||!next.days.every(d=>d.support&&Object.values(d.support).every(v=>Array.isArray(v.rows)&&v.rows.every(validCitation))))throw Error();
  if(!next.days[0].stats||!next.days[0].screen?.rows.every(r=>validCitation({...r,role:'other',changed:false})))throw Error();
  if(!c?.issuer?.listings.every(r=>{
    const u=new URL(r.url);
    if(u.protocol!=='https:'||r.url!==u.origin+u.pathname+u.search)return false;
    if(r.channel==='reports')return u.host==='dart.fss.or.kr'&&u.pathname==='/dsaf001/main.do'&&/^\?rcpNo=20\d{12}$/.test(u.search);
    if(r.channel==='audit')return u.host==='www.posco.co.kr'&&!u.search&&/^\/docs\/kor7\/jsp\/resources\/file\/ir\/POSCO_(separate|consolidated)_(FY|HY)\d\d(_[123]Q)?\.(pdf|PDF)$/.test(u.pathname);
    return r.channel==='earnings'&&u.host==='newsroom.posco.com'&&!u.search&&/^\/kr\/포스코[가-힣a-zA-Z0-9_·-]{3,150}\/$/.test(decodeURIComponent(u.pathname));
  }))throw Error();
  if(next.format!==1||!next.days?.length||!next.weeks?.length||!next.notices?.length||!Number.isFinite(Date.parse(next.generated))||
    !Array.isArray(c?.records)||Object.keys(c.metrics).length!==Object.keys(base.ref.metrics).length)throw Error();
  const data=structuredClone(base.ref),site=structuredClone(base.content);
  for(const [key,m] of entries(c.metrics)){
    if(m.url&&!/^https:\/\/(?:dart\.fss\.or\.kr|www\.sec\.gov|www\.posco-inc\.com|www\.posco\.co\.kr|newsroom\.posco\.com)\//.test(m.url))throw Error();
    displayMetric(key,m,data);
  }
  const hosts={kba:'kba-europe.com',eurofer:'www.eurofer.eu',worldsteel:'worldsteel.org',iea:'www.iea.org'};
  const existing=new Map([...site.trade,...site.industry].map(d=>[d.url,d]));
  for(const r of c.records){
    const url=new URL(r.url);
    if(!Object.hasOwn(hosts,r.source)||url.origin!=='https://'+hosts[r.source]||r.url!==url.origin+url.pathname+url.search)throw Error();
    const old=existing.get(r.url);
    if(old){
      old.checked=r.checked;
      if(r.basis==='shared')old.shared=r.day;
      else if(old.basis===r.basis)old.day=r.day;
      continue;
    }
    const category=isIndustry(r)?'industry':'trade';
    const terms=r.topics?r.topics.map(t=>site.topics[t]):[...r.policies.map(k=>site.policies.find(p=>p.id===k)?.title),...r.subjects];
    const title=[...new Set(terms.filter(Boolean))].slice(0,2).join(' · ')||agencies[r.source];
    const id=r.source+'-'+(url.searchParams.get('uid')||url.pathname.replace(/^\/|\/$/g,'').replaceAll('/','_'));
    site[category].push({...r,id,title:title+' · '+(site.channels[r.channel]||typeName(r))+' ('+r.day+')',automatic:true});
  }
  for(const category of ['industry','trade'])site[category].sort((a,b)=>b.day.localeCompare(a.day));
  for(const p of site.policies){
    for(const d of p.docs){
      const state=c.policies[d.id];
      if(!state)throw Error();
      Object.assign(d,state);
      if(d.id===p.focus)p.status=d.status;
      if(!/^\d+$/.test(d.id)||state.delayed)continue;
      const prior=p.events.filter(e=>e.kind==='feedback'&&e.url===d.url);
      p.events=p.events.filter(e=>!prior.includes(e));
      for(const dl of state.deadlines){
        if(Date.parse(dl.at)!==Date.parse(dl.korea))throw Error();
        const event=prior.find(e=>Date.parse(e.at)===Date.parse(dl.at))||{kind:'feedback',title:'의견 마감',label:d.label,url:d.url};
        p.events.push({...event,day:dl.at.slice(0,10),...dl});
      }
    }
  }
  content=site;ref=data;edition=next;
}
async function loadPublic(){
  try{
    const [data,saved]=await Promise.all([readJson('./insights.json'),readJson('./updates.json?v=9')]);
    base={ref:data,content};buildEdition(saved);
    [research,remedies,remedyEvidence]=await Promise.all(['research','remedies','remedy-evidence'].map(name=>readJson('./'+name+'.json?v=20261230-coverage').catch(()=>null)));
    if(remedyEvidence?.revision!==remedies?.revision)remedyEvidence=null;
    await indexEvidence();
    counts();
    if(!finlit&&location.origin!=='https://kalamari0227.github.io')return;
    refreshPublic();
    setInterval(()=>{if(!document.hidden)refreshPublic();},900000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-Date.parse(edition.generated)>3600000)refreshPublic();});
  }catch{ref=null;}
}
function counts(){
  const sizes={sectors:research?.sectors.items.length??'—',analysis:Object.keys(ref.topics).length,company:Object.keys(ref.metrics).length,us:edition.notices.length,
    trade:content.trade.length,industry:content.industry.length,policies:content.policies.length,agenda:allEvents().filter(e=>offset(e)<=90).length};
  for(const [key,count] of entries(sizes))by('tab-'+key).querySelector('span').textContent=count;
}
async function refreshPublic(){
  if(busy)return;
  busy=true;
  try{
    const next=await readJson(feedUrl);
    if(Date.parse(next.generated)<Date.parse(edition.generated))throw Error();
    const changed=['days','weeks','notices','issues','checks','agenda','catalog'].some(k=>JSON.stringify(next[k])!==JSON.stringify(edition[k]));
    buildEdition(next);await indexEvidence();online=true;failed=false;counts();
    if(changed&&mode){
      if(!by('reports').querySelector('.photo[open]')&&window.scrollY<24&&!document.activeElement.matches('input,select,button')&&!document.querySelector('dialog[open]'))activate();
      else if(!by('refreshNotice')){
        const b=makeButton('새 자료 보기',()=>activate(),'more');b.id='refreshNotice';by('actions').append(b);
      }
    }
  }catch{failed=true;}finally{busy=false;feedStamp();}
}
function feedStamp(){
  const old=Date.now()-Date.parse(edition.generated)>7200000;
  const state=failed?'조회 실패 · 마지막 공개본':old?'갱신 지연':online?'자동 갱신':'저장된 공개본';
  by('stamp').replaceChildren(el('span',state),el('time',kst(edition.generated)));
  by('stamp').classList.toggle('late',old||failed);
  if(by('refreshState'))by('refreshState').textContent=state+' · '+kst(edition.generated);
}
function sourcePage(root){
  const c=edition.catalog;
  const intro=container('panel',el('h2','공개 자료 검증'),el('p','','note'),el('p','매시 42분에 수집된 자료에서 허용된 출처·항목·형식만 선별합니다. 검증에 실패하면 직전 공개본을 유지합니다. 원문 조회 시각은 기관마다 다릅니다.'));
  intro.querySelector('.note').id='refreshState';root.append(intro);
  const list=container('panel ledger');
  function line(title,badge,body,target){
    const a=internal('',target,'sourceRow');a.append(el('strong',title),pill(badge),note(body));list.append(a);
  }
  const tables=Object.values(c.metrics).filter(m=>m.method==='table').length;
  const filings=Object.values(c.metrics).filter(m=>m.url).length;
  line('포스코 공개 지표','검증 통과 '+Object.keys(c.metrics).length+'개','공식 표 '+tables+'개 · 새 공시 대조 '+filings+'개 · 기존 원문 대조 '+(Object.keys(c.metrics).length-tables-filings)+'개. 공식 표 최근 조회 '+kst(Object.values(c.tables).sort().at(-1)),'company');
  const eu=Object.values(c.policies);
  line('EU 정책 근거',eu.some(d=>d.delayed)?eu.filter(d=>d.delayed).length+'개 조회 지연':eu.length+'개 확인 완료','문서 상태와 의견 마감은 자동 갱신합니다. 조문별 일정과 입법 이력은 '+content.asof.slice(0,10)+' 검토본 기준입니다.','policies');
  for(const [k,title,path] of [['eu','EU 주간 기록','brief/weekly'],['koebag','KOTRA 협회 배포본','brief/kotra'],['us','미국 연방관보','us']]){
    const check=edition.checks[k];line(title,check.delayed?'조회 지연':check.at?'확인 완료':'미대조','최근 확인 '+kst(check.at),path);
  }
  for(const [key,label] of entries(agencies)){
    const section=['iea','worldsteel'].includes(key)?'industry':'trade';
    const items=content[section].filter(d=>d.source===key),fresh=items.filter(d=>d.checked);
    line(label,items.length+'건',fresh.length?'자동 대조 '+fresh.length+'건 · 최근 확인 '+kst(fresh.map(d=>d.checked).sort().at(-1)):'선별 목록 · '+content.asof.slice(0,10)+' 기준. '+(key==='kotra'?'협회 배포 호는 별도로 갱신합니다.':'상세 자료는 협회 홈페이지에서 확인하세요.'),section+'?source='+key);
  }
  if(research){
    const n=research.sectors.items;
    line('수요산업·인증',n.length+'건','공식 목록 4개 기관 · 최근 대조 '+kst(n.map(i=>i.checked).sort().at(-1)),'sectors');
    line('자동차 조달 분석','검토본',research.auto.asof+' 기준 · 공고, 구매 사례와 정책 해석을 구분합니다.','events/market');
    const d=edition.days[0],narratives=Object.keys(ref.topics).filter(k=>draftFor(d,k)).length;
    line('AI 분석 근거',narratives+'개 서술문',d.day+' 회차 · 근거 및 검토 조건은 자동 갱신합니다. AI 서술문은 해당 회차의 근거와 일치하는 검토본만 표시합니다.','evidence/used');
  }
  if(remedies)line('미국 결정 메모','PDF 75건 일치','공개 판본 '+remedies.generated.slice(0,10)+' 기준 · 세율, 쟁점, 판례와 지원정책은 검토본입니다.','us/audit');
  root.append(list,note('검증 통과는 공개 범위와 데이터 형식에 대한 검사 결과입니다. 인용할 때는 원문과 정정 여부를 확인하세요.'));
  feedStamp();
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
  if(!ref)return loadError(root);
  feedStamp();
  if(!research&&['events','evidence','directory','sectors'].includes(tab))return loadError(root);
  if(['brief','analysis','company','evidence'].includes(tab)&&!['weekly','kotra','peers'].includes(id))dailyNav(root,tab,params);
  if(tab==='library')libraryPage(root,id,params);
  if(tab==='sectors')sectorPage(root,id,params);
  if(tab==='directory')directoryPage(root);
  if(tab==='events')eventsPage(root,id,params);
  if(tab==='evidence')evidencePage(root,params);
  if(tab==='brief')briefPage(root,id,params);
  if(tab==='analysis')analysisPage(root,id,params);
  if(tab==='company')companyPage(root,id,params);
  if(tab==='us')usPage(root,id,params);
  if(tab==='search')searchPage(root);
  if(tab==='sources')sourcePage(root);
}
function briefPage(root,id,params){
  const views={daily:'일일 브리핑',weekly:'EU 주간 비교',kotra:'KOTRA 호별 비교',peers:'글로벌 철강사 비교'};
  const view=Object.hasOwn(views,id)?id:'daily';
  const bar=container('switches');bar.setAttribute('aria-label','브리핑 유형');
  for(const [k,v] of entries(views)){
    const a=internal(v,'brief/'+k,'choice');if(k===view)a.setAttribute('aria-current','page');bar.append(a);
  }
  if(view!=='daily')root.append(bar);
  if(view==='peers')return peerComparison(root);
  if(view==='weekly'){weekly(root,params.get('week'));return weeklyAnalysis(root,params);}
  if(view==='kotra'){kotra(root);return issueAnalysis(root,params);}
  const d=edition.days.find(x=>x.day===params.get('day'))||edition.days[0];
  const prior=edition.days[edition.days.indexOf(d)+1];
  const day=picker('브리핑 기준일',edition.days.map(e=>[e.day,e.day]),d.day,v=>location.hash='brief/daily?day='+v);
  const report=[d.day+' 철강·탄소 통상 브리핑','공개 자료 기반의 검토 가설입니다. 회사의 공식 입장이 아닙니다.'];
  by('actions').append(day,makeButton('요약 저장 ↓',()=>download('Carbon-'+d.day,report),'primary'));
  dailyStatus(root,d);
  const cards=container('panel priorities',container('row',el('h2','우선 검토할 세 가지 쟁점'),navLink('전체 분석 →','analysis?day='+d.day)));
  d.picks.forEach((key,n)=>{
    const t=ref.topics[key],s=d.choices[key],a=internal('','analysis/'+key+'?day='+d.day,'priority');
    const fresh=prior&&!prior.picks.includes(key);
    a.append(el('span','0'+(n+1),'rank'),container('issue',container('tagline',el('h3',t.title),pill(fresh?'신규':t.sector)),
      el('p',t.channel),el('small',s?'AI 검토 가설 · '+s:'관련 근거 확인')),el('span','›','arrow'));
    cards.append(a);priorityDetail(cards,d,key);
    report.push('',(n+1)+'. '+t.title,t.channel,'위험 가설 · '+t.risk,'기회 가설 · '+t.opportunity,
      '검토 제안 · '+t.action,...t.metrics.map(k=>{const m=ref.metrics[k];return m.label+' '+m.value+' · '+m.period+' · '+ref.sources[m.doc].url;}));
  });
  cards.append(navLink('글로벌 철강사 비교 →','brief/peers'));
  const calendar=container('panel upcoming',container('row',el('h3','30일 내 공식 일정'),navLink('전체 일정 →','agenda')));
  const upcoming=allEvents().filter(e=>offset(e)<=30);
  for(const e of upcoming){
    const a=internal('','policies/'+e.policy.id,'deadline');
    const distance=offset(e);
    a.append(container('calDate',el('strong',instant(e).slice(5).replace('-','.')),el('small',distance?'D−'+distance:'오늘')),
      container('',el('small',e.policy.title+' · '+(labels[e.kind]||'확인')),el('strong',e.kind==='feedback'?e.label:e.title)));
    calendar.append(a);
  }
  if(!upcoming.length)calendar.append(note('다가오는 일정이 없습니다.'));
  root.append(container('dashboard',cards,calendar),note('분석 기준 '+d.day+' · AI가 선택한 검토 가설입니다. 일정과 공개 지표는 최신 공개본 기준입니다.'));

  const left=container('panel',container('row',el('h3','EU 이번 주 기록'),navLink('주간 비교 →','brief/weekly')));
  const w=edition.weeks[0];left.append(note(w.start+' ~ '+w.end+' · 브뤼셀 기준'));
  for(const t of w.topics.slice(0,4))left.append(internal(eventName(t.items[0])+'  ('+t.items[0].day+')','brief/weekly?week='+w.start));
  if(!w.topics.length)left.append(note('이번 주 확인된 새 기록이 없습니다.'));
  const right=container('panel',container('row',el('h3','미국 통상 공고'),navLink('전체 보기 →','us')),lastCheck('us'));
  for(const n of edition.notices.slice(0,3))right.append(internal(n.day+' · '+ref.products[n.product]+' '+n.kind+' '+n.stage,'us/'+n.code+'-'+n.product));
  root.append(container('pair',left,right));
  if(d.support){
    const changed=Object.values(d.support).flatMap(v=>v.rows).filter(r=>r.changed);
    const box=container('panel',container('row',el('h3','이번 회차 신규·변경 근거'),navLink('자료별 근거 →','evidence/used?day='+d.day+'&show=changed')));
    for(const r of [...new Map(changed.map(r=>[r.code,r])).values()].slice(0,6)){const f=evidence(r);if(f.url)box.append(link(f.title,f.url,'sourceLine'));}
    if(!changed.length)box.append(note('이 회차에서 변경으로 분류한 근거가 없습니다. 첫 회차는 비교 기준입니다.'));
    root.append(box);
  }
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
    if(r.articles)box.append(note('분류한 기사 묶음 '+r.articles+'개 · 쪽수는 협회 배포본 기준'));
    if(!r.topics.length)box.append(note('공개 분류에 맞는 주제가 없습니다.'));
    for(const k of r.topics){
      const key=mapTopic(k),title=euName(k)+(r.pages?.[k]?.length?' · '+r.pages[k].join(', ')+'쪽':'')+(compare?(prev.topics.includes(k)?' · 연속 주제':' · 직전 호 대비 신규'):'');
      box.append(ref.topics[key]?internal(title,'analysis/'+key):el('p',title));
    }
    if(compare){const missing=prev.topics.filter(k=>!r.topics.includes(k));if(missing.length)box.append(note('직전 호에서만 확인 · '+missing.map(euName).join(', ')));}
    root.append(box);
  });
}
function explorer(root,{title,rows,id,placeholder,choices,detail,extra,route,memoryKey=mode}){
  const list=container('resultList'),box=container('panel reading'),count=note('');
  box.tabIndex=-1;
  const input=searchBox(placeholder,filter),select=picker('분류',choices,'',filter);
  const clear=makeButton('초기화',()=>{input.value=select.value='';filter();},'more');
  const pane=container('panel side',container('tools',input,select),container('row summary',count,clear),list);
  root.append(container('reporttop',el('h2',title),extra||note('')),container('layout',pane,box));
  let active=id,filtered=[];
  const memory=drafts.get(memoryKey);
  if(memory&&(!id||id===memory.id)){input.value=memory.q;choose(select,memory.filter);active=memory.id;}
  count.setAttribute('role','status');
  function show(row,click=false){
    box.replaceChildren();box.scrollTop=0;
    if(!row){box.append(note('검색 조건에 맞는 결과가 없습니다. 검색어를 줄이거나 분류를 바꿔보세요.'));return;}
    active=row.key;drafts.set(memoryKey,{q:input.value,filter:select.value,id:active});
    for(const b of list.children)b.setAttribute('aria-pressed',b.dataset.id===active);
    detail(box,row);
    if(click){
      history.replaceState(null,'','#'+route(row));
      if(matchMedia('(max-width:790px)').matches){box.focus({preventScroll:true});box.scrollIntoView({block:'start'});}
    }
  }
  function filter(){
    drafts.set(memoryKey,{q:input.value,filter:select.value,id:active});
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
  const rows=order.filter(k=>topicMatch(day,k,params.get('state'))).map(key=>{
    const t=ref.topics[key],s=day.choices[key];
    return {key,title:t.title,group:t.sector,label:t.sector,sub:s?'AI 선택 · '+s:'검토 가설 2개',badge:day.picks.includes(key)?'우선 검토':'',text:[t.question,t.risk,t.action,t.opportunity,key,...Object.keys(t.options),research?.roles[key]?.join(' '),...day.support[key].rows.map(e=>publicNames()[e.src]+' '+evidence(e).title)].join(' ')};
  });
  const extra=picker('분석 기준일',edition.days.map(d=>[d.day,d.day]),day.day,v=>location.hash='analysis/'+(location.hash.split('?')[0].split('/')[1]||'')+'?day='+v);
  explorer(root,{title:'철강산업 영향 분석',rows,id,placeholder:'주제 또는 검토 조건 검색',choices:groups(rows,'전 분야'),extra:container('tools',extra,topicFilter(day,params)),route:r=>'analysis/'+r.key+'?day='+day.day+(params.get('state')?'&state='+encodeURIComponent(params.get('state')):''),
    detail(box,r){
      const t=ref.topics[r.key],s=day.choices[r.key];
      box.append(pill('검토 가설','teal'),el('h2',t.title),el('p',t.question,'lead'),note('가설 선택 기준 '+day.day+' · 지표와 관련 자료는 현재 공개본 기준입니다.'));
      analysisText(box,day,r.key);analysisCalculation(box,day,r.key);
      const facts=group(box,'관련 공개 지표');
      for(const k of t.metrics)facts.append(metricLink(k));
      box.append(para('영향 경로',t.channel),para('위험 가설',t.risk),para('기회 가설',t.opportunity),para('대응 제안 · '+t.when,t.action));
      const tests=group(box,'가설을 확인하는 방법');
      tests.append(note(s?'공개 자료를 바탕으로 AI가 우선 검토할 조건을 선택했습니다.':'현재 판본에서 AI가 선택한 조건은 없습니다.'));
      for(const [key,[condition,check]] of entries(t.options).sort(([a],[b])=>Number(b===s)-Number(a===s))){
        const d=el('details');d.open=key===s;
        d.append(el('summary',(key===s?'AI 선택 · ':'')+key),el('p',condition),el('p',check));tests.append(d);
      }
      supportList(box,day,r.key);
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
function companyPage(root,id,params){
  const d=dayOf(params),path='company?day='+d.day;
  issuerRegisters(root);
  const scenarios=fold('단가 민감도 · 전기와 구입 스크랩');
  const pair=container('pair');
  for(const key of ['electric','bought'])sensitivity(pair,key);
  if(pair.children.length){scenarios.append(pair);root.append(scenarios);}
  const methods={review:'원문 대조',table:'공개 표 자동 추출',filing:'AI 원문 대조'};
  const method=params.get('method')||'';
  const select=picker('지표 확인 방식',[['','전체 확인 방식'],...entries(methods)],method,v=>location.hash=path+'&method='+v);
  const rows=entries(ref.metrics).filter(([,m])=>!method||(Object.hasOwn(methods,m.method)?m.method:'filing')===method).map(([key,m])=>({key,title:m.label,sub:m.scope,label:m.period,badge:m.value,group:ref.sources[m.doc].title,text:[m.locator,m.note,m.value,m.unit].join(' ')}));
  explorer(root,{title:'포스코 공개 지표',rows,id,placeholder:'지표·기간·법인 검색',choices:groups(rows,'전체 공시·발표'),extra:select,route:r=>'company/'+r.key+'?day='+d.day+'&method='+method,
    detail(box,r){
      const m=ref.metrics[r.key],source=ref.sources[m.doc];
      box.append(pill(m.period,'teal'),el('h2',m.label),el('strong',m.value,'metric'),el('p',m.scope),note(m.change||'비교 기간 수치 없음'));
      if(m.previous!=null&&m.before){
        const a=Number(m.previous),b=Number(m.number),max=Math.max(Math.abs(a),Math.abs(b),1);
        for(const [period,val] of [[m.before,a],[m.period,b]]){
          const bar=el('meter');bar.min=0;bar.max=max;bar.value=Math.abs(val);bar.setAttribute('aria-label',period+' 절댓값');
          box.append(container('comparison',el('span',period),bar,el('strong',val.toLocaleString('ko-KR',{maximumFractionDigits:5})+' '+m.unit)));
        }
      }
      box.append(note((m.method==='review'?'기존 원문 대조':m.method==='table'?'공식 표 자동 추출':'공시 원문 대조')+' · 자료 기준 '+m.checked),para('해석할 때 유의할 점',m.note),para('원문 위치',m.locator),note(source.date),link(source.title,source.url,'sourceLine'));
      sensitivity(box,r.key);
      const themes=entries(ref.topics).filter(([,t])=>t.metrics.includes(r.key));
      if(themes.length){const g=group(box,'이 지표와 연결된 가설');for(const [k,t] of themes)g.append(internal(t.title,'analysis/'+k+'?day='+d.day));}
    }});
}
function noticeDialog(r){
  const d=by('notice'),box=d.querySelector('article'),n=r.n;
  box.replaceChildren(pill(n.kind),el('h2',r.title),note(n.day+' · 미국 연방관보 '+n.code));
  facts(box,[['절차',n.stage],['사건번호',r.sub],['검증',n.checked?'사건번호 대조 완료':'미대조'],['심사기간','관보 원문에서 확인']]);
  const record=remedies?.records.find(x=>x.id.split(':')[0]===n.code&&x.p[0]===n.product);
  if(record){box.append(el('p',record.title));addRates(box,record);}
  box.append(para('공고에서 확인할 내용','대상 품목과 기업, 심사기간, 예비·최종 여부를 원문에서 확인하세요. 적용 세율은 생산자와 수출자 조합에 따라 다를 수 있습니다.'),link('관보 원문',usUrl(n),'primary'),internal('같은 사건의 공고 보기','us/'+r.key));
  box.querySelector('.related').onclick=()=>d.close();
  d.showModal();
}
function usOverview(root,view,rows){
  const notices=(items,heading,description)=>{
    const box=container('panel signals',el('h3',heading),note(description));
    for(const r of items){
      const b=makeButton('',()=>noticeDialog(r),'noticeRow');
      b.append(el('time',r.badge),pill(r.label),container('',el('strong',r.title),note(r.sub)),el('span','상세 ›'));box.append(b);
    }
    if(!items.length)box.append(note('해당 기간에 확인된 공고가 없습니다.'));
    root.append(box);
  };
  const checked=rows.filter(r=>r.n.checked),pending=rows.filter(r=>!r.n.checked);
  const signals=checked.filter(r=>/조사|개시|신청|예비|예고/.test(r.n.stage));
  if(view==='alerts'){
    notices(signals,'조사·재심 조기경보','사건번호를 대조한 조사, 개시, 신청, 예고와 예비 결과입니다. 공고를 열어 기한을 확인하세요.');return;
  }
  if(view==='audit'){
    notices(pending,'미대조 공고','전체 '+rows.length+'건 중 '+checked.length+'건은 사건번호 대조를 마쳤습니다. 아래 공고는 원문 대조가 더 필요합니다.');return;
  }
  const days=Array.from({length:12},(_,i)=>{
    const end=Date.parse(edition.checks.us.at||edition.generated)-7*i*86400000;
    return [new Date(end-6*86400000).toISOString().slice(0,10),new Date(end).toISOString().slice(0,10)];
  });
  const [start,end]=days.find(([s])=>s===new URLSearchParams(location.hash.split('?')[1]).get('week'))||days[0];
  const week=rows.filter(r=>r.badge>=start&&r.badge<=end);
  const select=picker('미국 주간 범위',days.map(([s,e])=>[s,s+' ~ '+e]),start,v=>location.hash='us/weekly?week='+v);
  root.append(container('reporttop',container('',el('h2','주간 영향 브리핑'),lastCheck('us')),select));
  const count=new Set(week.map(r=>r.n.code)).size;
  const panel=container('panel',el('h3','미국 반덤핑·상계관세'),para('공고 사실',start+'부터 '+end+'까지 추적 범위에서 공고 '+count+'건, 품목별 기록 '+week.length+'건을 확인했습니다.'),
    para('영향 가설',week.length?'심사 대상 품목과 선적 조건이 겹치면 통관 비용이나 납품 일정이 달라질 수 있습니다.':'새 공고가 없어도 진행 중인 재심의 제출 기한과 기존 조치는 남아 있을 수 있습니다.'),
    para('검토 제안','관보에서 사건번호와 심사기간을 먼저 대조하고 예비 결과와 최종 판정을 구분하세요.'),navLink('사건번호로 검색 →','us/cases'));
  root.append(panel);
  notices(week,'선택한 주의 공고','품목별로 구분한 기록입니다.');
  notices(signals.slice(0,5),'최근 조기경보','주간 범위와 별도로 최근 대조가 끝난 공고를 표시합니다.');
}
function usPage(root,id,params){
  const rows=edition.notices.map(n=>({key:n.code+'-'+n.product,title:ref.products[n.product]+' · '+n.stage,label:n.kind,badge:n.day,sub:n.cases.join(' · ')||n.code,group:ref.products[n.product],text:n.code,n}));
  const selected=rows.find(r=>r.key===id||r.n.code===id);
  const view=selected?'cases':Object.hasOwn(usViews,id)?id:'weekly';
  usNav(root,view);
  if(view==='procedures'){
    const slot=container('');
    root.append(slot);
    slot.textContent='절차 자료 확인 중…';
    readJson('./procedures.json').catch(()=>null).then(data=>{
      slot.replaceChildren();
      window.showProcedures(slot,data);
    });
    return;
  }
  if(view==='weekly')root.append(navLink('조사 진행 현황 · 의무답변자 선정과 질의서 →','us/procedures'));
  reportTools(root);
  if(view==='weekly'||view==='alerts'||view==='audit')usOverview(root,view,rows);
  if(!remedies)return loadError(root);
  if(view!=='cases')return remedyView(root,view,params);
  explorer(root,{title:'미국 반덤핑·상계관세',rows,id:selected?.key,placeholder:'사건번호·품목·AD·CVD 검색',choices:groups(rows,'전 품목'),extra:container('',note('공고 '+new Set(edition.notices.map(n=>n.code)).size+'건 · 품목별로 구분'),lastCheck('us')),route:r=>'us/'+r.key,
    detail(box,r){
      const n=r.n;
      box.append(pill(n.kind,'blue'),el('h2',r.title),note(n.day+' · 연방관보 '+n.code));
      facts(box,[['사건번호',n.cases.join(', ')||'원문 확인 필요'],['대조 상태',n.checked?'사건번호 대조 완료':'원문 추가 확인 필요'],['공고 유형',n.stage]]);
      box.append(makeButton('공고 상세 보기',()=>noticeDialog(r),'primary'),link('미국 연방관보 원문',usUrl(n),'more'));
      caseExtras(box,n);
      const warning=/예비|개시|신청|조사|예고/.test(n.stage)?'조사·재심 단계와 최종 판정을 구분하세요. 신청 기한과 조사 대상 기간을 먼저 확인합니다.':'공고의 적용일과 대상 기간, 수출자·생산자 조합, 정정 및 후속 판결을 확인하세요.';
      box.append(para('조기경보 · 확인할 사항',warning),note('공고 분류만으로 특정 회사의 관세율을 판단할 수 없습니다.'),internal('철강 무역구제 영향 분석','analysis/remedies'));
      const other=rows.filter(v=>v.n.code!==n.code&&v.n.cases.some(c=>n.cases.includes(c))).slice(0,6);
      if(other.length){const g=group(box,'같은 사건번호의 다른 공고');for(const v of other)g.append(internal(v.badge+' · '+v.title,'us/'+v.key));}
    }});
}
function searchPage(root){
  const links=[];
  const add=(group,title,key,terms='')=>links.push({group,title,key,terms});
  extendedSearch(add);
  for(const v of peers())add('글로벌 비교',v.name+' · '+v.site,'brief/peers',v.stage+' 전기로 철강사 탈탄소');
  for(const [k,t] of entries(ref.topics))add('영향 분석',t.title,'analysis/'+k,[t.question,t.risk,t.opportunity,t.action,k].join(' '));
  for(const [k,m] of entries(ref.metrics))add('포스코 공시',m.label+' · '+m.value+' · '+m.period,'company/'+k,m.scope+' '+m.locator);
  for(const [key,label] of [['policies','EU 정책'],['trade','통상자료'],['industry','철강·에너지']])
    for(const d of content[key])add(label,d.title,key+'/'+d.id,searchText(d));
  for(const w of edition.weeks)for(const t of w.topics)add('EU 주간',w.start+' · '+euName(t.key),'brief/weekly?week='+w.start,t.items.map(e=>e.code+' '+eventName(e)).join(' '));
  for(const i of edition.issues)add('KOTRA',i.issue+'호 · '+i.topics.map(euName).join(', '),'brief/kotra?issue='+i.issue,i.month);
  for(const n of edition.notices)add('미국 AD/CVD',n.day+' · '+ref.products[n.product]+' · '+n.kind+' '+n.stage,'us/'+n.code+'-'+n.product,n.code+' '+n.cases.join(' '));
  const panel=container('panel'),list=container('searchResults'),count=note(''),input=searchBox('주제, 기업, 사건번호, 문서 번호 검색',renderResults),select=picker('검색 범위',groups(links,'전체 자료'),'',renderResults);
  function renderResults(){
    drafts.set('search',{q:input.value,filter:select.value});
    list.replaceChildren();
    const results=links.filter(r=>(!select.value||r.group===select.value)&&matches(input.value,r.group,r.title,r.terms));
    count.textContent=results.length+'건';
    for(const r of results){const a=internal('' ,r.key);a.append(pill(r.group,'teal'),el('span',r.title));list.append(a);}
    if(!results.length)list.append(note('검색어를 줄이거나 검색 범위를 바꿔보세요.'));
  }
  const draft=drafts.get('search');if(draft){input.value=draft.q;choose(select,draft.filter);}
  count.setAttribute('role','status');panel.append(container('tools',input,select),count,list);root.append(panel);renderResults();input.focus({preventScroll:true});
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
