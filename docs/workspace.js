'use strict';
function fold(label,...body){
  const d=el('details','','panel disclosure');
  d.append(el('summary',label),...body);
  return d;
}
function totals(...items){
  const group=container('totals');
  for(const [label,value,caption] of items)group.append(container('',el('small',label),el('strong',String(value)),el('small',caption)));
  return group;
}
const coverageLabels={ok:'조회 성공',error:'조회 실패',local:'목록 등록',partial:'일부만 확인',unseen:'조회 전',elapsed:'확인 지연'};
const checkNames={reports:'DART 정기공시 목록',audit:'감사·검토보고서 목록',income:'별도 손익계산서',production:'국내 생산',environment:'국내 환경',climate:'기후변화',earnings:'그룹 뉴스룸 실적 발표','audit-pdf':'별도 재무제표 PDF',facilities:'설비 발표',opendart:'OpenDART','holdings-ir':'포스코홀딩스 IR',edgar:'미국 SEC EDGAR'};
function issuerRegisters(root){
  const issuer=edition.catalog.issuer;
  if(!issuer)return;
  const checks=entries(issuer.checks),bad=checks.filter(([,v])=>!v.ok);
  const status=fold('공시 조회 경로 · '+(checks.length-bad.length)+' / '+checks.length+' 성공',usTable(['경로','상태','최근 조회','최근 성공'],checks.map(([k,v])=>[checkNames[k],v.ok?'성공':'재확인 필요',kst(v.checked),kst(v.success)])));
  const links=fold('공시와 실적 발표 · '+issuer.listings.length+'건',note('회사 게시일 기준입니다. 목록에 추가된 보고서의 수치는 별도로 대조한 뒤 갱신합니다.'));
  for(const [k,label] of entries({reports:'사업·반기·분기보고서',audit:'감사 및 검토보고서',earnings:'실적 발표'})){
    const rows=issuer.listings.filter(r=>r.channel===k);
    const section=el('details','','inlineDetail');
    section.append(el('summary',label+' · '+rows.length+'건'));
    for(const r of rows)section.append(link(r.published+' · '+r.title.replace('분기 분기보고서','분기 보고서'),r.url,'sourceLine'));
    links.append(section);
  }
  if(bad.length)root.append(note(bad.map(([k])=>checkNames[k]).join(', ')+' 조회 미완료 · 마지막 검증값을 유지합니다.'));
  root.append(container('pair registers',links,status));
}
function libraryPage(root,id,params){
  const policy=id==='policies';
  const route=policy?'library/policies':'library';
  root.append(choicesBar('자료실 보기',[['library','통상·철강·에너지'],['library/policies','EU 정책별 근거'],['sectors','수요산업·인증']],route));
  const rows=policy?content.policies:[...content.trade,...content.industry].sort((a,b)=>b.day.localeCompare(a.day));
  const names=policy?rows.map(d=>d.sector):rows.map(d=>agencies[d.source]);
  let limit=20;
  const result=container('panel ledger'),count=note(''),input=searchBox('제목, 기관, 키워드 검색',reset);
  count.setAttribute('role','status');
  const filter=picker('기관 또는 분야',[['','기관 또는 분야 전체'],...[...new Set(names)].map(k=>[k,k])],params.get('group')||'',reset);
  const more=makeButton('더 보기',()=>{limit+=20;draw();});
  function reset(){limit=20;draw();}
  function draw(){
    const list=rows.filter((r,i)=>(!filter.value||filter.value===names[i])&&matches(input.value,names[i],r.title,r.keyword,r.status,r.docs?.map(x=>x.label+' '+x.id).join(' ')));
    count.textContent=list.length+'건 중 '+Math.min(list.length,limit)+'건 표시';more.hidden=limit>=list.length;
    result.replaceChildren();
    for(const r of list.slice(0,limit)){
      const row=el('details','','inlineDetail');
      row.append(el('summary',r.title),meta(r));
      if(policy){
        for(const doc of r.docs)row.append(link(doc.label+' · '+doc.status,doc.url,'sourceLine'));
        for(const e of r.events)row.append(eventRow(e));
        row.append(internal('입법 이력과 일정 보기','policies/'+r.id));
      }else{
        row.append(note([dates[r.basis]||'기준일',r.day,r.keyword].filter(Boolean).join(' · ')),link('공식 출처',r.url,'sourceLine'),internal('자료 상세 보기',(isIndustry(r)?'industry/':'trade/')+r.id));
      }
      result.append(row);
    }
    if(!list.length)result.append(note('검색어나 기관 필터를 변경해 보세요.'));
  }
  root.append(container('tools',input,filter,makeButton('초기화',()=>{input.value=filter.value='';reset();})),count,result,more);draw();
}
function weekChanges(root,w){
  const prior=edition.weeks.find(p=>Date.parse(w.start)-Date.parse(p.start)===7*86400000);
  const map=new Map(w.topics.map(t=>[t.key,t]));
  for(const t of prior?.topics||[])if(!map.has(t.key))map.set(t.key,{key:t.key,items:[],prior:t.items});
  const rows=[...map.values()];
  const unique=items=>new Map(items.map(i=>[JSON.stringify(i),i])).size;
  const n=unique(rows.flatMap(t=>t.items)),p=unique(rows.flatMap(t=>t.prior));
  const change=fold('주제별 증감과 공식 근거 · '+rows.length+'개 주제',note('기록 수는 중복을 제외했습니다. 특정 주에 기록이 없어도 법적 효력이 바뀌었다고 판단하지 않습니다.'));
  for(const t of rows){
    const detail=el('details','','inlineDetail');
    detail.append(el('summary',euName(t.key)+' · 직전 주 '+unique(t.prior)+'건 → 선택한 주 '+unique(t.items)+'건'));
    for(const e of [...t.items,...t.prior])detail.append(officialRow(e));
    change.append(detail);
  }
  root.querySelector('.reporttop').after(totals(['선택한 주',n+'건',w.start+'부터'],['직전 주',p+'건',prior?'직전 주 전체':'비교 자료 범위'],['신규 주제',rows.filter(t=>!t.prior.length&&t.items.length).length+'개','직전 주 기록 없음'],['연속 주제',rows.filter(t=>t.prior.length&&t.items.length).length+'개','두 주 모두 기록']),change);
}
function incidentsPage(root,view,params){
  const index=research.incidents;
  const rows=index.events.map(x=>({key:x.id,x,title:x.title,group:index.actions[x.action],label:index.actions[x.action],
    sub:[x.day,...x.policies.map(euName),...x.sectors].filter(Boolean).join(' · '),badge:x.day,text:[x.identifier,x.procedure].join(' ')}));
  explorer(root,{rows,id:params.get('item'),title:'공식 사건과 근거',placeholder:'절차·제목·법령 번호 검색',
    choices:groups(rows,'모든 절차'),route:r=>'events/index?item='+encodeURIComponent(r.key),
    detail(box,{x,title,label,sub}){
      box.append(pill(label),el('h2',title),note(sub),note([x.identifier,x.procedure,x.warning].filter(Boolean).join(' · ')));
      for(const [role,name,url] of x.sources)box.append(link(role+' · '+name,url,'sourceLine'));
      for(const k of x.policies)box.append(internal(euName(k)+' · 적용 일정','policies/'+k));
    }});
}
function photoHistory(pane,current){
  const store='carbon-photo-topics-v1',history=el('div','','inlineDetail');
  const message=note('');message.setAttribute('role','status');
  let saved={};
  const valid=key=>/^\d{2}-\d{2,3}$/.test(key);
  const known=k=>Object.hasOwn(ref.profiles,k)||Object.hasOwn(ref.topics,k);
  try{
    const entriesSaved=JSON.parse(localStorage.getItem(store)||'{}');
    for(const [key,v] of entries(entriesSaved))if(valid(key)&&Array.isArray(v.topics)&&v.topics.every(known)&&Number.isInteger(v.month)&&v.month>=1&&v.month<=12&&Number.isInteger(v.week)&&v.week>=1&&v.week<=5)saved[key]=v;
  }catch{}
  function persist(next){
    try{localStorage.setItem(store,JSON.stringify(next));saved=next;return true;}
    catch{message.textContent='이 브라우저에서는 저장할 수 없습니다.';return false;}
  }
  function draw(active){
    history.replaceChildren();
    const keys=Object.keys(saved).sort((a,b)=>b.localeCompare(a,'ko',{numeric:true}));
    if(!keys.length)return;
    const key=saved[active]?active:keys[0],v=saved[key];
    const selector=picker('사진 분석 호수',keys.map(k=>[k,k+'호 · '+saved[k].month+'월 '+saved[k].week+'주차']),key,draw);
    const remove=makeButton('이 호 삭제',()=>{const next={...saved};delete next[key];if(persist(next)){draw();message.textContent='저장된 호를 삭제했습니다.';}});
    history.append(el('h3','기기에 저장한 주제'),container('tools',selector,remove));
    const prior=keys.find(x=>x.slice(0,2)===key.slice(0,2)&&Number(x.slice(3))===Number(key.slice(3))-1);
    const checked=edition.issues.find(x=>x.issue===key);
    history.append(note(checked?'협회 배포본과 주제를 대조합니다.':'이 호는 기기에서만 확인한 잠정 분류입니다.'));
    for(const k of new Set([...v.topics,...(saved[prior]?.topics||[]),...(checked?.topics||[])])){
      const has=v.topics.includes(k),before=saved[prior]?.topics.includes(k);
      const label=[euName(k),has?'사진에서 감지':'사진에서 미확인',prior&&before?'직전 호에서도 감지':prior&&has?'직전 호 대비 신규':'',checked?.topics.includes(k)?'협회 배포본에서 확인':''].filter(Boolean).join(' · ');
      history.append(ref.topics[mapTopic(k)]?internal(label,'analysis/'+mapTopic(k)):note(label));
    }
  }
  pane.append(history,message);draw(current.issue);
  return (box,data)=>{
    const code=el('input');code.setAttribute('aria-label','표지 호수');code.value=data.issue||current.issue;code.maxLength=6;code.readOnly=!!data.issue;
    const choose=(label,n,unit,start)=>picker(label,Array.from({length:n},(_,i)=>[String(i+1),i+1+unit]),String(start),()=>{});
    const month=choose('발행월',12,'월',Number(current.month.slice(-2))),week=choose('주차',5,'주차',1);
    function save(merge){
      const key=code.value.trim(),topics=Object.keys(data.topics).filter(known);
      if(!valid(key)||!topics.length){message.textContent='호수와 감지한 주제를 확인하세요.';return;}
      if(merge&&!saved[key]){message.textContent='추가할 호를 먼저 저장하세요.';return;}
      if(merge&&(saved[key].month!==+month.value||saved[key].week!==+week.value)){message.textContent='저장된 발행월과 주차를 확인하세요.';return;}
      const next={...saved,[key]:{month:+month.value,week:+week.value,topics:[...new Set([...(merge?saved[key].topics:[]),...topics])]}};
      if(persist(next)){draw(key);message.textContent=key+'호 주제 분류를 기기에 저장했습니다.';}
    }
    box.append(note('표지에서 호수·발행월·주차를 확인하세요. 저장을 누르면 이 기기에 호수, 월, 주차와 주제 코드만 남습니다.'),container('tools',code,month,week,makeButton('이 호 저장·교체',()=>save(false)),makeButton('기존 분석에 추가',()=>save(true)),makeButton('결과 지우기',()=>{box.replaceChildren();message.textContent='';})));
  };
}
