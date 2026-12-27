'use strict';
const by=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>{
  const x=document.createElement(tag);
  x.className=cls;
  if(text)x.textContent=text;
  return x;
};
const makeButton=(label,fn,cls='')=>{const b=el('button',label,cls);b.onclick=fn;return b;};
const link=(label,url,cls='')=>{
  const a=el('a',label+' ↗',cls);
  a.href=url;
  a.target='_blank';
  a.rel='noopener noreferrer';
  return a;
};
const tradeKinds={briefing:'브뤼셀 브리핑',news:'통상뉴스',report:'보고서',position:'입장문',press:'보도자료',seminar:'세미나',supply:'공급망'};
const industryKinds={report:'보고서',news:'뉴스',commentary:'해설'};
const stages={feedback:'의견수렴 중',pending:'입법 진행',law:'발효·적용',plan:'정책 발표'};
const agencies={kotra:'KOTRA',kita:'KITA',kba:'KBA Europe',eurofer:'EUROFER',worldsteel:'worldsteel',iea:'IEA'};
const credits={
  kotra:'대한무역투자진흥공사 (KOTRA)',kita:'한국무역협회 (KITA)',kba:'유럽한국기업연합회 (KBA Europe)',
  eurofer:'유럽철강협회 (EUROFER)',worldsteel:'Source: World Steel Association (worldsteel)',iea:'국제에너지기구 (IEA, Paris)'
};
const dates={board:'작성일',published:'발행일',dateline:'본문 날짜',modified:'사이트 수정일',rss:'RSS 게시일',catalog:'발간물 등록일',release:'발표일'};
const newTabs=['brief','analysis','company','us','search'];
const sections=['trade','industry','policies','agenda'];
const isIndustry=d=>d.source==='iea'||d.source==='worldsteel';
const typeName=d=>(isIndustry(d)?industryKinds:tradeKinds)[d.kind];
function internal(label,hash,cls='related'){
  const a=el('a',label,cls);
  a.href='#'+hash;
  return a;
}
const labels={application:'적용',feedback:'의견 마감',force:'발효',deadline:'법령상 기한',obligation:'신고·제출',partial_end:'일부 종료',expiry:'효력 종료',transposition:'국내법 전환',domestic_application:'국내법 적용',proposal:'제안',procedure:'입법 절차',communication:'정책 발표',publication:'관보 게재'};
let content, mode='', focus='', chip='', rows=[];
const todayIn=zone=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(new Date());
const instant=d=>d.korea?d.korea.slice(0,10):d.day;
const ahead=e=>e.at ? Date.parse(e.at)>=Date.now() : e.day>=todayIn('Europe/Brussels');
const offset=e=>(Date.parse(instant(e))-Date.parse(todayIn(e.at?'Asia/Seoul':'Europe/Brussels')))/86400000;
const ordered=events=>events.filter(ahead).sort((a,b)=>instant(a).localeCompare(instant(b)));
function phase(p) {
  const change=p.events.find(e=>e.kind==='feedback'&&!ahead(e));
  return change&&p.status==='의견수렴 중'?'재확인 필요':p.status;
}
const pill=(text,cls='')=>el('span',text,'pill '+cls);
function stage(text){
  return pill(text,text.includes('심사')||text.includes('예정')?'blue':text.includes('적용')||text.includes('발효')?'teal':'');
}
function meta(item) {
  const bar=el('div','','tagline');
  if(item.source){
    const stamp=el('time',(item.basis==='modified'?'수정 ':item.basis==='catalog'?'등록 ':'')+item.day);
    stamp.dateTime=item.day;
    bar.append(el('span',agencies[item.source],'agency '+item.source),pill(typeName(item)),stamp);
  }else{
    bar.append(el('span',item.sector,'agency'),stage(phase(item)));
    if(item.events.some(e=>e.kind==='feedback'&&ahead(e)))bar.append(pill('의견수렴 중','warm'));
    bar.append(el('span',item.focus,'tiny'));
  }
  return bar;
}
function lookup(id){return content.policies.find(p=>p.id===id);}
function relatedPolicy(p){
  const b=internal(p.title,'policies/'+p.id);
  b.append(stage(phase(p)));
  return b;
}
function eventRow(e,p=null){
  const row=el('div','','event');
  const time=el('time',instant(e));time.dateTime=e.at||e.day;
  const tag=pill(e.partial?'일부 적용':labels[e.kind]||'확인',e.at?'warm':e.kind==='application'?'teal':'');
  const body=el('div');
  if(p)body.append(makeButton(p.title,()=>{location.hash='policies/'+p.id;},'more'));
  const main=e.kind==='feedback'?e.label:e.title;
  body.append(el('div',main));
  const extra=e.korea?
    '한국 '+e.korea.slice(0,19).replace('T',' ')+' · 브뤼셀 '+e.at.slice(0,19).replace('T',' '):
    [e.label,e.ref].filter(Boolean).join(' · ');
  if(extra)body.append(el('p',extra,'caption'));
  const origin=link('근거',e.url);
  origin.setAttribute('aria-label',e.label+' '+instant(e)+' 근거');
  row.append(time,tag,body,origin);
  return row;
}
function group(box,name){
  const block=el('div','','block');
  block.append(el('h3',name));
  box.append(block);
  return block;
}
function facts(box,entries) {
  const info=el('dl','','resource');
  for(const [label,value] of entries)if(value)info.append(el('dt',label),el('dd',value));
  box.append(info);
}
function relatedItems(box,heading,items){
  if(!items.length)return;
  const groupBox=group(box,heading);
  for(const d of items){
    const a=internal('',(isIndustry(d)?'industry/':'trade/')+d.id);
    const name=el('span',d.title);
    name.prepend(el('small',agencies[d.source]+' · '+typeName(d)+' · '+(d.basis==='modified'?'수정 ':'')+d.day));
    a.append(name);
    groupBox.append(a);
  }
}
function industryDetail(d,box){
  const iea=d.source==='iea';
  facts(box,[['제공 기관',credits[d.source]],['자료 구분',typeName(d)],
    [dates[d.basis],d.day],['관련 주제',d.topics.map(t=>content.topics[t]).join(', ')]]);
  if(iea){
    const refs=el('div','','originals');
    refs.append(el('strong','IEA 원문'),link(d.url,d.url,'address'));
    if(d.chapter){
      const chapter=d.chapter.endsWith('/steel')?'철강 장':d.chapter.endsWith('/cost-acceptability')?'수소 비용 분석':'수급 전망';
      refs.append(el('strong',chapter),link(d.chapter,d.chapter,'address'));
    }
    box.append(refs,el('p','표시한 날짜는 원문 발행일입니다. 보고서와 부속 데이터의 이용 조건은 원문에서 확인하세요.','note'));
  }else{
    box.append(link('worldsteel 원문 보기',d.url,'primary'));
    if(d.basis==='catalog')box.append(el('p','날짜는 발간물 목록의 등록일입니다. 통계 기준 연도와 보고서 발행일은 원문에서 확인하세요.','note'));
    if(d.basis==='rss')box.append(el('p','RSS 게시일은 한국시간 기준입니다. 생산 통계의 대상 기간은 제목에서 확인하세요.','note'));
  }
  const shared=r=>r.topics.filter(t=>d.topics.includes(t)).length;
  const matches=content.industry.filter(r=>r!==d && (d.topics.length?shared(r):r.source===d.source&&r.kind===d.kind));
  matches.sort((a,b)=>shared(b)-shared(a));
  relatedItems(box,d.topics.length?'같은 주제의 자료':'같은 기관의 자료',matches.slice(0,3));
}
function tradeDetail(d,box) {
  const isKita=d.source==='kita';
  const briefing=d.kind==='briefing';
  let route=briefing?'브뤼셀무역관 · EU 경제통상 브리핑':d.kind==='report'?'KOTRA 보고서 및 이슈 모니터링':'해외시장뉴스 · 통상·규제';
  if(isKita)route=d.kind==='report'?'국제무역통상연구원 / 보고서':d.kind==='supply'?'글로벌 공급망 인사이트':'통상뉴스 · 뉴스레터';
  if(isKita&&['2026-12-08','2026-12-09','2026-09-10'].includes(d.day))route='FTA 통합 플랫폼 / FTA 뉴스';
  if(d.channel)route=content.channels[d.channel];
  facts(box,[['제공 기관',credits[d.source]],['자료 구분',route],[dates[d.basis]||'게시일',d.day],
    ['본문 날짜',d.dateline],['검색 단서',isKita&&d.keyword]]);
  const button=isKita?'한국무역협회 홈페이지':briefing?'브리핑 원문과 첨부 보기':agencies[d.source]+' 원문 보기';
  box.append(link(button,d.url,'primary'));
  if(d.basis==='modified')box.append(el('p','발행일이 확인되지 않아 사이트 수정일을 표시했습니다.','note'));
  const guide={
    kita:'협회 홈페이지에서 자료 구분, 게시일과 주제어로 검색하세요. 일부 자료는 로그인이 필요합니다.',
    kotra:briefing?'해당 주차 브리핑과 첨부 PDF는 KOTRA 게시물에서 확인하세요.':'공식 게시물에서 원문과 첨부 자료를 확인하세요.',
    kba:'KBA Europe이 전하는 통상 동향과 해설입니다. 법령의 단계와 시행일은 EU 정책에서 확인하세요.',
    eurofer:'유럽 철강업계의 관점에서 발간한 자료입니다. 법적 의무와 시행일은 EU 공식 근거에서 확인하세요.'
  };
  box.append(el('p',guide[d.source],'note'));
  const policies=d.policies.map(lookup).filter(Boolean);
  if(policies.length){
    const related=group(box,'함께 볼 EU 정책');
    for(const p of policies)related.append(relatedPolicy(p));
  }
  const other=content.trade.filter(t=>t.source!==d.source&&t.policies.some(id=>d.policies.includes(id)));
  if(other.length)relatedItems(box,'다른 기관의 관련 자료',other.slice(0,2));
  else relatedItems(box,'같은 유형의 자료',content.trade.filter(t=>t!==d&&t.kind===d.kind&&t.source===d.source).slice(0,2));
}
function policyDetail(p,box) {
  const main=p.docs.find(d=>d.id===p.focus);
  box.append(internal('이 정책의 철강산업 영향 분석 →','analysis/'+p.id,'more'));
  box.append(el('p','표시 기준 · '+main.label+' / 게시 시점의 상태','note'));
  if(main.status==='정책 발표')box.append(el('p','정책 방향을 밝힌 발표문입니다. 시행일은 후속 입법에서 확인하세요.','note'));
  if(main.status==='입법 심사 중'||main.status==='입법 제안')box.append(el('p','제안의 최종 채택과 적용일은 확인되지 않았습니다.','note'));
  const next=ordered(p.events);
  if(next.length){
    const up=group(box,'다가오는 일정');
    for(const event of next.slice(0,4))up.append(eventRow(event));
    if(next.length>4)up.append(makeButton('전체 일정 '+next.length+'건 →',()=>{location.hash='agenda/'+p.id;},'more'));
  }
  if(p.history.length){
    const hist=group(box,'대표 문서의 주요 이력');
    for(const e of [...p.history].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,4))hist.append(eventRow(e));
  }
  const refs=group(box,'공식 근거 '+p.docs.length+'건');
  for(const d of p.docs){
    const cell=el('div','','doc'),name=el('div');
    const status=d.status==='의견수렴 중'&&!next.some(e=>e.kind==='feedback'&&e.url===d.url)?'마감 후 재확인 필요':d.status;
    name.append(link(d.label,d.url),el('small',d.id+' · '+status));
    cell.append(name,pill(d.id.length>8?'EUR-Lex':'Have Your Say'));
    refs.append(cell);
  }
  const related=content.trade.filter(t=>t.policies.includes(p.id));
  if(related.length){
    const sources=new Set();
    const picks=related.filter(d=>{
      if(sources.has(d.source))return false;
      sources.add(d.source);
      return true;
    });
    relatedItems(box,'통상 해설과 업계 입장',picks);
    box.append(internal('관련 통상자료 '+related.length+'건 보기 →','trade?topic='+p.id,'more'));
  }
}

