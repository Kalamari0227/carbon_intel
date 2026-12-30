'use strict';
const publicNames=()=>({...agencies,...research?.sectors.sources,lex:'EUR-Lex',hys:'EU 집행위',usadcvd:'미국 연방관보'});
function loadError(root){
  root.append(container('panel',el('p','추가 자료를 불러오지 못했습니다. 연결을 확인하세요.'),makeButton('다시 읽기',()=>location.reload())));
}
function choicesBar(label,options,value){
  const bar=container('switches');bar.setAttribute('aria-label',label);
  for(const [route,name] of options){
    const a=internal(name,route,'choice');
    if(route===value)a.setAttribute('aria-current','page');
    bar.append(a);
  }
  return bar;
}
function reportTools(root){
  const copy=makeButton('보고서 복사',async()=>{
    try{await navigator.clipboard.writeText(by('title').textContent+'\n'+root.innerText);message.textContent='보고서를 복사했습니다.';}
    catch{message.textContent='복사 권한이 없습니다. 본문을 선택해 복사하세요.';}
  });
  const message=el('small');message.setAttribute('role','status');
  by('actions').append(copy,makeButton('인쇄',()=>window.print()),makeButton('다시 읽기',()=>location.reload()),message);
}
function evidencePage(root){
  const rows=[];
  function append(group,title,url,date,code){
    rows.push({key:String(rows.length),title,group,label:group,badge:date,sub:code||'',url,text:code||''});
  }
  for(const p of content.policies)for(const doc of p.docs)append('EU 정책',doc.label,doc.url,doc.status,doc.id);
  for(const n of edition.notices)append('미국 연방관보',ref.products[n.product]+' · '+n.stage,usUrl(n),n.day,n.code+' '+n.cases.join(' '));
  for(const x of [...content.trade,...content.industry,...research.sectors.items])append(publicNames()[x.source]||x.source,x.title,x.url,x.day||x.published,x.keyword);
  explorer(root,{rows,id:location.hash.split('/')[1],title:'발행기관 원문',placeholder:'제목·기관·문서번호',choices:groups(rows,'모든 기관'),route:r=>'evidence/'+r.key,
    detail(box,r){box.append(pill(r.group),el('h2',r.title),note([r.badge,r.sub].filter(Boolean).join(' · ')),link('발행기관에서 열기',r.url,'primary'));}});
}
function weeklyAnalysis(root,params){
  reportTools(root);
  const week=edition.weeks.find(w=>w.start===params.get('week'))||edition.weeks[0];
  weekChanges(root,week);
  const rows=week.topics.map(t=>t.key);
  analysisLinks(root,rows);
}
function analysisLinks(root,keys){
  const topics=[...new Set(keys.map(mapTopic))].filter(k=>ref.topics[k]);
  if(!topics.length)return;
  const pane=container('panel',el('h3','관련 산업 지표'));
  for(const k of topics)pane.append(internal(ref.topics[k].title,'analysis/'+k));
  root.querySelector('.reporttop')?.after(pane);
}
function issueAnalysis(root,params){
  reportTools(root);
  const r=edition.issues.find(i=>i.issue===params.get('issue'))||edition.issues[0];
  if(!r)return;
  const selector=picker('비교 보고서',edition.issues.map(d=>[d.issue,d.issue+'호 · '+d.month]),r.issue,v=>location.hash='brief/kotra?issue='+v);
  root.querySelector('.reporttop').append(selector);
  [...root.querySelectorAll(':scope > .panel')].forEach((box,i)=>box.hidden=edition.issues[i]!==r);
  analysisLinks(root,r.topics);
  imagePanel(root,r);
}
function sectorPage(root,id,params){
  const s=research.sectors;
  const controls=container('tools');
  const filters=[['source','기관',s.sources],['kind','자료 유형',s.kinds],['channels','경로',s.channels],['access','열람 조건',s.access],['policies','EU 정책',s.policies],['topics','주제',s.topics],['precision','날짜',{day:'일 단위',month:'월 단위',unknown:'발행일 미확인'}]];
  for(const [key,name,opts] of filters)controls.append(picker(name,[['',name+' 전체'],...entries(opts)],params.get(key)||'',v=>{
    if(v)params.set(key,v);else params.delete(key);location.hash='sectors?'+params;
  }));
  controls.append(makeButton('필터 초기화',()=>{drafts.delete('sectors');location.hash='sectors';activate();}));
  const rows=s.items.filter(d=>filters.every(([k])=>!params.get(k)||[d[k]].flat().includes(params.get(k)))).map(d=>({key:d.key,title:d.title,label:s.sources[d.source],badge:d.published||'발행일 미확인',sub:s.kinds[d.kind]+' · '+s.access[d.access],group:s.sources[d.source],text:[d.edition,...d.topics.map(k=>s.topics[k]),...d.channels.map(k=>s.channels[k]),...Object.values(d.indicators),...d.policies.map(k=>s.policies[k])].join(' '),d}));
  root.append(controls);
  by('actions').append(makeButton('목록 저장 ↓',()=>download('수요산업-인증',rows.filter(r=>by('reports').querySelector('[data-id="'+r.key+'"]')).map(r=>[r.label,r.badge,r.title,r.sub,r.d.url].join('\t')))));
  explorer(root,{rows,id,title:'수요산업·인증 자료실',placeholder:'자료명, 기간, 표준, 주제 검색',choices:groups(rows,'모든 기관'),route:r=>'sectors/'+r.key+'?'+params,detail(box,{d}){
    box.append(pill(s.sources[d.source]),el('h2',d.title),note(d.channels.map(k=>s.channels[k]).join(' · ')));
    facts(box,[['발행일',d.published||'미확인'],['열람 조건',s.access[d.access]],['표준 판본',d.edition],['상태',s.stages[d.stage]],...entries(d.indicators),['목록 확인',kst(d.checked)]]);
    box.append(link('공식 페이지',d.url,'primary'));
    if(d.kind==='certification')box.append(note('인증 발표 시점과 현재 인증 유효 여부를 구분하세요.'));
    if(d.source==='acea')box.append(note('등록 증감률과 차종 점유율은 서로 다른 지표입니다. 강재 수요 증감률로 해석할 수 없습니다.'));
    for(const k of d.policies)if(lookup(k))box.append(internal(s.policies[k],'policies/'+k));
    const k={rs:'cert',acea:'automotive',wind:'wind-orders',eudca:'construction'}[d.source];
    box.append(internal(ref.topics[k].title+' 관련 지표','analysis/'+k));
    if(['passenger','commercial'].includes(d.kind)){
      const period=d.indicators['집계 기간']||'';
      const prev=s.items.find(v=>v.kind===d.kind&&v.indicators['집계 기간']===period.replace(/^20\d\d/,y=>String(Number(y)-1))&&period&&v!==d);
      if(prev)box.append(internal('전년 동기 · '+prev.title,'sectors/'+prev.key));
    }
  }});
}
function directoryPage(root){
  const storeKey='carbon-interest-v1';
  let saved=[];
  try{const data=JSON.parse(localStorage.getItem(storeKey));if(Array.isArray(data))saved=data;}catch{}
  const options=[...research.sources,{id:'usadcvd',name:'GovInfo · 미국 연방관보',group:'무역구제',home:'https://www.govinfo.gov/app/collection/FR'}];
  const list=container('panel ledger'),query=searchBox('기관명 또는 분류 검색',show),only=picker('관심 표시',[['all','전체 정보원'],['saved','관심 정보원']],'all',show);
  const status=note('');status.setAttribute('role','status');
  function show(){
    list.replaceChildren();
    for(const s of options.filter(s=>matches(query.value,s.name,s.group,s.id)&&(only.value==='all'||saved.includes(s.id)))){
      const pin=makeButton(saved.includes(s.id)?'관심 해제':'관심 등록',()=>{
        const next=saved.includes(s.id)?saved.filter(k=>k!==s.id):[...saved,s.id];
        try{localStorage.setItem(storeKey,JSON.stringify(next));saved=next;show();list.querySelector('[data-source="'+s.id+'"]')?.focus();}
        catch{status.textContent='이 브라우저에서 관심 목록을 저장할 수 없습니다.';}
      });
      pin.dataset.source=s.id;pin.setAttribute('aria-pressed',saved.includes(s.id));
      const route=research.sectors.sources[s.id]?'sectors?source='+s.id:agencies[s.id]?(isIndustry({source:s.id})?'industry':'trade')+'?source='+s.id:s.id.startsWith('posco')?'company':s.id==='usadcvd'?'us':'policies';
      list.append(container('directoryRow',container('',el('strong',s.name),note(s.group)),navLink('자료 보기',route),link('기관 홈페이지',s.home,'more'),pin));
    }
    status.textContent=list.children.length+'개 기관 · 실제 구독은 기관 홈페이지에서 신청하세요.';
    if(!list.children.length)list.append(note('조건에 맞는 정보원이 없습니다. 전체 정보원을 선택하거나 검색어를 바꿔보세요.'));
  }
  root.append(container('tools',query,only),status,list);show();
}
function eventsPage(root,id,params){
  const options={index:'사건별 근거',timeline:'공식 사건',related:'연결 참고자료',market:'조달 사례 비교',tender:'입찰 배점',law:'현행법과 개정안',buyers:'완성차사 구매'};
  const view=Object.hasOwn(options,id)?id:'index';
  const route='events/'+view;
  root.append(choicesBar('사건 분석',entries(options).map(([k,v])=>['events/'+k,v]),route));
  reportTools(root);
  if(view==='index')return incidentsPage(root,view,params);
  if(['timeline','related'].includes(view)){
    const events=content.policies.flatMap(p=>[...p.history,...p.events].map(e=>({p,e})));
    const rows=view==='timeline'?events.sort((a,b)=>b.e.day.localeCompare(a.e.day)).map(({e,p},i)=>({key:'event'+i,title:e.title||e.label||p.title,group:p.title,label:labels[e.kind]||e.kind,sub:p.title,badge:e.day,text:p.sector+' '+e.url,p,e})):
      content.trade.filter(d=>d.policies.length).map(d=>({key:d.id,title:d.title,group:agencies[d.source],label:agencies[d.source],sub:d.policies.map(euName).join(' · '),badge:d.day,text:d.keyword,d}));
    explorer(root,{rows,id:params.get('item'),memoryKey:route,title:options[view],placeholder:'제목, 기관, 문서 번호 검색',choices:groups(rows,view==='timeline'?'모든 정책':'모든 기관'),route:r=>route+'?item='+r.key,detail(box,r){
      box.append(pill(r.label),el('h2',r.title),note(r.badge+' · '+r.sub));
      if(r.d){
        box.append(note('주제별 참고자료입니다. 입법 단계 판정에는 공식 기록을 사용합니다.'),link('발행기관 원문',r.d.url,'sourceLine'));
        for(const k of r.d.policies)if(lookup(k))box.append(internal(lookup(k).title,'policies/'+k));
      }else{
        if(r.e.url)box.append(link('공식 근거',r.e.url,'sourceLine'));
        if(r.e.at)box.append(note('브뤼셀 '+r.e.at+' · 한국 '+r.e.korea));
        box.append(internal('입법 이력과 적용 일정','policies/'+r.p.id),internal('관련 공개 지표','analysis/'+r.p.id));
        for(const d of content.trade.filter(d=>d.policies.includes(r.p.id)).slice(0,8))box.append(internal(d.title,'trade/'+d.id));
      }
    }});return;
  }
  const a=research.auto,section=a.sections.find(s=>s.id===view);
  root.append(container('reporttop',container('',el('h2',section.title),note(section.subtitle)),pill(a.asof+' 검토본')));
  const cite=(box,refs)=>{for(const k of refs)box.append(link(...a.sources[k],'sourceLine'));};
  if(view==='market'){
    const market=a.market;
    root.append(container('panel',el('h3','발주 조건과 공급 사례'),el('p',a.summary)));
    const rows=[...market.tenders,...market.buyers,market.policy].map((d,i)=>({key:'market'+i,title:d.buyer,sub:d.part,group:d.country||d.supplier||'EU 정책',label:d.stage,badge:d.date||d.supplier,text:[d.country,d.grade,d.fact,d.winner].join(' '),d}));
    explorer(root,{rows,id:params.get('item'),title:'자동차 조달 분석',memoryKey:route,placeholder:'발주처, 공급사, 강종 검색',choices:groups(rows,'국가·공급사 전체'),route:r=>route+'?item='+r.key,detail(box,{d}){
      box.append(pill(d.stage),el('h2',d.buyer),el('p',d.part));
      facts(box,[['공고일',d.date],['공급사',d.supplier],['강종',d.grade],['평가',d.score],['낙찰',d.winner]]);
      box.append(para('확인한 사실',d.fact));if(d.boundary)box.append(para('비교 범위',d.boundary));
      box.append(note(d.at));cite(box,d.refs);
    }});return;
  }
  if(view==='tender'){
    const t=a.tender,p=t.points,box=container('panel',el('h3',t.id+' · 전기버스 '+t.units+'대'),note('공고상 마감 '+t.deadline+' · '+kst(t.deadline)+' · 변경 여부는 발주처에서 확인하세요.'));
    facts(box,[['가격',p.price+'점'],['보증',p.warranty+'점'],['배터리',p.battery+'점'],['골조',p.frame+'점'],...t.materials.map(([k,n])=>[k,n+'점'])]);
    root.append(box);
  }
  for(const row of section.items){
    const box=container('panel',pill(row.kind),el('h3',row.title),el('p',row.body));
    if(row.note)box.append(para('검토 기준',row.note));box.append(note(row.at));cite(box,row.refs);root.append(box);
  }
}
function extendedSearch(add){
  if(research){
    for(const d of research.sectors.items)add('수요산업·인증',d.title,'sectors/'+d.key,[research.sectors.sources[d.source],...d.topics.map(k=>research.sectors.topics[k])].join(' '));
    for(const x of research.auto.sections)add('자동차 조달',x.title,'events/'+x.id,x.subtitle+' '+x.items.map(r=>r.title).join(' '));
    for(const [i,r] of [...research.auto.market.tenders,...research.auto.market.buyers].entries())add('자동차 조달',r.buyer+' · '+r.part,'events/market?item=market'+i,r.fact);
  }
  if(remedies){
    for(const r of remedies.records.filter(x=>x.barcode))add('결정 메모',r.d+' · '+r.title,'us/records?item='+r.id,[r.barcode,r.per,...r.cases,...r.issues.map(i=>i.title)].join(' '));
    for(const [k,v] of entries(remedies.laws))add('법령·용어',v[1]+' · '+v[3],'us/lex?item='+encodeURIComponent(k),v.slice(0,5).join(' '));
    for(const [i,r] of remedies.court.entries())add('판례',r.id+' · '+r.title,'us/court?item=court'+i,r.result);
  }
}
let stopImages=()=>{};
function imagePanel(root,r){
  const pane=el('details','','panel photo');
  const input=el('input');input.type='file';input.accept='image/png,image/webp,image/jpeg';input.multiple=true;input.setAttribute('aria-label','브리핑 사진 선택');
  const state=note('');state.setAttribute('role','status');
  const out=container(''),run=makeButton('분석 시작',begin,'primary'),stop=makeButton('분석 중지',()=>cancel('분석을 중지했습니다.'));
  let worker,timer,saveTopics;
  run.disabled=stop.disabled=true;
  input.onchange=()=>{out.replaceChildren();state.textContent='';run.disabled=!input.files.length;};
  function cancel(text){
    clearTimeout(timer);worker?.terminate();worker=null;stop.disabled=true;input.disabled=false;
    run.disabled=!input.files.length;state.textContent=text;
  }
  stopImages=()=>cancel('');
  function begin(){
    if(worker)return;
    const files=[...input.files];out.replaceChildren();
    if(!files.length||files.length>40||files.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>12*1024*1024))return cancel('같은 호 사진 1~40장, 한 장당 12MB 이하로 선택하세요.');
    state.textContent='이 기기에서 글자 인식 준비 중…';input.disabled=run.disabled=true;stop.disabled=false;
    const fail=()=>cancel('사진을 읽지 못했습니다. 연결 상태와 파일 형식을 확인하고 다시 시도하세요.');
    try{
      worker=new Worker('./image-reader.js?v=8');
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        if(data.error)return cancel(({size:'한 장이 2천만 화소를 초과합니다.',mixed:'호수가 다른 사진이 있습니다.',duplicate:'중복 사진을 제외하세요.'})[data.error]||'사진을 읽지 못했습니다. 선명한 사진으로 다시 시도하세요.');
        if(data.progress)state.textContent=data.progress+' / '+files.length+'장 분석 중';
        if(!data.done)return;
        cancel('사진 '+files.length+'장 · 인식 불확실 '+data.weak+'장 · '+(data.issue?data.issue+'호':'호수 확인 필요'));
        if(data.issue&&data.issue!==r.issue){
          out.append(note('선택한 호와 사진의 호수가 달라 배포본 비교를 보류했습니다.'),note(Object.keys(data.topics).map(euName).join(' · ')));
          if(Object.keys(data.topics).length)saveTopics(out,data);
          return;
        }
        const keys=Object.keys(data.topics);
        if(!keys.length){out.append(note('주제를 판독하지 못했습니다. 표지와 본문을 확인하세요.'));return;}
        const render=()=>{
          out.replaceChildren(el('h3',r.issue+'호와 주제 대조 · 잠정 결과'));
          for(const k of new Set([...keys,...r.topics])){
            const pages=data.topics[k],label=pages?r.topics.includes(k)?'공통':'사진에서만 감지':'배포본에서만 확인';
            out.append(el('p',euName(k)+' · '+label+(pages?' · 사진 '+pages.join(', ')+'번':'')));
            if(r.topics.includes(k)&&ref.topics[mapTopic(k)])out.append(internal('공개 근거와 지표','analysis/'+mapTopic(k)));
          }
        };
        const review=()=>{render();saveTopics(out,data);};
        if(!data.issue)out.append(makeButton(r.issue+'호로 확인하고 비교',review),makeButton('다른 호로 저장',()=>{out.replaceChildren(note(keys.map(euName).join(' · ')));saveTopics(out,data);}));else review();
      };
      timer=setTimeout(()=>cancel('제한 시간이 지났습니다. 사진을 나누어 다시 선택하세요.'),300000);
      worker.postMessage(files);
    }catch{fail();}
  }
  pane.append(el('summary','카카오톡 브리핑 사진으로 먼저 보기'),note('선택한 '+r.issue+'호와 비교합니다. 사진과 인식 문장은 기기 밖으로 전송하거나 보관하지 않습니다. 한 호씩 JPG·PNG·WebP 최대 40장, 각 12MB 이하입니다.'),container('tools',input,run,stop),state,out,link('문자 인식 도구 이용 조건','./ocr-LICENSE.txt','more'));
  saveTopics=photoHistory(pane,r);
  root.querySelector('.reporttop').after(pane);
}
