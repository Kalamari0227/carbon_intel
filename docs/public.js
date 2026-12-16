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
const kinds={briefing:'브뤼셀 브리핑',news:'통상뉴스',report:'보고서',supply:'공급망 인사이트'};
const sections=['trade','policies','agenda'];
const labels={application:'적용',feedback:'의견 마감',force:'발효',deadline:'법령상 기한',obligation:'신고·제출',partial_end:'일부 종료',expiry:'효력 종료',transposition:'국내법 전환',domestic_application:'국내법 적용',proposal:'제안',procedure:'입법 절차',communication:'정책 발표',publication:'관보 게재'};
let content, mode='', filter='', focus='', chip='', rows=[], selected=null;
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
    bar.append(el('span',item.source.toUpperCase(),'agency '+item.source),pill(kinds[item.kind]),el('time',item.day));
  }else{
    bar.append(el('span',item.sector,'agency'),stage(phase(item)));
    if(item.events.some(e=>e.kind==='feedback'&&ahead(e)))bar.append(pill('의견수렴 중','warm'));
    bar.append(el('span',item.focus,'tiny'));
  }
  return bar;
}
function lookup(id){return content.policies.find(p=>p.id===id);}
function relatedPolicy(p){
  const b=makeButton(p.title,()=>{location.hash='policies/'+p.id;},'related');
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
function tradeDetail(d,box) {
  const isKita=d.source==='kita';
  const info=el('dl','','resource');
  const briefing=d.kind==='briefing';
  let route=briefing?'브뤼셀무역관 · EU 경제통상 브리핑':d.kind==='report'?'KOTRA 보고서 및 이슈 모니터링':'해외시장뉴스 · 통상·규제';
  if(isKita)route=d.kind==='report'?'국제무역통상연구원 / 보고서':d.kind==='supply'?'글로벌 공급망 인사이트':'통상뉴스 · 뉴스레터';
  if(isKita&&['2026-12-08','2026-12-09','2026-09-10'].includes(d.day))route='FTA 통합 플랫폼 / FTA 뉴스';
  const keywords=d.keyword||d.title;
  for(const [label,value] of [['제공 기관',isKita?'한국무역협회 (KITA)':'대한무역투자진흥공사 (KOTRA)'],['자료 구분',route],['게시일',d.day],['찾을 주제',keywords]]){
    info.append(el('dt',label),el('dd',value));
  }
  box.append(info,link(isKita?'한국무역협회 홈페이지':briefing?'브리핑 원문과 첨부 보기':'KOTRA 원문 보기',d.url,'primary'));
  box.append(el('p',isKita?'협회 홈페이지에서 자료 구분과 게시일, 주제어로 검색하세요. 일부 자료의 열람에는 로그인이 필요할 수 있습니다.':
    briefing?'브뤼셀무역관의 해당 주차 게시물을 엽니다. 첨부 PDF는 KOTRA 원문에서 확인하세요.':'해당 자료의 공식 게시물을 엽니다. 첨부 여부와 이용 조건은 원문에서 확인하세요.','note'));
  const policies=d.policies.map(lookup).filter(Boolean);
  if(policies.length) {
    const related=group(box,'함께 볼 EU 정책');
    for(const p of policies)related.append(relatedPolicy(p));
    related.append(el('p','같은 주제로 연결한 참고 자료입니다. 적용 대상과 시행일은 공식 법령을 기준으로 확인하세요.','note'));
  }else{
    const more=group(box,'함께 볼 자료');
    for(const t of content.trade.filter(t=>t!==d&&t.kind===d.kind).slice(0,2)){
      more.append(makeButton(t.title,()=>select(t,true),'related'));
    }
    more.append(makeButton('EU 정책 전체 보기',()=>{location.hash='policies';},'related'));
  }
}
function policyDetail(p,box) {
  const main=p.docs.find(d=>d.id===p.focus);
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
}
function select(item,navigate=false) {
  if(!rows.includes(item)) {
    clearFilters(); focus='';selected=item;render();
  }else selected=item;
  focus=item.id||'';
  by('items').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',rows[i]===item));
  const box=by('detail');
  box.replaceChildren(meta(item),el('h2',item.title));
  if(item.source)tradeDetail(item,box);else policyDetail(item,box);
  box.scrollTop=0;
  if(navigate){
    const row=by('items').querySelector('[aria-pressed="true"]');
    if(row&&row.offsetParent)row.scrollIntoView({block:'nearest'});
    if(matchMedia('(max-width:790px)').matches)box.scrollIntoView({block:'start'});
  }
  history.replaceState(null,'','#'+mode+(item.id?'/'+item.id:''));
}
function clearFilters(){filter='';chip='';by('query').value='';by('filter').value='';}
function render() {
  if(mode==='agenda'){renderAgenda();return;}
  const isTrade=mode==='trade';
  const items=isTrade?content.trade:content.policies;
  const controls=by('chips'),list=by('items'),q=by('query').value.trim().toLowerCase();
  const choices=isTrade?{'':'전체',...kinds}:{'':'전체',feedback:'의견수렴 중',pending:'입법 진행',law:'발효·적용',plan:'정책 발표'};
  controls.replaceChildren();
  for(const [value,name] of Object.entries(choices)){
    const b=makeButton(name,()=>{chip=value;render();});
    b.setAttribute('aria-pressed',value===chip);
    controls.append(b);
  }
  rows=items.filter(d=>{
    if(filter && filter!==(isTrade?d.source:d.sector))return false;
    if(chip){
      if(isTrade && chip!==d.kind)return false;
      if(chip==='feedback'&&!d.events.some(e=>e.kind==='feedback'&&ahead(e)))return false;
      if(chip==='pending'&&!d.status.startsWith('입법'))return false;
      if(chip==='law'&&!/발효|적용/.test(d.status))return false;
      if(chip==='plan'&&d.status!=='정책 발표')return false;
    }
    const fields=isTrade?[d.title,d.keyword,d.source,d.day,kinds[d.kind],d.source==='kita'?'한국무역협회':d.kind==='briefing'?'브뤼셀무역관 EU 경제통상 브리핑':'대한무역투자진흥공사',...d.policies.map(k=>lookup(k)?.title)]:
      [d.title,d.sector,d.id,...d.docs.flatMap(x=>[x.label,x.id])];
    return fields.join(' ').toLowerCase().includes(q);
  });
  by('howmany').textContent=rows.length+'건'+(isTrade?' · 게시일순':' · 대표 문서 기준');
  by('reset').hidden=!(filter||q||chip);
  list.replaceChildren();
  if(!rows.length) {
    list.append(el('p','검색 조건에 맞는 항목이 없습니다.','empty'));
    by('detail').replaceChildren(el('p','필터를 초기화하면 전체 목록이 표시됩니다.','empty'));
    return;
  }
  for(const d of rows){
    const b=makeButton('',()=>select(d,true),'pick');
    b.append(meta(d),el('strong',d.title));
    list.append(b);
  }
  select(rows.find(d=>focus&&d.id===focus)||(rows.includes(selected)?selected:rows[0]));
}
function renderAgenda(){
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
function activate(){
  const [requested,id]=location.hash.slice(1).split('/');
  mode=sections.includes(requested)?requested:'trade';
  focus=mode!=='trade'&&lookup(id)?id:'';
  selected=null;
  for(const k of sections){
    const tab=by('tab-'+k);
    if(k===mode)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
  }
  by('agenda').hidden=mode!=='agenda';by('browse').hidden=mode==='agenda';
  if(mode==='agenda'){
    by('days').value=focus?'all':'90';by('event-kind').value='';
  }else{
    const fields=mode==='trade'?{kotra:'KOTRA',kita:'KITA'}:Object.fromEntries(content.policies.map(p=>[p.sector,p.sector]));
    by('filter').replaceChildren(new Option(mode==='trade'?'기관 전체':'분야 전체',''));
    for(const [k,v] of Object.entries(fields))by('filter').add(new Option(v,k));
    clearFilters();
  }
  render();
  if(mode==='policies'&&id){
    if(matchMedia('(max-width:790px)').matches)by('detail').scrollIntoView({block:'start'});
    else window.scrollTo(0,0);
  }else window.scrollTo(0,0);
}
async function init(){
  const res=await fetch('./snapshot.json',{cache:'no-cache'});
  if(!res.ok)throw Error();
  content=await res.json();
  by('stamp').textContent='기준 '+content.asof.slice(0,16).replace('T',' ')+' KST · 게시 시점 자료';
  const agenda=allEvents();
  const count={trade:content.trade.length,policies:content.policies.length,agenda:agenda.filter(e=>offset(e)<=90).length};
  for(const k of sections)by('tab-'+k).querySelector('span').textContent=count[k];
  const alert=by('alerts');
  const first=agenda.find(e=>e.kind==='feedback'&&offset(e)<=15);
  if(Date.now()-Date.parse(content.asof)>48*3600000){
    alert.append(el('strong','게시 후 48시간 경과'),el('span','최근 변경 사항은 각 기관의 공식 원문에서 확인하세요.'));
  }else if(first){
    alert.append(el('strong','가까운 의견 마감'),el('span',first.label+' · '+first.korea.slice(0,19).replace('T',' ')+' KST'),
      makeButton('정책 확인 →',()=>{location.hash='policies/'+first.policy.id;}));
  }
  by('query').oninput=()=>render();
  by('filter').onchange=e=>{filter=e.target.value;render();};
  by('reset').onclick=()=>{clearFilters();render();};
  by('days').onchange=by('event-kind').onchange=renderAgenda;
  window.addEventListener('hashchange',activate);
  activate();
}
init().catch(()=>{by('stamp').textContent='자료를 열지 못했습니다. 페이지를 새로고침해 주세요.';});
