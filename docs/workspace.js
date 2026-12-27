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
function dailyStatus(root,d){
  const s=d.stats;
  const count=Object.keys(ref.topics).filter(k=>draftFor(d,k)).length;
  const used=Object.values(d.support).flatMap(v=>v.rows);
  const unique=new Set(used.map(v=>v.src+v.code)).size;
  if(!s){
    root.append(totals(['보관 회차',d.day,'선택한 분석 기준일'],['AI 서술문',count+'개','공개 검증 완료'],['근거 식별자',unique+'개','중복 제외'],['근거 연결',used.length+'건','주제별 합계']));
    return;
  }
  root.append(totals(['일일 수집 경로',s.success+' / '+s.paths,'성공한 경로'],['외부 공개 자료',s.total+'건',s.baseline?'최초 비교 기준':'신규·변경 '+s.changes+'건'],['AI 분석 주제',Object.keys(d.choices).length+' / '+Object.keys(ref.topics).length,'검증된 서술문 '+count+'개'],['주제 분석 근거',s.deep+'건','추가 선별 '+s.screened+' · 관련성 보류 '+s.hold]));
  const health=fold('수집 범위와 분석 기준 · 공시 지표 '+Object.keys(ref.metrics).length+'개 별도 집계',
    note('신규·변경 건수는 등록 시점 기준입니다. 분석에 사용한 자료는 여러 주제에 연결될 수 있습니다. 조회 실패나 지연은 변동이 없다는 뜻이 아닙니다.'),
    note('이번 회차 재분석 '+s.refreshed+'개 · 공시 변경 '+s.issuer_changes+'건 · 처리 대기 '+s.pending+'건 · 분석 오류 '+s.failed+'건'));
  for(const [status,label] of entries(coverageLabels)){
    const names=entries(d.screen.coverage).filter(([,v])=>v===status).map(([k])=>publicNames()[k]||k);
    if(names.length)health.append(para(label,names.join(', ')));
  }
  health.append(navLink('기관별 조회와 검증 현황 →','sources'));
  root.append(health);
}
function htmlReport(d){
  const doc=document.implementation.createHTMLDocument('POSCO 일일 영향 분석 · '+d.day);
  doc.documentElement.lang='ko';
  const meta=el('meta');meta.setAttribute('charset','utf-8');doc.head.prepend(meta);
  const viewport=el('meta');viewport.name='viewport';viewport.content='width=device-width,initial-scale=1';doc.head.append(viewport);
  doc.head.append(el('style','body{font:16px/1.7 system-ui,sans-serif;color:#18181b;max-width:54rem;margin:auto;padding:4%;overflow-wrap:anywhere}h2{border-top:1px solid #bbb;padding-top:1.3em}a{display:block;color:#155e75;margin-bottom:8px}h3{margin-bottom:0}p{margin-top:.4em}small{color:#555}@media print{h2,h3{break-after:avoid}section{break-before:page}}'));
  const body=doc.body;
  body.append(el('h1',doc.title),el('p','공개 자료 기반의 검토 가설입니다. 공시 지표는 '+kst(edition.generated)+' 공개본을 기준으로 표시합니다.'));
  for(const key of new Set([...d.picks,...Object.keys(ref.topics)])){
    const t=ref.topics[key],box=el('section'),role=research?.roles[key];
    box.append(el('h2',(d.picks.includes(key)?'우선 검토 · ':'')+t.title),el('small',draftFor(d,key)?'AI 작성 가설':'공통 검토 기준'),el('p',t.channel));
    for(const [label,text] of titleRow(d,key))box.append(para(label,text));
    if(role)box.append(para('담당과 산출물 제안',[role[0],t.when,role[1]].join(' · ')));
    box.append(el('h3','공시 근거'));
    for(const k of t.metrics){
      const m=ref.metrics[k];
      box.append(link([m.period,m.scope,m.label,m.value].join(' · '),ref.sources[m.doc].url),note(m.locator));
    }
    box.append(el('h3','외부 근거'));
    for(const row of d.support[key].rows){
      const f=evidence(row);
      box.append(f.url?link(roles[row.role]+' · '+f.title,f.url):note(f.title));
    }
    body.append(box);
  }
  const url=URL.createObjectURL(new Blob(['\uFEFF<!doctype html>',doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
  const a=el('a');a.download='POSCO-'+d.day+'.html';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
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
function sensitivity(box,key){
  const m=ref.metrics[key],power=key==='electric';
  if(!['electric','bought'].includes(key)||m.scope!=='포스코 국내 사업장'||m.unit!==(power?'GJ':'만 톤')||base.ref.metrics[key].doc!==(power?'environment':'climate')||Number(m.number)<=0||!/^20\d\d년$/.test(m.period))return;
  const steps=power?[1,5,10,20]:[10000,5000,30000,50000];
  const unit=power?'원/kWh':'원/톤',factor=power?1000/3.6:10000;
  const num=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
  const output=el('strong','','impactAmount'),formula=note('');
  const select=picker(m.label+' 단가 변동',[...steps,...steps.map(n=>-n)].map(n=>[String(n),num(Math.abs(n))+unit+(n<0?' 하락':' 상승')]),String(steps[0]),draw);
  function draw(){
    const delta=Number(select.value);
    output.textContent='연간 투입 비용 약 '+num(Number(m.number)*factor*Math.abs(delta)/1e8)+'억 원 '+(delta<0?'감소':'증가');
    formula.textContent=m.value+(power?' ÷ 3.6 GJ/MWh × 1,000 kWh/MWh':' × 10,000 톤/만 톤')+' × ('+num(delta)+unit+') ÷ 1억';
  }
  draw();
  box.append(container('scenario',el('h3',m.label+' · 단가 민감도'),note(m.scope+' · '+m.period+' 사용량 고정 가정'),select,output,formula,note(m.note),metricLink(key)));
}
function analysisCalculation(box,d,k){
  const m=ref.metrics,source=d.support[k]?.metric;
  if(k==='outlook'){
    const a=m.recent_sales,b=m.recent_op;
    if(a.period===b.period&&[a,b].every(v=>v.scope==='포스코 별도'&&v.unit==='억 원')&&+a.number>0)box.append(para('별도 영업이익률 · '+a.period,b.value+' ÷ '+a.value+' × 100 ≈ '+(+b.number/+a.number*100).toFixed(2)+'%'));
  }else if(k==='materials'||k==='elv'){
    const a=m.bought,h=m.home,s=m.scrap;
    const sum=+a.number + +h.number,den=k==='materials'?+s.number:sum;
    if([a,h,s].every(v=>v.unit==='만 톤'&&v.period===a.period&&v.scope==='포스코 국내 사업장')&&Math.abs(sum-Number(s.number))<=1&&den>0&&+a.number<=den)box.append(para('국내 스크랩 구입분 비중 · '+a.period,a.value+' ÷ '+den+'만 톤 × 100 ≈ '+(+a.number/den*100).toFixed(1)+'% · 폐차에서 회수한 원료의 비중은 별도 확인이 필요합니다.'));
    if(k==='materials')sensitivity(box,'bought');
  }else if(k==='power'&&d.choices[k]==='전력 조달')sensitivity(box,'electric');
  else if(source){
    const v=m[source];
    if(v.unit!=='%'&&v.previous>0&&v.before&&v.method==='table'&&!/범위 변경|비교 불가/.test(v.note))box.append(para(v.label+' · '+v.before+' 대비 증감률','('+v.value+' − '+v.previous+' '+v.unit+') ÷ '+v.previous+' × 100 ≈ '+((v.number/v.previous-1)*100).toFixed(1)+'%'));
  }
}
function screenedPage(root,params){
  const d=dayOf(params),st=d.stats;
  const labels={deep:'주제 분석',screened:'추가 선별',hold:'관련성 보류',pending:'선별 대기',failed:'오류'};
  const selected=params.get('state')||'';
  const path='evidence?day='+d.day;
  const records=d.screen.rows;
  const rows=records.map((r,i)=>{
    const item=evidence(r),name=publicNames()[r.src],meta=r.topic?ref.topics[r.topic].title:r.uses?.map(([k])=>ref.topics[k].title).join(' · ');
    return {key:'ref'+i,title:item.title,label:name,group:name,sub:meta||item.date||r.code,badge:labels[r.state],text:[r.code,item.url,meta].join(' '),item,r};
  }).filter(x=>!selected||x.r.state===selected);
  const controls=container('tools',picker('근거 기준일',edition.days.map(v=>[v.day,v.day]),d.day,v=>location.hash='evidence?day='+v),picker('선별 상태',[['','전체 상태'],...entries(labels).map(([k,v])=>[k,v+' '+st[k]+'건'])],selected,v=>location.hash=path+'&state='+v),navLink('주제별 근거 보기','evidence/used?day='+d.day));
  root.append(note('외부 자료 '+st.total+'건 · 같은 게시물에 실린 호와 관보의 품목별 기록을 구분합니다. 관련성 보류는 주제와의 연결이 불확실한 경우입니다.'));
  explorer(root,{title:'수집한 자료',rows,id:params.get('item'),choices:groups(rows,'모든 기관'),placeholder:'자료명·기관·문서 번호 검색',extra:controls,memoryKey:'screen'+selected,route:x=>path+'&state='+selected+'&item='+x.key,detail(box,{item,r,label,badge}){
    box.append(pill(badge),el('h2',item.title),note([label,item.date,r.code].filter(Boolean).join(' · ')));
    if(item.url)box.append(link('발행기관 원문',item.url,'sourceLine'));
    for(const [k,role] of r.uses||[])box.append(internal(roles[role]+' · '+ref.topics[k].title,'analysis/'+k+'?day='+d.day));
    if(r.topic){
      const t=ref.topics[r.topic];
      box.append(para('공통 검토 기준 · '+t.title,t.channel),para('대응 가설',t.action),internal('영향과 대응 근거','analysis/'+r.topic+'?day='+d.day));
    }
    if(r.state==='hold')box.append(note('철강 사업과의 연관성을 확인하기 전까지 분석 근거에서 제외합니다.'));
  }});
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
  if(!index)return loadError(root);
  const pending=view==='pending',path='events/'+view,events=new Map(index.events.map(e=>[e.id,e]));
  const find=key=>events.get(key);
  const library=new Map([...citationIndex].map(([k,x])=>[k.split(':')[1],x]));
  const links=entries(index.links).filter(([id])=>library.has(id)).map(([id,v])=>{
    const doc=library.get(id);
    const options=doc.day&&doc.day!==v.day?[]:v.options;
    const memory='carbon-event-'+id+'-'+v.day;
    let history=[];
    try{history=JSON.parse(localStorage.getItem(memory)||'[]').filter(a=>['hold','reset'].includes(a.decision)||options.some(([key])=>key===a.decision));}catch{history=[];}
    const saved=history.at(-1)?.decision,target=saved&&saved!=='reset'?(saved==='hold'?null:saved):v.target;
    return {...v,id,options,doc,memory,history,target};
  });
  const state=params.get('state')||'',policy=params.get('policy')||'';
  const change=(key,v)=>{params.set(key,v);params.delete('item');location.hash=path+'?'+params;};
  const controls=container('tools',picker('관련 정책',[['','정책 전체'],...content.policies.map(p=>[p.id,p.title])],policy,v=>change('policy',v)),picker('연결 상태',[['','전체 상태'],['linked','연결됨'],...(pending?[['candidate','검토 후보 있음'],['reviewed','검토 이력 있음']]:[['warning','상태 재확인']]),['unlinked','연결 없음']],state,v=>change('state',v)));
  const rows=(pending?links:index.events).filter(x=>!policy||x.policies.includes(policy)).map(x=>{
    const group=pending?publicNames()[x.doc.source]:index.actions[x.action];
    const related=pending?[]:links.filter(r=>r.target===x.id),linked=pending?!!x.target:!!related.length;
    return {key:x.id,x,related,linked,title:pending?x.doc.title:x.title,label:group,group,sub:[x.day,...x.policies.map(euName),...x.sectors].filter(Boolean).join(' · '),badge:pending?(linked?'연결됨':x.options.length?'검토 후보':'보류'):x.day,text:[x.identifier,x.procedure,x.reason,x.warning].join(' ')};
  }).filter(r=>!state||({linked:r.linked,unlinked:!r.linked,candidate:r.x.options?.length,reviewed:r.x.history?.length,warning:r.x.warning})[state]);
  if(pending)rows.sort((a,b)=>b.x.options.length-a.x.options.length||b.x.day.localeCompare(a.x.day));
  root.append(note('공식 사건 '+events.size+'건 · 분류 자료 '+links.length+'건 · 연결 '+links.filter(i=>i.target).length+'건 · 검토 결과는 이 브라우저에만 저장되며 공식 단계에 영향을 주지 않습니다.'));
  explorer(root,{rows,id:params.get('item'),title:pending?'자료별 연결 검토':'공식 사건과 근거',memoryKey:path,placeholder:'절차·제목·법령 번호 검색',choices:groups(rows,pending?'모든 기관':'모든 절차'),extra:controls,route:r=>{params.set('item',r.key);return path+'?'+params;},detail(box,{x,title,label,sub,related}){
    box.append(pill(label),el('h2',title),note(sub));
    if(!pending){
      box.append(note([x.identifier,x.procedure,x.warning].filter(Boolean).join(' · ')));
      for(const [role,name,url] of x.sources)box.append(link(role+' · '+name,url,'sourceLine'));
      for(const k of x.policies)box.append(internal(euName(k)+' · 적용 일정','policies/'+k));
      for(const r of related)box.append(internal(r.doc.title,'events/pending?item='+r.id));
      if(!related.length)box.append(note('동일 사건으로 확정한 참고자료가 없습니다.'));
      return;
    }
    box.append(link('발행기관 원문',x.doc.url,'sourceLine'),para(x.role+' · '+(index.basis[x.basis]||'일자 미확인'),x.reason));
    if(x.target)box.append(internal('연결된 사건 · '+find(x.target).title,'events/index?item='+x.target));
    const message=note('');message.setAttribute('role','status');
    function save(decision,reason){
      const updates=[...x.history,{decision,reason,at:new Date().toISOString()}].slice(-30);
      try{localStorage.setItem(x.memory,JSON.stringify(updates));}catch{message.textContent='이 브라우저에서 저장하지 못했습니다.';return;}
      params.set('item',x.id);params.delete('state');history.replaceState(null,'','#'+path+'?'+params);activate();
    }
    for(const [key,why] of x.options){
      const event=find(key),reason=picker('연결 근거',[['','근거 선택'],['original','두 원문에서 동일 사건 확인'],['provision','동일 조항·절차 확인']],'',()=>{});
      const groupBox=group(box,event.title);
      groupBox.append(note(event.day+' · '+why),link('공식 사건 원문',event.sources[0][2],'sourceLine'),container('tools',reason,makeButton('사건 연결',()=>reason.value?save(key,reason.value):message.textContent='두 원문을 확인하고 연결 근거를 선택하세요.')));
    }
    const reasons={original:'원문 일치',provision:'조항 일치',unclear:'근거 부족',mixed:'복수 사건',different:'다른 사건',automatic:'자동 판정 복귀'};
    const hold=picker('보류 이유',['unclear','different','mixed'].map(k=>[k,reasons[k]]),'unclear',()=>{});
    box.append(container('tools',hold,makeButton('연결 보류',()=>save('hold',hold.value)),makeButton('자동 판정 복귀',()=>save('reset','automatic'))),message);
    if(x.history.length){
      const log=group(box,'검토 이력');
      for(const v of x.history.slice().reverse())log.append(note(kst(v.at)+' · '+reasons[v.reason]+(find(v.decision)?' · '+find(v.decision).title:'')));
      log.append(makeButton('이력 지우기',()=>{localStorage.removeItem(x.memory);activate();}));
    }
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
