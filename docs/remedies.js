'use strict';
const usSections=[
  ['영향 브리핑',{weekly:'주간 영향 브리핑'}],
  ['사건·공고',{cases:'사건·심사기간별',list:'전체 목록',records:'공고·메모 통합검색'}],
  ['차수 비교',{compare:'사건별 세율 추이','compare/all':'전체 사건 비교'}],
  ['쟁점·리스크',{issues:'쟁점별 이력',risk:'차기 심사 리스크'}],
  ['경보·경쟁사',{alerts:'보조금 조기경보',signals:'자동 탐지 후보',peers:'경쟁사별 요율',claims:'경쟁사 대응',green:'탄소중립 설비'}],
  ['제소·지원',{petitions:'제소업체 주장',policy:'국내 지원정책',references:'서면 인용 근거',notices:'지원사업 공고'}],
  ['법령·판례',{lex:'법령·용어',court:'판례 추적'}],
  ['분석·검증',{program:'세율 기여도',logic:'판단 변화',audit:'데이터 검증'}]
];
function usNav(root,view){
  const groups=usSections.map(([label,views])=>['us/'+Object.keys(views)[0],label]);
  const index=usSections.findIndex(([,views])=>Object.hasOwn(views,view));
  const options=entries(usSections[index][1]).map(([k,v])=>['us/'+k,v]);
  root.append(choicesBar('미국 업무 영역',groups,groups[index][0]));
  if(options.length>1)root.append(choicesBar('미국 세부 분석',options,'us/'+view));
}
const topicLabels={mtar:'발전전력 매입 MTAR',ltar:'전력 공급 LTAR',power:'전력 요금',kets:'배출권 K-ETS',carbon:'탄소중립 설비',loan:'정책 대출',land:'토지',tax:'세액공제'};
const refTypes={supp:'추가 질의',brief:'의견서',rebuttal:'반박서',verify:'검증',nsaReply:'신규 주장 답변',nsaMemo:'신규 주장 메모',nsa:'신규 보조금 주장',init:'개시'};
const usBase=()=> 'https://github.com/Kalamari0227/USADCVD/blob/'+remedies.revision+'/';
const memoBy=b=>remedies.records.find(r=>r.barcode===b);
const product=r=>ref.products[r.p[0]]||r.p[0];
const recordUrl=r=>r.barcode?usBase()+'memos/'+r.barcode+'.pdf':usUrl({day:r.d,code:r.id.split(':')[0]});
const rateText=n=>Number.isFinite(n)?n.toFixed(2)+'%':'수치 미확인';
const shortRecord=r=>[r.d,product(r),r.t,r.per,r.k].filter(Boolean).join(' · ');
function usTable(headers,rows){
  const table=el('table'),head=el('thead'),body=el('tbody'),row=el('tr');
  for(const title of headers){const th=el('th',title);th.scope='col';row.append(th);}
  head.append(row);table.append(head,body);
  for(const cells of rows){
    const line=el('tr');
    for(const value of cells){const cell=el('td');cell.append(value??'—');line.append(cell);}
    body.append(line);
  }
  const wrap=container('scrollTable',table);wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',headers.join(' · '));return wrap;
}
function docButton(r,text){
  return makeButton(text||shortRecord(r),()=>recordDialog(r),'docButton');
}
function memoRef(box,b,page,second){
  const r=memoBy(b);
  if(!r)return;
  box.append(docButton(r,shortRecord(r)+' · '+b+(page?' · '+[page,second].filter(Boolean).join(', ')+'쪽':'')+' ›'));
}
function caseExtras(box,n){
  if(!remedies)return;
  const r=remedies.records.find(x=>x.id.split(':')[0]===n.code&&x.p[0]===n.product);
  if(!r)return;
  if(r.per)box.append(note('심사기간 '+r.per));
  addRates(box,r);
  const related=remedies.records.filter(x=>x.barcode&&x.cases.some(c=>n.cases.includes(c))&&(!r.per||r.per===x.per));
  if(related.length){
    const list=group(box,r.per?'같은 사건·심사기간의 메모':'동일 사건 메모 · 기간 별도 확인');
    for(const m of related)list.append(docButton(m));
  }
  if(r.cases.length)box.append(internal('사건별 세율 추이','us/compare?case='+r.cases[0]));
}
function addRates(box,r){
  if(!r.rates.length)return;
  box.append(usTable(['대상 기업·조합','표시 요율'],r.rates.map(v=>[v.n||v.company,v.r!=null?v.r+'%':v.rate])),note('기업명과 조합은 공개 색인 표기입니다. 대상 기간과 적용 기준을 원문에서 확인하세요.'));
}
function recordDetail(box,r,dialog=false){
  box.append(pill(r.barcode?'결정 메모':'미국 연방관보'),el('h2',shortRecord(r)),el('p',r.title));
  facts(box,[['사건번호',r.cases.join(', ')],['심사기간',r.per||'별도 확인'],['문서번호',r.barcode||r.id.split(':')[0]],['출처',r.barcode?'공개 PDF 파일 지문 대조 완료':'공개 색인 대조']]);
  if(!dialog)box.append(makeButton('상세 보기',()=>recordDialog(r),'primary'));
  box.append(link(r.barcode?'결정 메모 PDF':'관보 원문',recordUrl(r),'more'));
  addRates(box,r);
  if(r.barcode){
    box.append(note('공개 메모 기반 AI 요약입니다. 상무부 원문과 적용 범위를 대조하세요.'));
    for(const [label,text] of [['메모 요약',r.summary],['포스코 관련 내용',r.posco],['판단 변화',r.changes]])if(text)box.append(para(label,text));
    if(r.issues.length){
      const g=group(box,'쟁점별 판단 · '+r.issues.length+'건');
      for(const x of r.issues){
        const detail=el('details');detail.append(el('summary',x.title),el('p',x.position));g.append(detail);
      }
    }
    if(r.programs.length)box.append(usTable(['제도','표시 요율','해설'],r.programs.map(x=>[x.name,x.rate,x.note])));
    const cites=entries(remedies.citations[r.barcode]||{});
    if(cites.length){
      const terms=el('details','','inlineDetail');terms.append(el('summary','인용 법령·용어 '+cites.length+'개'));
      for(const [k,pages] of cites){
        const l=remedies.laws[k];
        terms.append(internal(l[1]+' · '+l[3]+' · '+pages.join(', ')+'쪽','us/lex?item='+encodeURIComponent(k)));
      }
      box.append(terms);
    }
    box.append(note('PDF '+r.pages+'쪽 · SHA-256 '+r.digest));
  }
  const more=remedies.records.filter(x=>x!==r&&x.cases.some(k=>r.cases.includes(k))&&r.per&&r.per===x.per);
  if(more.length){
    const related=group(box,'같은 사건·심사기간');
    for(const x of more)related.append(docButton(x));
  }
}
function recordDialog(r){
  const d=by('notice'),box=d.querySelector('article');box.replaceChildren();
  recordDetail(box,r,true);if(!d.open)d.showModal();
  d.scrollTop=0;d.querySelector('.close').focus();
}
function recordsView(root,view,params){
  const kind=params.get('kind')||'',period=params.get('period')||'';
  const path='us/'+view;
  const set=(k,v)=>{params.delete('item');if(v)params.set(k,v);else params.delete(k);location.hash=path+'?'+params;};
  const records=remedies.records.filter(r=>(!kind||(kind==='memo')===!!r.barcode)&&(!period||r.per===period));
  const rows=records.map(r=>({key:r.id,title:product(r)+' · '+r.k,label:r.t,badge:r.d,group:product(r),sub:[r.per,...r.cases,r.barcode||r.id.split(':')[0]].filter(Boolean).join(' · '),text:JSON.stringify(r),r}));
  const type=picker('자료 유형',[['','전체 자료'],['notice','공고'],['memo','결정 메모']],kind,v=>set('kind',v));
  const per=picker('심사기간',[['','심사기간 전체'],...[...new Set(remedies.records.map(x=>x.per).filter(Boolean))].sort().reverse().map(x=>[x,x])],period,v=>set('period',v));
  if(view==='list'){
    const list=container('panel'),count=note(''),q=searchBox('품목·문서 번호 검색',show);
    const pick=picker('품목',groups(rows,'모든 품목'),'',show);
    function show(){
      const subset=rows.filter(x=>(!pick.value||pick.value===x.group)&&matches(q.value,x.text,x.title));
      count.textContent=subset.length+'건';
      list.replaceChildren(subset.length?usTable(['자료','사건번호','심사기간','문서'],subset.map(({r})=>[docButton(r),r.cases.join(' · '),r.per||'미확인',r.barcode||r.id.split(':')[0]])):note('검색어나 필터를 변경하세요.'));
    }
    root.append(container('tools',q,pick,type,per),count,list);show();return;
  }
  explorer(root,{rows,id:params.get('item'),memoryKey:view+kind+period,title:usViews[view],placeholder:'공고·결정 메모·쟁점·기업 검색',choices:groups(rows,'전 품목'),extra:container('tools',type,per),route:x=>{params.set('item',x.key);return path+'?'+params;},detail:(box,x)=>recordDetail(box,x.r)});
}
function compareView(root,all,params){
  const codes=entries(remedies.cases).map(([k,v])=>[k,k+' · '+ref.products[v]]);
  const selected=codes.find(([k])=>k===params.get('case'))?.[0]||'C-580-884';
  const box=container('panel',el('h2',all?'전체 사건 비교':'사건별 세율 추이'),note('관보에 표시된 기업별 수치입니다. 예비·최종·정정과 생산자·수출자 조합을 구분하세요. 미확인 값은 0으로 계산하지 않습니다.'));
  if(!all)root.append(picker('사건번호',codes,selected,v=>location.hash='us/compare?case='+v));
  const rows=[];
  for(const [code] of codes.filter(([k])=>all||k===selected)){
    const found=remedies.records.filter(r=>!r.barcode&&r.cases.includes(code)&&r.rates.length);
    if(!found.length)rows.push([code,'—','수치 미확인','—','—',internal('사건 검색','us/records','more')]);
    for(const r of found)for(const x of r.rates){
      const val=Number(x.r),cell=container('rateCell',el('strong',x.r+'%'));
      if(Number.isFinite(val)&&val>=0){const meter=el('meter');meter.max=Math.max(1,...found.flatMap(a=>a.rates.map(v=>Number(v.r)).filter(Number.isFinite)));meter.value=val;meter.setAttribute('aria-label',x.n+' '+x.r+'%');cell.append(meter);}
      rows.push([code,r.per||'미확인',r.k,x.n,cell,docButton(r,r.d)]);
    }
  }
  box.append(usTable(['사건','심사기간','단계','공고상 대상','세율','공고일'],rows));root.append(box);
}
function remedyView(root,view,params){
  const u=remedies;
  if(view==='weekly'){
    const start=root.querySelector('select').value,end=new Date(Date.parse(start)+6*86400000).toISOString().slice(0,10);
    const memos=u.records.filter(r=>r.barcode&&r.d>=start&&r.d<=end);
    const pane=container('panel',el('h3','선택한 주의 결정 메모 · '+memos.length+'건'));
    for(const r of memos)pane.append(docButton(r));
    pane.append(note('세부 분석 기준 '+u.generated.slice(0,10)+' · 관보 색인은 별도 자동 갱신'),navLink('공고·메모 통합검색 →','us/records'));
    root.append(pane);return;
  }
  if(view==='list'||view==='records')return recordsView(root,view,params);
  if(view==='compare'||view==='compare/all')return compareView(root,view==='compare/all',params);
  if(view==='audit'){
    const memos=u.records.filter(r=>r.barcode);

    root.querySelector('.signals').before(container('panel',el('h2','공개 자료 대조'),note('기준 '+u.generated.slice(0,10)+' · 결정 메모 PDF '+memos.length+'건의 SHA-256 일치 · 관보 품목별 기록 '+(u.records.length-memos.length)+'건. 파일 일치 여부와 해석의 정확성은 별도로 확인하세요.'),link('대조한 공개 판본',usBase()+'index.html','sourceLine')));
    return;
  }
  const rows=[];
  function add(x,title,group,label,badge,sub,key){
    const r=memoBy(x.b);
    rows.push({key:key||view+rows.length,title,group:group||'기타',label:label||group,badge:badge||r?.d,sub:sub||(r?[product(r),r.per,r.k].filter(Boolean).join(' · '):''),text:JSON.stringify(x)+' '+(r?.cases||[]).join(' '),x});
  }
  const topic=k=>topicLabels[k]||k;
  if(view==='issues')for(const r of u.records.filter(r=>r.barcode))for(const i of r.issues)add({b:r.barcode,...i},i.title,product(r),i.posco?'포스코 관련':r.t);
  if(view==='risk'||view==='alerts'){
    for(const x of u.followups)add(x,x.name,x.company,'후속 판단 확인');
    for(const x of u.tracks)add(x,x.name,x.company,topic(x.topic),x.events.at(-1)?.stage,x.scope);
    if(view==='risk')for(const x of u.pairs)add(x,x.title,topic(x.topic),'선행 판단 비교',x.decision);
  }
  if(view==='signals')for(const x of [...u.signals,...u.hits])add(x,x.match,x.tag||x.type,x.tag||x.type);
  if(view==='peers')for(const x of u.bench)add(x,x.firm+' · '+topic(x.k),x.firm,x.status,rateText(x.rate));
  if(view==='claims')for(const x of u.ideas)add(x,x.title,x.firm,x.firm,x.outcome);
  if(view==='green')for(const x of u.carbon)add(x,x.title,'탄소중립 설비','설비 지원');
  if(view==='petitions')for(const x of u.claims)add(x,x.title,x.party,x.party,x.outcome);
  if(view==='policy'||view==='notices')for(const x of view==='policy'?u.korea:u.list)add(x,x.title,x.agency,x.term||x.target,x.date,x.agency);
  if(view==='references')for(const x of u.refs)add(x,x.title,refTypes[x.kind],refTypes[x.kind],x.when);
  if(view==='court')for(const x of u.court)add(x,x.title,x.n,x.code,x.period,x.result);
  if(view==='logic')for(const x of u.pairs)add(x,x.title,topic(x.topic),x.decision);
  if(view==='lex')for(const [key,x] of entries(u.laws))add(x,x[1]+' · '+x[3],x[0],x[0],'',x[2]||x[4],key);
  if(view==='program')for(const x of u.rates)add(x,x.name,product(memoBy(x.b)),x.status,rateText(x.rate));
  const descriptions={signals:'공개 메모의 문구를 찾은 후보입니다. 별도 판단이 필요합니다.',peers:'같은 제도라도 조사 기간과 기업이 다를 수 있습니다. 측정 불가는 0%가 아닙니다.',claims:'공개 결정 메모에 인용된 주장과 상무부 판단을 구분합니다.',program:'제도별 요율과 공고 총계는 각각의 근거에서 확인합니다. 누락값과 반올림 차이가 있을 수 있습니다.',notices:'공고가 특정 기업의 신청이나 실제 수혜를 의미하지 않습니다.',risk:'공개 절차와 후속 확인 문구에 따른 검토 후보입니다.',references:'공개 결정 메모에 인용된 서면의 서지정보입니다.'};
  explorer(root,{rows,id:params.get('item'),memoryKey:'us/'+view,title:usViews[view],choices:groups(rows,'전체 분류'),placeholder:'쟁점·기업·근거 검색',extra:note(descriptions[view]||'공개 색인 기준 '+u.generated.slice(0,10)),route:r=>'us/'+view+'?item='+encodeURIComponent(r.key),detail(box,r){
    const x=r.x;
    box.append(pill(r.label),el('h2',r.title),note(r.sub));
    if(view==='lex'){
      box.append(el('p',x[4]));if(x[5])box.append(link('법령 원문',x[5],'sourceLine'));
      const g=group(box,'결정 메모 인용 위치');
      for(const [b,terms] of entries(u.citations))if(Object.hasOwn(terms,r.key))memoRef(g,b,terms[r.key].join(', '));
      if(g.children.length===1)g.append(note('연결된 메모가 없습니다.'));return;
    }
    if(view==='court'){
      for(const [date,title,desc,url] of x.events)box.append(para(date+' · '+title,desc),link('원문',url,'sourceLine'));
      if(x.tip)box.append(para('검토 기준',x.tip));
      if(x.note)box.append(note(x.note));return;
    }
    if(view==='risk'){
      box.append(para('차기 검토 조건','같은 사건에서 조사 대상 회사와 심사기간이 달라졌는지 먼저 확인하세요. 후속 메모에서 종전 판단 근거가 유지되는지 확인하기 전에는 요율 변화를 추정하지 않습니다.'));
    }
    if(view==='program'||view==='peers'){
      const total=view==='program'&&u.totals[x.b];
      facts(box,[['대상',x.firm||'POSCO'],['상태',x.status],['제도별 요율',rateText(x.rate)],['공고 총계',total?rateText(total.total):null]]);
      if(total){
        const record=u.records.find(v=>v.id===total.id);if(record)box.append(docButton(record,total.id+' · 관보 '+total.p+'쪽'));
      }
      const prior=(view==='program'?u.rates:u.bench).filter(v=>v.k===x.k&&v.firm===x.firm&&memoBy(v.b).cases.some(c=>memoBy(x.b).cases.includes(c)));
      if(prior.length>1)box.append(usTable(['심사기간','단계','요율','상태'],prior.map(v=>[memoBy(v.b).per||'미확인',docButton(memoBy(v.b),memoBy(v.b).k),rateText(v.rate),v.status])));
    }
    for(const [field,label] of [['scope','대상 범위'],['company','대상'],['party','제소업체'],['claim','주장'],['evidence','제출 근거'],['position','쟁점 검토'],['outcome','판단 결과'],['result','상무부 판단'],['decision',view==='logic'?'변화':'상무부 판단'],['why','판단 근거 비교'],['desc','확인 내용'],['summary','공고 요약'],['question','검토 질문'],['docs','대조 자료'],['check','추가 확인'],['period','공고상 기간'],['note','유의사항']])if(x[field])box.append(para(label,x[field]));
    if(x.events)for(const event of x.events){box.append(para(event.stage,event.desc));memoRef(box,event.b,event.p);}
    if(x.b)memoRef(box,x.b,x.p,x.b2?null:x.p2);
    if(x.b2)memoRef(box,x.b2,x.p2);
    if(x.url)box.append(link('기업마당 공고 원문',x.url,'sourceLine'));
    if(view==='issues'){
      const term=x.title.match(/K-ETS|LTAR|MTAR|AFA|탄소중립|세액공제|배출권|전력|교차소유|차등가격|원산지/i)?.[0];
      if(term){
        const others=rows.filter(v=>v.x.b!==x.b&&v.title.toLowerCase().includes(term.toLowerCase()));
        if(others.length){const g=group(box,'유사 쟁점 · '+term);for(const v of others.slice(0,10))g.append(internal(v.badge+' · '+v.title,'us/issues?item='+v.key));}
      }
    }
  }});
}