// Keep user-typed search text out of shareable links.
function syncAddress(){
  const params=new URLSearchParams();
  if(mode==='agenda'){
    if(by('days').value!==(focus?'all':'90'))params.set('days',by('days').value);
    if(by('event-kind').value)params.set('kind',by('event-kind').value);
  }else{
    if(by('filter').value)params.set(mode==='policies'?'sector':'source',by('filter').value);
    if(chip)params.set('kind',chip);
    if(by('topic').value)params.set('topic',by('topic').value);
  }
  const hash='#'+mode+(focus?'/'+focus:'')+(params.size?'?'+params:'');
  if(location.hash!==hash)history.replaceState(null,'',hash);
}

function select(item,navigate=false){
  if(navigate)focus=item.id;
  by('items').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',rows[i]===item));
  const box=by('detail');
  box.replaceChildren(meta(item),el('h2',item.title));
  if(mode==='industry')industryDetail(item,box);
  else if(mode==='trade')tradeDetail(item,box);
  else policyDetail(item,box);
  box.scrollTop=0;
  syncAddress();
  if(navigate&&matchMedia('(max-width:790px)').matches){
    box.focus({preventScroll:true});
    box.scrollIntoView({block:'start'});
  }
}

function clearFilters(){
  chip='';
  by('query').value='';
  by('filter').value='';
  by('topic').value='';
}

