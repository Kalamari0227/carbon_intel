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
const dates={shared:'공식 계정 공유일',board:'작성일',published:'발행일',dateline:'본문 날짜',modified:'사이트 수정일',rss:'RSS 게시일',catalog:'발간물 등록일',release:'발표일'};
const newTabs=['library','events','evidence','directory','sectors','sources','brief','analysis','company','us','search'];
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
    const stamp=el('time',(item.basis==='shared'?'공유 ':item.basis==='modified'?'수정 ':item.basis==='catalog'?'등록 ':'')+item.day);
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
    box.append(refs,note(d.basis==='shared'?'IEA 공식 계정이 공유한 날짜입니다. 발행일은 원문에서 확인하세요.':'표시한 날짜는 원문 발행일입니다. 보고서와 부속 데이터의 이용 조건은 원문에서 확인하세요.'));
    if(d.shared)box.append(note('공식 계정 공유일 '+d.shared));
  }else{
    box.append(link('worldsteel 원문 보기',d.url,'primary'));
    if(d.basis==='catalog')box.append(el('p','날짜는 발간물 목록의 등록일입니다. 통계 기준 연도와 보고서 발행일은 원문에서 확인하세요.','note'));
    if(d.basis==='rss')box.append(el('p','RSS 게시일은 한국시간 기준입니다. 생산 통계의 대상 기간은 원문에서 확인하세요.','note'));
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
  if(briefing&&edition?.issues.length)box.append(internal('협회 배포본 '+edition.issues[0].issue+'호와 이전 호 비교 →','brief/kotra','more'));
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
  box.append(internal('이 정책의 산업별 지표 →','analysis/'+p.id,'more'));
  box.append(note('대표 문서 · '+main.label+' · '+(main.checked?(main.delayed?'조회 지연 · ':'')+kst(main.checked):content.asof.slice(0,10))),
    note('입법 이력과 조문별 법령 일정은 '+content.asof.slice(0,10)+' 검토 기준입니다. 최신 개정본과 적용 예외를 확인하세요.'));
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
    name.append(link(d.label,d.url),el('small',d.id+' · '+status+(d.checked?' · '+(d.delayed?'조회 지연 ':'확인 ')+kst(d.checked):'')));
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
  if(item.source)box.append(note(item.checked?'공식 목록 대조 · '+kst(item.checked)+(item.automatic?' · 주제 자동 분류':''):'선별 목록 · '+content.asof.slice(0,10)+' 기준'));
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
  drafts.set(mode,{q:by('query').value,filter:by('filter').value,topic:by('topic').value,chip});
  focus='';
  render();
}
async function saveCalendar(events,button){
  button.disabled=true;button.textContent='만드는 중';
  try{
    const escape=s=>s.replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll(',','\\,').replace(/\r?\n/g,'\\n');
    const utc=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Carbon Intelligence//EU Policy Tracker//KO','CALSCALE:GREGORIAN'];
    for(const e of events){
      const code=e.policy.docs.find(v=>v.label===e.label)?.id||e.url;
      const identity=[e.policy.id,code,e.kind,e.day,e.ref||null,e.title];
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(identity)));
      const uid=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      const detail=[e.label,e.ref,e.at?'브뤼셀 '+e.at+' · 한국 '+e.korea:'','최신 원문과 적용 대상을 확인하세요.'].filter(Boolean);
      lines.push('BEGIN:VEVENT','UID:'+uid+'@carbon-intelligence.local','DTSTAMP:'+utc(edition?.generated||content.asof),
        e.at?'DTSTART:'+utc(e.at):'DTSTART;VALUE=DATE:'+e.day.replaceAll('-',''),
        'SUMMARY:'+escape(e.label+' · '+e.title),'DESCRIPTION:'+escape(detail.join('\n')),'URL:'+e.url,'TRANSP:TRANSPARENT','END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    const out=[],encoder=new TextEncoder();
    for(const line of lines){
      let part='',length=0;
      for(const char of line){
        const n=encoder.encode(char).length;
        if(length+n>75){out.push(part);part=' ';length=1;}
        part+=char;length+=n;
      }
      out.push(part);
    }
    const url=URL.createObjectURL(new Blob([out.join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}));
    const a=el('a');a.href=url;a.download='EU-'+todayIn('Asia/Seoul')+'.ics';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{by('count').textContent='저장에 실패했습니다. 아래의 게시 시점 캘린더를 이용하세요.';}
  finally{button.disabled=false;button.textContent='선택 일정 저장 ↓';}
}
function renderAgenda(){
  syncAddress();
  const list=by('schedule'),days=by('days').value,kind=by('event-kind').value;
  const filtered=allEvents().filter(e=>(days==='all'||offset(e)<=Number(days))&&(!focus||focus===e.policy.id)&&
    (!kind||(kind==='legal'?e.kind!=='feedback':e.kind==='feedback')));
  const save=makeButton('선택 일정 저장 ↓',()=>saveCalendar(filtered,save),'primary');save.disabled=!filtered.length;
  by('actions').replaceChildren(save);
  list.replaceChildren();
  by('count').textContent=filtered.length+'건 · 조문별 법령 일정은 '+content.asof.slice(0,10)+' 검토 기준입니다.';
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
  const draft=!focus&&!params.size?drafts.get(mode):null;
  by('query').value=draft?.q||'';
  by('query').placeholder=policy?'정책명 또는 문서 번호 검색':mode==='industry'?'조강, 수소, 철강 탈탄소 검색':'CBAM, 철강, 브뤼셀 등 검색';
  options('filter',policy?'분야 전체':'기관 전체',fields);
  options('topic',mode==='trade'?'관련 EU 정책 전체':'주제 전체',topics);
  choose(by('filter'),draft?.filter||params.get(policy?'sector':'source'));
  choose(by('topic'),draft?.topic||params.get('topic'));
  chip=draft?.chip||(Object.hasOwn(choices,params.get('kind'))?params.get('kind'):'');
  const controls=by('chips');
  controls.replaceChildren();
  for(const [value,name] of Object.entries({'':'전체',...choices})){
    const b=makeButton(name,()=>{chip=value;applyFilters();});
    b.value=value;
    controls.append(b);
  }
}
const pages={
  library:['자료실','통합 자료실','통상과 철강·에너지 자료를 함께 검색하거나 정책별 공식 근거를 펼쳐보세요.'],
  events:['분석','사건 분석','공식 문서별 절차를 추적하고 자동차 공공조달 사례와 구매 기준을 비교하세요.'],
  evidence:['자료실','공식 원문','발행기관, 문서번호와 날짜를 기준으로 원문을 찾을 수 있습니다.'],
  directory:['정보원 관리','정보원 및 구독','공식 정보원에서 발행 자료와 구독 방법을 확인하세요. 관심 표시는 이 브라우저에만 저장됩니다.'],
  sectors:['자료실','수요산업·인증','자동차 등록, 풍력, 데이터센터와 철강 인증을 기관과 날짜별로 확인하세요.'],
  brief:['분석','철강·탄소 산업 브리핑','철강산업에 영향을 주는 쟁점과 주요국의 정책 일정을 확인하세요.'],
  analysis:['분석','산업별 지표','32개 주제별로 공시 수치와 공식 문서, 관련 시장 자료를 비교하세요.'],
  company:['분석','포스코 공시','사업보고서와 실적 발표, 지속가능경영보고서의 수치를 법인과 기간별로 확인하세요.'],
  us:['분석','미국 AD/CVD','한국산 철강의 반덤핑·상계관세 공고와 같은 사건의 진행 이력을 살펴보세요.'],
  search:['자료실','통합검색','제목과 본문 단서, 문서 번호, 사건번호를 함께 검색합니다.'],
  trade:['자료실','통상자료','국내외 기관의 통상 동향과 협회 입장을 EU 정책에 연결해 살펴보세요.'],
  industry:['자료실','철강·에너지','worldsteel과 IEA가 발표한 통계, 보고서와 해설을 주제별로 찾을 수 있습니다.'],
  policies:['자료실','EU 정책','대표 문서의 입법 단계와 의견 마감, 현행 조문의 적용 일정을 구분해 확인하세요.'],
  agenda:['자료실','시행·의견 일정','의견 마감은 한국시간과 브뤼셀 시각을 함께 표시합니다. 법령은 EU 원문 날짜를 따릅니다.'],
  sources:['정보원 관리','출처와 검증 현황','자동 갱신 범위와 기관별 마지막 확인 시각을 살펴보세요.']
};
const icons={
 layers:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
 find:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 paper:'M5 20h14q2 0 2-2V4H7v14a2 2 0 0 1-4 0V8h4m4 0h6m-6 4h6m-6 4h4',
 chart:'M3 3v18h18M8 16v-6m5 6V5m5 11v-4',
 building:'M3 21h18M5 21V3h10v18m0-13h5v13M9 7h2m-2 4h2m-2 4h2',
 scale:'M12 3v18M6 21h12M3 7l9-2 9 2M5 7l-4 8a5 5 0 0 0 8 0L5 7m14 0-4 8a5 5 0 0 0 8 0l-4-8',
 landmark:'M2 9 12 3l10 6H2M5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2a16 16 0 0 0 0 20 16 16 0 0 0 0-20',
 date:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M7 14h2m3 0h2m3 0h.2M7 17h2m3 0h2',
 factory:'M3 21V4h4l1 10 7-4v4l6-4v11H3M7 17h1m3 0h1m3 0h1',
 shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',
 panel:'M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2zM9 3v18',
 close:'M6 6l12 12M6 18 18 6',chevron:'M9 6l6 6-6 6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
 code:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18'
};
const wide=matchMedia('(min-width:1240px)');
const usViews=Object.assign({},...usSections.map(group=>group[1]));
const workOrigin='https://carbon-intelligence.finlit-ai.cloud';
// A browser carries the old site's fragment across its redirect. Never navigate
// to a supplied URL. Only accept known report names and bounded route arguments.
function legacyUS(hash){
  const route=hash.slice(1),view=route.split('/')[0];
  if(!route || route.length>512 || !/^[a-zA-Z0-9._:()%/-]+$/.test(route))return route?'/#us':'/adcvd#cases';
  if(!route.includes('..') && (['alerts','risk','signals','report'].includes(view) ||
      (view!=='weekly' && Object.hasOwn(usViews,view)))) return '/adcvd#'+route;
  return '/#us';
}
function accountMenu(){
  if(!finlit)return;
  const menu=by('account'),exit=by('sign-out');
  const show=active=>{
    menu.hidden=exit.hidden=!active;
  };
  const refresh=async()=>{
    try{
      const response=await fetch('/api/viewer',{cache:'no-store',credentials:'same-origin'});
      show(response.ok && (await response.json()).signed_in===true);
    }catch{show(false);}
  };
  exit.onclick=async()=>{
    exit.disabled=true;
    try{
      const res=await fetch('/logout',{method:'POST',credentials:'same-origin'});
      if(!res.ok && res.status!==401)throw Error();
      show(false);
      for(const key of Object.keys(sessionStorage))if(key.startsWith('ci:adcvd:'))sessionStorage.removeItem(key);
    }catch{exit.textContent='로그아웃 다시 시도';}
    finally{exit.disabled=false;}
  };
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  refresh();
}
function toggleSub(open){by('usmenu').hidden=!open;by('expand').setAttribute('aria-expanded',open);}
function navigation(){
  for(const node of document.querySelectorAll('[data-icon]')){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',icons[node.dataset.icon]);svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.append(path);node.prepend(svg);
  }
  const drawer=by('drawer'),menu=by('tabs');
  const fit=()=>{drawer.close();(wide.matches?by('rail'):drawer).append(menu);by('toggle').setAttribute('aria-expanded',wide.matches&&!document.body.classList.contains('collapsed'));};
  fit();wide.addEventListener('change',fit);
  for(const [k,name] of entries(usViews))by('usmenu').append(internal(name,'us/'+k,'sub'));
  for(const [target,title] of [['alerts','보조금 조기경보'],['signals','자동 탐지 후보'],['risk','차기 심사 위험']]){
    const link=el('a',title,'sub');
    link.href=workOrigin+'/adcvd#'+target;
    by('usmenu').append(link);
  }
  by('expand').onclick=()=>toggleSub(by('usmenu').hidden);
  by('toggle').onclick=()=>{
    if(wide.matches){document.body.classList.toggle('collapsed');fit();}
    else{drawer.showModal();by('toggle').setAttribute('aria-expanded',true);}
  };
  drawer.onclose=()=>{if(!wide.matches)by('toggle').setAttribute('aria-expanded',false);};
  menu.onclick=e=>{if(e.target.closest('a'))drawer.close();};
  for(const d of document.querySelectorAll('dialog')){
    d.querySelector('.close').onclick=()=>d.close();
    d.addEventListener('click',e=>{if(e.target===d&&e.clientX>d.getBoundingClientRect().right)d.close();});
  }
  document.querySelector('.skip').onclick=e=>{e.preventDefault();by('main').focus();};
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select,textarea'))return;
    if(e.key==='/'&&!document.querySelector('dialog[open]')){e.preventDefault();location.hash='search';by('reports').querySelector('.searchResults')?.parentElement.querySelector('input').focus();return;}
    const bar=e.target.closest('.switches,#chips,#usmenu');
    if(!bar||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const links=[...bar.children],i=links.indexOf(e.target);
    const n=e.key==='Home'?0:e.key==='End'?links.length-1:(i+(e.key==='ArrowLeft'?-1:1)+links.length)%links.length;
    links[n].focus();links[n].click();
    if(bar.classList.contains('switches')){const label=bar.getAttribute('aria-label');requestAnimationFrame(()=>[...by('reports').querySelectorAll('.switches')].find(x=>x.getAttribute('aria-label')===label)?.querySelector('[aria-current]')?.focus({preventScroll:true}));}
  });
}
function heading(id){
  const [section,title,desc]=pages[mode];
  by('section').textContent=section;by('current').textContent=mode==='brief'?'산업 브리핑':title;
  by('intro').textContent=desc;by('title').textContent=title;by('actions').replaceChildren();
  document.title=title+' · Carbon Intelligence';
  by('notice').close();by('notice').querySelector('article').replaceChildren();
  for(const a of by('tabs').querySelectorAll('a'))a.removeAttribute('aria-current');
  const weekly=mode==='brief'&&['weekly','kotra'].includes(id);
  by('tab-'+(weekly?'weekly':mode)).setAttribute('aria-current','page');
  if(weekly){
    by('title').textContent=by('current').textContent='EU 주간 비교';
    by('intro').textContent='EU 공식 자료의 주간 변화와 KOTRA 발간호별 비교를 확인합니다.';
    document.title='EU 주간 비교 · Carbon Intelligence';
  }
  if(mode==='policies'||mode==='library'){
    const link=el('a',mode==='policies'?'분야별 일정 검색':'기관별 자료 검색','choice');
    link.href=workOrigin+'/'+mode;
    by('actions').append(link);
  }
  if(mode==='us'){
    let target=Object.hasOwn(usViews,id)&&id!=='weekly'?id:'report';
    const caseId=new URLSearchParams(location.hash.split('?')[1]).get('case');
    if(target==='compare' && /^[AC]-\d{3}-\d{3}$/.test(caseId))target+='/'+caseId;
    const review=el('a',id==='procedures'?'절차문서와 후보 보기':'AD/CVD 상세 분석','choice');
    review.href=workOrigin+'/adcvd#'+target;
    by('actions').append(review);
    toggleSub(true);
    const active=Object.hasOwn(usViews,id)?id:id?'cases':'weekly';
    by('usmenu').querySelector('[href="#us/'+active+'"]').setAttribute('aria-current','page');
    by('current').textContent='미국 AD/CVD · '+usViews[active];
  }
  if(ref)feedStamp();
}
function activate(){
  stopImages();stopImages=()=>{};
  const [path,query]=location.hash.slice(1).split('?');
  const [requested,...parts]=path.split('/');
  const id=parts.join('/');
  const params=new URLSearchParams(query);
  mode=sections.includes(requested)||newTabs.includes(requested)?requested:'brief';
  const extra=newTabs.includes(mode);
  if(!extra)by('reports').replaceChildren();
  by('reports').hidden=!extra;

  heading(id);
  if(extra){
    by('agenda').hidden=by('browse').hidden=true;
    renderPublic(mode,id,params);
    window.scrollTo(0,0);
    return;
  }
  focus=(mode==='agenda'?lookup(id):content[mode].some(r=>r.id===id))?id:'';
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
  if(finlit && new URLSearchParams(location.search).get('from')==='adcvd'){
    const target=legacyUS(location.hash);
    if(target.startsWith('/adcvd#')){location.replace(target);return;}
    history.replaceState(null,'',target);
  }
  navigation();
  accountMenu();
  const res=await fetch('./snapshot.json?v=20261227',{cache:'no-cache'});
  if(!res.ok)throw Error();
  content=await res.json();
  for(const d of content.trade)d.id=[d.source,d.day,d.kind].join('-');
  content.trade=content.trade.concat(content.europe).sort((a,b)=>b.day.localeCompare(a.day));
  by('stamp').textContent='게시 기준 '+content.asof.slice(0,16).replace('T',' ')+' KST';
  await loadPublic();
  if(!ref)by('alerts').textContent='분석 자료를 불러오지 못했습니다. 저장된 자료 목록을 표시합니다.';
  by('query').oninput=by('filter').onchange=by('topic').onchange=applyFilters;
  by('reset').onclick=()=>{clearFilters();applyFilters();};
  by('days').onchange=by('event-kind').onchange=renderAgenda;
  window.addEventListener('hashchange',activate);
  activate();
}
init().catch(()=>{by('stamp').textContent='자료를 열지 못했습니다. 페이지를 새로고침해 주세요.';});