function matchesKind(d){
  if(!chip)return true;
  if(mode!=='policies')return chip===d.kind;
  if(chip==='feedback')return d.events.some(e=>e.kind==='feedback'&&ahead(e));
  if(chip==='pending')return d.status.startsWith('입법');
  if(chip==='law')return /발효|적용/.test(d.status);
  return d.status==='정책 발표';
}
function searchText(d){
  if(!d.source)return [d.title,d.sector,d.id,...d.docs.flatMap(x=>[x.label,x.id])].join(' ');
  const terms=[d.title,d.keyword,d.day,typeName(d),agencies[d.source],credits[d.source],content.channels[d.channel]];
  if(isIndustry(d)){
    terms.push(...d.topics.map(t=>content.topics[t]),new URL(d.url).pathname.replace(/[-/]/g,' '));
    if(d.topics.includes('ccus'))terms.push('CCUS CCS');
    if(d.source==='worldsteel')terms.push('세계철강협회');
  }else{
    terms.push(...d.policies.map(k=>lookup(k)?.title));
    if(d.kind==='briefing')terms.push('브뤼셀무역관 EU 경제통상 브리핑');
    if(d.kind==='supply')terms.push('글로벌 공급망 인사이트');
  }
  return terms.join(' ');
}

function render(){
  if(mode==='agenda'){renderAgenda();return;}
  const filter=by('filter').value, topic=by('topic').value;
  const list=by('items'),q=by('query').value.trim().toLowerCase();
  const words=q.split(/\s+/).filter(Boolean);
  for(const b of by('chips').children)b.setAttribute('aria-pressed',b.value===chip);
  rows=content[mode].filter(d=>{
    if(filter&&filter!==(d.source||d.sector))return false;
    if(topic&&!(d.topics||d.policies).includes(topic))return false;
    if(!matchesKind(d))return false;
    if(!words.length)return true;
    const text=searchText(d).toLowerCase();
    return words.every(w=>text.includes(w));
  });
  by('howmany').textContent=rows.length+'건'+(mode==='policies'?' · 대표 문서 기준':' · 최신순');
  by('reset').hidden=!(filter||q||chip||topic);
  list.replaceChildren();
  if(!rows.length){
    focus='';
    list.append(el('p','검색 조건에 맞는 항목이 없습니다.','empty'));
    by('detail').replaceChildren(el('p','필터를 초기화하면 전체 목록이 표시됩니다.','empty'));
    syncAddress();
    return;
  }
  for(const d of rows){
    const b=makeButton('',()=>select(d,true),'pick');
    b.append(meta(d),el('strong',d.title));
    list.append(b);
  }
  const target=rows.find(d=>d.id===focus);
  if(!target)focus='';
  select(target||rows[0]);
  list.scrollTop=target?list.querySelector('[aria-pressed="true"]').offsetTop:0;
}
function applyFilters(){
  focus='';
  render();
}
function renderAgenda(){
  syncAddress();
  const list=by('schedule'),days=by('days').value,kind=by('event-kind').value;
  const filtered=allEvents().filter(e=>(days==='all'||offset(e)<=Number(days))&&(!focus||focus===e.policy.id)&&
    (!kind||(kind==='legal'?e.kind!=='feedback':e.kind==='feedback')));
  list.replaceChildren();
  by('count').textContent=filtered.length+'건 · 의견 마감은 한국시간, 법령은 EU 원문 날짜 기준입니다.';
  if(focus)list.append(makeButton(lookup(focus).title+' 선택 해제 ×',()=>{location.hash='agenda';},'more'));
  if(!filtered.length)list.append(el('p','선택한 기간에 확인된 일정이 없습니다.','empty'));
  for(const e of filtered)list.append(eventRow(e,e.policy));
}
function allEvents() {
  return ordered(content.policies.flatMap(p=>p.events.map(e=>({...e,policy:p}))));
}
function choose(select,value,fallback=''){
  select.value=Array.from(select.options).some(o=>o.value===value)?value:fallback;
}
function options(id,title,fields){
  const s=by(id);
  s.replaceChildren(new Option(title,''));
  for(const [key,label] of Object.entries(fields))s.add(new Option(label,key));
  s.hidden=!s.options[1];
}
function setupFilters(params){
  const fields={},topics={},choices={trade:tradeKinds,industry:industryKinds,policies:stages}[mode];
  const policy=mode==='policies';
  if(policy){
    for(const p of content.policies)fields[p.sector]=p.sector;
  }else{
    for(const [key,name] of Object.entries(agencies)){
      if(content[mode].some(d=>d.source===key))fields[key]=name;
    }
    if(mode==='industry')Object.assign(topics,content.topics);
    else for(const p of content.policies){
      if(content.trade.some(d=>d.policies.includes(p.id)))topics[p.id]=p.title;
    }
  }
  by('query').value='';
  by('query').placeholder=policy?'정책명 또는 문서 번호 검색':mode==='industry'?'조강, 수소, 철강 탈탄소 검색':'CBAM, 철강, 브뤼셀 등 검색';
  options('filter',policy?'분야 전체':'기관 전체',fields);
  options('topic',mode==='trade'?'관련 EU 정책 전체':'주제 전체',topics);
  choose(by('filter'),params.get(policy?'sector':'source'));
  choose(by('topic'),params.get('topic'));
  chip=Object.hasOwn(choices,params.get('kind'))?params.get('kind'):'';
  const controls=by('chips');
  controls.replaceChildren();
  for(const [value,name] of Object.entries({'':'전체',...choices})){
    const b=makeButton(name,()=>{chip=value;applyFilters();});
    b.value=value;
    controls.append(b);
  }
}
function activate(){
  const [path,query]=location.hash.slice(1).split('?');
  const [requested,id]=path.split('/');
  const params=new URLSearchParams(query);
  mode=sections.includes(requested)||newTabs.includes(requested)?requested:'brief';
  const extra=newTabs.includes(mode);
  by('reports').hidden=!extra;
  by('alerts').hidden=extra;
  by('stamp').textContent='자료 게시 기준 '+content.asof.slice(0,16).replace('T',' ')+' KST';
  for(const a of by('tabs').children)a.removeAttribute('aria-current');
  if(extra){
    by('agenda').hidden=by('browse').hidden=true;
    by('tab-'+mode)?.setAttribute('aria-current','page');
    renderPublic(mode,id,params);
    window.scrollTo(0,0);
    return;
  }
  focus=(mode==='agenda'?lookup(id):content[mode].some(r=>r.id===id))?id:'';
  for(const k of sections){
    const tab=by('tab-'+k);
    if(k===mode)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
  }
  by('agenda').hidden=mode!=='agenda';by('browse').hidden=mode==='agenda';
  if(mode==='agenda'){
    choose(by('days'),params.get('days'),focus?'all':'90');
    choose(by('event-kind'),params.get('kind'));
  }else setupFilters(params);
  render();
  if(mode!=='agenda'&&focus&&matchMedia('(max-width:790px)').matches)by('detail').scrollIntoView({block:'start'});
  else window.scrollTo(0,0);
}
async function init(){
  const res=await fetch('./snapshot.json?v=20261227',{cache:'no-cache'});
  if(!res.ok)throw Error();
  content=await res.json();
  for(const d of content.trade)d.id=[d.source,d.day,d.kind].join('-');
  content.trade=content.trade.concat(content.europe).sort((a,b)=>b.day.localeCompare(a.day));
  by('stamp').textContent='게시 기준 '+content.asof.slice(0,16).replace('T',' ')+' KST';
  await loadPublic();
  const agenda=allEvents();
  const count={trade:content.trade.length,industry:content.industry.length,policies:content.policies.length,agenda:agenda.filter(e=>offset(e)<=90).length};
  for(const k of sections)by('tab-'+k).querySelector('span').textContent=count[k];
  const alert=by('alerts');
  const first=agenda.find(e=>e.kind==='feedback'&&offset(e)<=15);
  if(Date.now()-Date.parse(content.asof)>48*3600000){
    alert.append(el('strong','게시 후 48시간 경과'),el('span','최근 변경 사항은 각 기관의 공식 원문에서 확인하세요.'));
  }else if(first){
    alert.append(el('strong','가까운 의견 마감'),el('span',first.label+' · '+first.korea.slice(0,19).replace('T',' ')+' KST'),
      internal('정책 확인 →','policies/'+first.policy.id,'more'));
  }
  by('query').oninput=by('filter').onchange=by('topic').onchange=applyFilters;
  by('reset').onclick=()=>{clearFilters();applyFilters();};
  by('days').onchange=by('event-kind').onchange=renderAgenda;
  window.addEventListener('hashchange',activate);
  activate();
}
init().catch(()=>{by('stamp').textContent='자료를 열지 못했습니다. 페이지를 새로고침해 주세요.';});
