'use strict';
const usSections=[
  ['영향 브리핑',{weekly:'주간 영향 브리핑'}],
  ['조사 진행',{procedures:'절차 이벤트'}],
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
  if(r.perBy)for(const [code,period] of entries(r.perBy))box.append(internal(code+' · '+period,'us/compare?case='+code));
  if(r.poscoNames?.length)box.append(para('공고에 기재된 대상',r.poscoNames.join(' · ')));
  if(r.resc?.length)box.append(para('재심 철회 관련 표기',r.resc.join(' · ')));
  if(r.ns)box.append(para('개별 심사 비선정 기업 요율',r.ns.r+'% · '+r.ns.l));
  recordSteps(box,r);
  if(!dialog)box.append(makeButton('상세 보기',()=>recordDialog(r),'primary'));
  box.append(link(r.barcode?'결정 메모 PDF':'관보 원문',recordUrl(r),'more'));
  addRates(box,r);
  if(r.barcode){
    box.append(note('공개 메모 기반 AI 요약입니다. 상무부 원문과 적용 범위를 대조하세요.'));
    for(const [label,text] of [['메모 요약',r.summary],['포스코 관련 내용',r.posco],['판단 변화',r.changes]])if(text)box.append(para(label,text));
    if(r.outcomes?.length)box.append(usTable(['쟁점','자료','판정 분류','원문 위치'],r.outcomes.map(o=>[o.title,o.kind,o.outcome,o.locator])));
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
    for(const [key,pages] of entries(r.courts||{})){
      const i=remedies.court.findIndex(c=>c.id===key);
      if(i>=0)box.append(internal('판례 '+key+' · '+pages.join(', ')+'쪽','us/court?item=court'+i));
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
    const pickCase=picker('사건별 목록',[['','모든 사건'],...Object.keys(remedies.cases).map(c=>[c,c])],'',show);
    const stage=picker('판정 단계',[['','모든 단계'],...[...new Set(records.map(r=>r.k))].map(k=>[k,k])],'',show);
    let visible=[];
    function show(){
      const subset=rows.filter(x=>(!pickCase.value||x.r.cases.includes(pickCase.value))&&(!stage.value||x.r.k===stage.value)&&(!pick.value||pick.value===x.group)&&matches(q.value,x.text,x.title));
      visible=subset.map(x=>x.r);count.textContent=subset.length+'건';
      list.replaceChildren(subset.length?usTable(['자료','사건번호','심사기간','문서'],subset.map(({r})=>[docButton(r),r.cases.join(' · '),r.per||'미확인',r.barcode||r.id.split(':')[0]])):note('검색어나 필터를 변경하세요.'));
    }
    root.append(container('tools',q,pick,type,per,pickCase,stage,makeButton('CSV 저장 ↓',()=>csvFile(visible))),count,list);show();return;
  }
  explorer(root,{rows,id:params.get('item'),memoryKey:view+kind+period,title:usViews[view],placeholder:'공고·결정 메모·쟁점·기업 검색',choices:groups(rows,'전 품목'),extra:container('tools',type,per),route:x=>{params.set('item',x.key);return path+'?'+params;},detail:(box,x)=>recordDetail(box,x.r)});
}
const coreNonSelected=new Set(['2024-02019','2024-17858','2025-08713','2026-00192','2026-14026','2026-20699']);
function compareRatesForRecord(r){
  const named=(r.rates||[]).map(x=>({...x,n:x.n+(coreNonSelected.has(r.id)&&r.cases.includes('C-580-879')?' · 비선정 기업 세율':'')}));
  if(r.ns&&!named.length)named.push({n:'비선정 기업 세율 (POSCO 포함)',r:String(r.ns.r)});
  return named;
}
function compareView(root,all,params){
  const codes=entries(remedies.cases).map(([k,v])=>[k,k+' · '+ref.products[v]]);
  const selected=codes.find(([k])=>k===params.get('case'))?.[0]||'C-580-884';
  const box=container('panel',el('h2',all?'전체 사건 비교':'사건별 세율 추이'),note('관보에 표시된 기업별 수치입니다. 예비·최종·정정과 생산자·수출자 조합을 구분하세요. 미확인 값은 0으로 계산하지 않습니다.'));
  if(!all)root.append(picker('사건번호',codes,selected,v=>location.hash='us/compare?case='+v));
  if(!all){caseRounds(root,selected);roundCompare(root,selected);}
  const rows=[];
  for(const [code] of codes.filter(([k])=>all||k===selected)){
    const found=remedies.records.filter(r=>!r.barcode&&r.cases.includes(code)&&compareRatesForRecord(r).length);
    if(!found.length)rows.push([code,'—','수치 미확인','—','—',internal('사건 검색','us/records','more')]);
    for(const r of found)for(const x of compareRatesForRecord(r)){
      const val=Number(x.r),cell=container('rateCell',el('strong',x.r+'%'));
      if(Number.isFinite(val)&&val>=0){const meter=el('meter');meter.max=Math.max(1,...found.flatMap(a=>compareRatesForRecord(a).map(v=>Number(v.r)).filter(Number.isFinite)));meter.value=val;meter.setAttribute('aria-label',x.n+' '+x.r+'%');cell.append(meter);}
      rows.push([code,r.per||'미확인',r.k,x.n,cell,docButton(r,r.d)]);
    }
  }
  box.append(usTable(['사건','심사기간','단계','공고상 대상','세율','공고일'],rows));root.append(box);
}

// Reviewed POSCO CVD program rates, not company-wide rates or a reconstruction of missing items.
const cvdGroups={mtar:['전력 판매 · MTAR','#265aa9'],ltar:['전력 구매 · LTAR','#169789'],kets:['배출권 · K-ETS','#9165bd'],tax:['세제','#d9982e'],loan:['대출','#548aaf'],other:['기타','#8392a4']};
const cvdModes={f:'최종 간 비교',p:'예비 간 비교',stage:'예비 → 최종',cross:'품목별 · 최종',crossp:'품목별 · 예비'};
const cvdShort={'C-580-884':'열연','C-580-882':'냉연','C-580-888':'후판'};
const cvdRound=n=>Math.round((n+Number.EPSILON)*100)/100;
const cvdGroup=k=>['ltar','mtar','kets'].includes(k)?k:/^(rsta|rslta|fta|quota|merger|vat)/i.test(k)?'tax':/loan|exportGrowth/.test(k)?'loan':'other';
function cvdProgramRows(data){
  const byMemo=new Map();
  for(const x of data.rates||[]){
    if(!byMemo.has(x.b))byMemo.set(x.b,[]);
    byMemo.get(x.b).push(x);
  }
  const rows=[];
  for(const m of data.records){
    if(!m.barcode||!/^\d{4}$/.test(m.per)||m.cases.length!==1||!m.cases[0].startsWith('C-')||!/^결정 메모 \((예비|최종)\)$/.test(m.k))continue;
    const items=byMemo.get(m.barcode);
    if(!items?.length)continue;
    const valid=x=>Number.isFinite(x.rate)&&x.rate>=0&&(!x.firm||/^(POSCO|포스코)$/i.test(x.firm));
    const numeric=items.filter(valid),unique=new Set(items.map(x=>x.k)).size===items.length;
    const groups=Object.fromEntries(Object.keys(cvdGroups).map(k=>{
      const vals=numeric.filter(x=>cvdGroup(x.k)===k);
      return [k,unique&&vals.length?cvdRound(vals.reduce((a,x)=>a+x.rate,0)):null];
    }));
    const sum=unique&&numeric.length?cvdRound(numeric.reduce((a,x)=>a+x.rate,0)):null;
    const t=data.totals?.[m.barcode],total=Number.isFinite(t?.total)&&t.total>=0?t.total:null;
    rows.push({b:m.barcode,code:m.cases[0],year:m.per,stage:m.k.includes('예비')?'p':'f',date:m.d,items,groups,sum,total,
      gap:sum!==null&&total!==null?cvdRound(total-sum):null,unknown:items.length-numeric.length,duplicate:!unique});
  }
  // An ambiguous original determination must not be treated as two comparable rows.
  return rows.filter(r=>rows.filter(x=>x.code===r.code&&x.year===r.year&&x.stage===r.stage).length===1)
    .sort((a,b)=>a.year.localeCompare(b.year)||b.stage.localeCompare(a.stage)||a.code.localeCompare(b.code));
}
function cvdProgramSelection(rows,options={}){
  const codes=[...new Set(rows.map(r=>r.code))].sort((a,b)=>(a==='C-580-884'?-1:b==='C-580-884'?1:a.localeCompare(b)));
  const code=codes.includes(options.code)?options.code:codes[0];
  const mode=Object.hasOwn(cvdModes,options.mode)?options.mode:'f';
  const phase=['p','crossp'].includes(mode)?'p':'f',cross=mode.startsWith('cross'),stage=mode==='stage';
  const local=rows.filter(r=>r.code===code),possible=local.filter(r=>r.stage===phase&&(!stage||local.some(x=>x.year===r.year&&x.stage==='p')));
  const target=possible.find(r=>r.year===options.year)||possible.at(-1)||null;
  const older=target?possible.filter(r=>r.year<target.year):[];
  const baseline=target&&!cross?(stage?local.find(r=>r.year===target.year&&r.stage==='p'):older.find(r=>r.year===options.prior)||older.at(-1))||null:null;
  const chart=!target?[]:cross?codes.map(c=>rows.find(r=>r.code===c&&r.stage===phase&&r.year===target.year)).filter(Boolean):stage?[baseline,target].filter(Boolean):possible;
  return {code,mode,codes,possible,older,target,baseline,chart,cross,stage};
}
function cvdProgramChart(root,params){
  const rows=cvdProgramRows(remedies),panel=container('panel cvd-panel');
  panel.id='cvd-program-chart';root.append(panel);
  const state=()=>cvdProgramSelection(rows,{code:params.get('chartCase'),mode:params.get('chartMode'),year:params.get('chartYear'),prior:params.get('chartPrior')});
  function change(name,value,reset=[]){
    params.set(name,value);for(const k of reset)params.delete(k);
    history.replaceState(null,'','#us/program?'+params);draw();
  }
  const field=(title,options,value,fn)=>{const s=picker('CVD '+title,options,value,fn);return container('cvd-field',el('span',title),s);};
  const label=r=>[cvdShort[r.code]||ref.products[remedies.cases[r.code]]||r.code,r.year+'년',r.stage==='p'?'예비':'최종'].join(' · ');
  const yearOptions=list=>list.map(r=>[r.year,r.year+'년']);
  const pct=rateText,delta=x=>Number.isFinite(x)?(x>0?'+':'')+x.toFixed(2)+'%p':'비교 보류';
  function draw(){
    const v=state();panel.replaceChildren(el('h2','보조금 프로그램별 세율 기여도'),note('POSCO · CVD | 원심사의 공개 결정 메모에서 확인된 직접 요율만 집계합니다. 미확인·측정 불가·판단 유보는 0%가 아닙니다.'));
    const fields=container('tools cvd-filters',field('품목',v.codes.map(c=>[c,(cvdShort[c]||ref.products[remedies.cases[c]]||c)+' · '+c]),v.code,x=>change('chartCase',x,['chartYear','chartPrior'])),field('비교 방식',Object.entries(cvdModes),v.mode,x=>change('chartMode',x,['chartYear','chartPrior'])));
    if(v.target){
      if(!v.cross&&!v.stage&&v.older.length)fields.append(field('기준 POR',yearOptions(v.older),v.baseline?.year,x=>change('chartPrior',x)));
      fields.append(field('대상 POR',yearOptions(v.possible),v.target.year,x=>change('chartYear',x,['chartPrior'])));
    }
    panel.append(fields);
    if(!v.target){panel.append(note('현재 선택에서 검토된 비교 자료가 없습니다. 다른 품목 또는 비교 방식을 선택하세요.'));return;}
    const {target,baseline}=v;
    const metric=(name,value)=>container('cvd-metric',el('span',name),el('strong',value));
    panel.append(container('cvd-metrics',metric('관보 총세율 · '+label(target),pct(target.total)),metric('확인 수치 합계',pct(target.sum)),metric(baseline?'관보 총세율 증감':'관보 − 확인 합계',delta(baseline&&target.total!==null&&baseline.total!==null?cvdRound(target.total-baseline.total):baseline?null:target.gap))));
    const max=Math.max(.01,...v.chart.flatMap(r=>[r.total||0,r.sum||0]));
    const chart=container('cvd-bars');
    const ns='http://www.w3.org/2000/svg';
    const svgEl=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,a] of Object.entries(attrs))e.setAttribute(k,a);return e;};
    for(const r of v.chart){
      const row=container('cvd-row'+(r.b===target.b?' cvd-focus':'')),info=container('cvd-row-title',el('strong',v.cross?label(r):r.year+' '+(r.stage==='p'?'예비':'최종')),el('span','관보 '+pct(r.total),'cvd-total'));
      const track=container('cvd-track');
      if(r.sum===null)track.append(note('집계 보류'));
      else {
        const svg=svgEl('svg',{viewBox:'0 0 1000 42',role:'img','aria-label':label(r)+' · 확인 수치 합계 '+pct(r.sum)+' · 관보 '+pct(r.total)});
        svg.append(svgEl('rect',{x:0,y:0,width:1000,height:42,rx:5,fill:'#e8edf4'}));
        let left=0;
        for(const [k,[name,color]] of Object.entries(cvdGroups)){
          const value=r.groups[k];if(!(value>0))continue;
          const width=value/max*1000,rect=svgEl('rect',{x:left,y:0,width,height:42,fill:color});
          const title=svgEl('title',{});title.textContent=name+' '+pct(value);rect.append(title);svg.append(rect);
          if(width>=105){const t=svgEl('text',{x:left+width/2,y:26,'text-anchor':'middle',fill:'white','font-size':'20','font-weight':'600'});t.textContent=pct(value);svg.append(t);}
          left+=width;
        }
        track.append(svg);
      }
      const stats=container('cvd-row-note',el('span','확인 합계 '+pct(r.sum)),el('span','차이 '+delta(r.gap)),el('span',r.unknown+'개 수치 미확인'));
      if(r.items.some(x=>x.k==='ltar'&&x.status==='기타'))stats.append(el('span','LTAR 판단 보류','cvd-warning'));
      if(r.duplicate)stats.append(el('span','중복 항목 · 집계 보류','cvd-warning'));
      const t=remedies.totals?.[r.b],m=memoBy(r.b),notice=t&&remedies.records.find(x=>x.id===t.id&&x.cases.includes(r.code));
      const sources=container('cvd-refs',link('결정 메모 '+r.b,recordUrl(m)));
      if(notice&&t.p)sources.append(link('관보 '+t.id+' · '+t.p+'쪽','https://www.govinfo.gov/content/pkg/FR-'+notice.d+'/pdf/'+t.id+'.pdf#page='+t.p));
      row.append(info,track,stats,sources);chart.append(row);
    }
    panel.append(chart,container('cvd-legend',...Object.entries(cvdGroups).map(([k,[name]])=>container('cvd-key',el('span','', 'cvd-dot cvd-'+k),el('span',name)))),note('막대는 확인된 프로그램 수치 합계이며 관보 총세율과 다를 수 있습니다. 차이는 기타 항목으로 임의 배분하지 않습니다. 기준 공개 판본 '+remedies.generated.slice(0,10)+' · 후판 C-580-888 (탄소·합금강).'));
    if(v.cross&&v.chart.length<v.codes.length)panel.append(note('동일 POR·단계의 검토 자료가 없는 품목은 비교에서 제외했습니다.'));
    const cols=v.cross?v.chart:[baseline,target].filter(Boolean);
    const keys=[...new Set(cols.flatMap(r=>r.items.map(x=>x.k)))];
    const values=(r,k)=>r.items.filter(x=>x.k===k),textValue=x=>Number.isFinite(x.rate)?pct(x.rate):x.k==='ltar'&&x.status==='기타'?'판단 보류':x.status||'수치 미확인';
    const diff=!v.cross&&cols.length===2;
    const lines=keys.map(k=>{const xs=cols.map(r=>values(r,k));const item=xs.flat()[0];
      const cells=xs.map((arr,i)=>arr.length===1?container('cvd-cell',el('span',textValue(arr[0])),link('메모 '+arr[0].p+'쪽',recordUrl(memoBy(cols[i].b))+'#page='+arr[0].p)):arr.length?'중복 · 확인 필요':'미확인');
      const d=diff&&xs.every(a=>a.length===1&&Number.isFinite(a[0].rate))?cvdRound(xs[1][0].rate-xs[0][0].rate):null;
      return [item.name,...cells,...(diff?[delta(d)]:[])];
    });
    for(const [name,key] of [['확인 수치 합계','sum'],['관보 총세율','total'],['차이 · 관보 − 합계','gap']]){
      const vv=cols.map(r=>r[key]);lines.push([name,...vv.map(n=>key==='gap'?delta(n):pct(n)),...(diff?[vv.every(Number.isFinite)?delta(cvdRound(vv[1]-vv[0])):'비교 보류']:[])]);
    }
    panel.append(el('h3','프로그램별 상세 비교'),note('동일 제도의 양쪽 수치가 모두 확인될 때만 증감을 계산합니다.'),usTable(['프로그램',...cols.map(label),...(diff?['증감']:[])],lines));
    panel.append(internal('데이터 검증 · 근거 대조','us/audit','more'),internal('사건별 세율 추이','us/compare?case='+target.code,'more'));
  }
  draw();
}

// Peer data are already PDF-checked selected programs, not a company's complete subsidy decomposition.
function cvdPeerRows(data){
  const memos=new Map(data.records.filter(r=>r.barcode).map(r=>[r.barcode,r])),by=new Map();
  for(const x of data.bench||[]){
    const m=memos.get(x.b);
    if(!m||m.cases.length!==1||!m.cases[0].startsWith('C-')||!/^\d{4}$/.test(m.per)||!/^결정 메모 \((예비|최종)\)$/.test(m.k)||!x.firm)continue;
    const key=x.b+'|'+x.firm;
    if(!by.has(key))by.set(key,{b:x.b,code:m.cases[0],year:m.per,stage:m.k.includes('예비')?'p':'f',firm:x.firm,items:[]});
    by.get(key).items.push(x);
  }
  return [...by.values()].map(r=>{
    const unique=new Set(r.items.map(x=>x.k)).size===r.items.length,
      values=r.items.filter(x=>Number.isFinite(x.rate)&&x.rate>=0),
      groups=Object.fromEntries(Object.keys(cvdGroups).map(k=>{
        const v=values.filter(x=>cvdGroup(x.k)===k);
        return [k,unique&&v.length?cvdRound(v.reduce((a,x)=>a+x.rate,0)):null];
      }));
    return {...r,groups,sum:unique&&values.length?cvdRound(values.reduce((a,x)=>a+x.rate,0)):null,total:null,unknown:r.items.length-values.length};
  }).sort((a,b)=>a.year.localeCompare(b.year)||b.stage.localeCompare(a.stage)||a.firm.localeCompare(b.firm));
}
function cvdPeerPanel(root,params){
  const all=cvdPeerRows(remedies),codes=[...new Set(all.map(r=>r.code))].sort();
  const panel=container('panel cvd-panel');panel.id='cvd-peer-chart';root.append(panel);
  const change=(k,v,reset=[])=>{if(v)params.set(k,v);else params.delete(k);for(const x of reset)params.delete(x);history.replaceState(null,'','#us/program?'+params);draw();};
  function draw(){
    const code=codes.includes(params.get('peerCase'))?params.get('peerCase'):'C-580-879';
    const local=all.filter(r=>r.code===code),firms=[...new Set(local.map(r=>r.firm))].sort();
    const firm=firms.includes(params.get('peerFirm'))?params.get('peerFirm'):'';
    const phase=['p','f'].includes(params.get('peerStage'))?params.get('peerStage'):'f';
    const rows=local.filter(r=>(!firm||r.firm===firm)&&r.stage===phase);
    panel.replaceChildren(el('h2','기업별 주요 보조금 제도 · 확인된 부분 기여도'),note('6개 CVD 사건의 검토된 기업별 프로그램을 표시합니다. 일부 제도(전력·배출권 등)의 확인 수치만 합산하므로 공식 총세율·전체 기여도·비선정 POSCO 요율이 아닙니다. 서로 다른 기업의 분모와 수혜 범위를 동일하게 단정하지 마세요.'));
    panel.append(container('tools',picker('기업별 CVD 품목',codes.map(c=>[c,(ref.products[remedies.cases[c]]||c)+' · '+c]),code,x=>change('peerCase',x,['peerFirm'])),picker('기업별 조사 대상',[['','모든 조사 기업'],...firms.map(f=>[f,f])],firm,x=>change('peerFirm',x)),picker('기업별 판정 단계',[['f','최종'],['p','예비']],phase,x=>change('peerStage',x))));
    if(!rows.length){panel.append(note('이 단계·기업의 검토 수치가 없습니다. 미확인이지 0%를 뜻하지 않습니다.'));return;}
    const max=Math.max(.01,...rows.map(r=>r.sum||0)),chart=container('cvd-bars'),ns='http://www.w3.org/2000/svg';
    const svgEl=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
    for(const r of rows){
      const label=r.year+'년 '+(r.stage==='p'?'예비':'최종')+' · '+r.firm,row=container('cvd-row',container('cvd-row-title',el('strong',label),el('span','부분 합계 '+rateText(r.sum),'cvd-total'))),track=container('cvd-track');
      if(r.sum===null)track.append(note('수치 확인 대기'));
      else{
        const svg=svgEl('svg',{viewBox:'0 0 1000 42',role:'img','aria-label':label+' · 확인 부분 합계 '+rateText(r.sum)});
        svg.append(svgEl('rect',{x:0,y:0,width:1000,height:42,rx:5,fill:'#e8edf4'}));
        let left=0;
        for(const [k,[name,color]] of Object.entries(cvdGroups)){
          const val=r.groups[k];if(!(val>0))continue;
          const width=val/max*1000,rect=svgEl('rect',{x:left,y:0,width,height:42,fill:color});
          const t=svgEl('title',{});t.textContent=name+' '+rateText(val);rect.append(t);svg.append(rect);
          if(width>=105){const t=svgEl('text',{x:left+width/2,y:26,'text-anchor':'middle',fill:'white','font-size':'20','font-weight':'600'});t.textContent=rateText(val);svg.append(t);}
          left+=width;
        }
        track.append(svg);
      }
      const m=memoBy(r.b),items=r.items.map(x=>[(topicLabels[x.k]||cvdGroups[cvdGroup(x.k)][0]),Number.isFinite(x.rate)?rateText(x.rate):x.status||'미확인',link('메모 '+x.p+'쪽',recordUrl(m)+'#page='+x.p)]);
      row.append(track,note('검토 제도 '+r.items.length+'개 · 수치 미확인 '+r.unknown+'개'),fold('제도별 수치와 원문',usTable(['제도','확인 요율','근거'],items)),link('결정 메모 '+r.b,recordUrl(m)));chart.append(row);
    }
    panel.append(chart,container('cvd-legend',...Object.entries(cvdGroups).map(([k,[name]])=>container('cvd-key',el('span','','cvd-dot cvd-'+k),el('span',name)))),internal('관보상 사건별 총세율 확인','us/compare?case='+code,'more'));
  }draw();
}
function programScope(root,params){
  const peer=params.get('scope')==='peer';
  root.append(container('panel',el('h3','세율 분석 범위'),note('포스코 직접 기여도 3개 사건 · 조사기업의 확인된 주요 제도 6개 사건'),container('tools',internal('포스코 개별 세율 기여도','us/program',peer?'more':'primary'),internal('6개 CVD 사건 기업별 기여도','us/program?scope=peer',peer?'primary':'more'),internal('원문 검토 범위','us/audit','more'))));
  if(peer)cvdPeerPanel(root,params);else cvdProgramChart(root,params);
}
function verifiedPetitions(){
  return [...remedies.claims,...(remedyEvidence?.reviewed||[])];
}
function evidenceCoverage(root){
  if(!remedyEvidence)return;
  const p=container('panel',el('h2','공개 결정 메모 분석 범위'),note('원문 텍스트 검색과 의미 검토를 구분합니다. 후보 0건은 주장이나 프로그램이 없다는 뜻이 아닙니다.'));
  const documents=remedyEvidence.documents,reviewed=verifiedPetitions(),memos=new Map(remedies.records.filter(r=>r.barcode).map(r=>[r.barcode,r]));
  p.append(container('cvd-metrics',...[['원문 텍스트 검색',documents.length+'건 / '+documents.reduce((n,x)=>n+x.pages,0)+'쪽'],['검토된 제소업체 주장',reviewed.length+'건'],['자동 문구 검토 후보',remedyEvidence.candidates.length+'건']].map(([l,v])=>container('cvd-metric',el('span',l),el('strong',v)))));
  const table=Object.keys(remedies.cases).map(code=>{
    const ds=documents.filter(d=>d.case.includes(code)),has=b=>memos.get(b)?.cases.includes(code);
    return [internal(code+' · '+ref.products[remedies.cases[code]],'us/compare?case='+code),String(ds.length),String(ds.reduce((n,x)=>n+x.candidates,0)),String(reviewed.filter(x=>has(x.b)).length),String(new Set(remedies.rates.filter(x=>has(x.b)).map(x=>x.b)).size),String(new Set(remedies.bench.filter(x=>has(x.b)).map(x=>x.b)).size)];
  });p.append(usTable(['사건','PDF 검색','문구 후보','검토된 주장','직접 요율 메모','기업별 부분 요율 메모'],table),note('0: 현재 검토된 해당 유형의 기록 없음. 원문 미확보·미조사·비선정·자료 미검토는 개별 문서에서 구분해야 합니다.'),internal('제소업체 주장과 후보','us/petitions','more'),internal('세율 기여도','us/program','more'));root.append(p);
}
function petitionCandidates(root,params){
  if(!remedyEvidence)return;
  const all=remedyEvidence.candidates,panel=container('panel',el('h2','공개 원문에서 찾은 제소·의견 문구'),note('자동 탐지 후보입니다. 해당 기업이 실제 제출자인지, 어느 나라·사건의 주장인지, 상무부 수용 여부는 원문과 서면을 확인해야 합니다. 인용된 다른 사건이나 복수 국가 문구도 포함될 수 있습니다.'));
  const codes=[...new Set(all.flatMap(x=>memoBy(x.b)?.cases||[]))].sort(),parties=[...new Set(all.map(x=>x.party))].sort(),visible=container(''),count=note('');
  let shown=20;
  const c=picker('후보 사건',[['','전체 사건'],...codes.map(k=>[k,k+' · '+ref.products[remedies.cases[k]]])],'',reset),
    p=picker('후보 주장자',[['','전체 주장자'],...parties.map(k=>[k,k])],'',reset);
  function reset(){shown=20;draw();}
  function draw(){
    const rows=all.filter(x=>(!c.value||memoBy(x.b)?.cases.includes(c.value))&&(!p.value||x.party===p.value));count.textContent=rows.length+'개 후보 · '+Math.min(rows.length,shown)+'개 표시';
    visible.replaceChildren(...rows.slice(0,shown).map(x=>{
      const m=memoBy(x.b);return fold(x.party+' · '+(m?.cases.join(', ')||'')+' · '+(m?.per||m?.k||'')+' · '+x.page+'쪽',note(x.kind+' · 원문 발췌(검토 후보)'),el('p',x.excerpt),link('결정 메모 '+x.b+' · '+x.page+'쪽',recordUrl(m)+'#page='+x.page));
    }));
    if(rows.length>shown)visible.append(makeButton('20개 더 보기',()=>{shown+=20;draw();}));
    if(!rows.length)visible.append(note('현재 검색 조건의 자동 문구 후보가 없습니다. 자료 미확인과 주장 없음은 다릅니다.'));
  }
  panel.append(container('tools',c,p),count,visible);root.append(panel);draw();
}

function remedyView(root,view,params){
  const u=remedies;
  if(view==='weekly'){
    const start=root.querySelector('select').value,end=new Date(Date.parse(start)+6*86400000).toISOString().slice(0,10);
    weeklyDelta(root,start,end);
    const memos=u.records.filter(r=>r.barcode&&r.d>=start&&r.d<=end);
    const pane=container('panel',el('h3','선택한 주의 결정 메모 · '+memos.length+'건'));
    for(const r of memos)pane.append(docButton(r));
    pane.append(note('세부 분석 기준 '+u.generated.slice(0,10)+' · 관보 색인은 별도 자동 갱신'),navLink('공고·메모 통합검색 →','us/records'));
    root.append(pane);return;
  }
  if(view==='list'||view==='records')return recordsView(root,view,params);
  if(view==='compare'||view==='compare/all')return compareView(root,view==='compare/all',params);
  if(view==='program')programScope(root,params);
  if(view==='audit'){
    evidenceCoverage(root);
    auditTotals(root);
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
  if(view==='issues'||view==='risk'){
    const outcomes=u.records.flatMap(m=>(m.outcomes||[]).map(v=>({...v,m})));
    const panel=fold('쟁점별 수용 여부 · '+outcomes.length+'건',note('공개 결정 메모 색인의 분류입니다. 각 판정의 적용 범위와 이유는 해당 문서에서 확인하세요.'));
    const table=container(''),kind=picker('수용 여부',[['','전체 결과'],...[...new Set(outcomes.map(o=>o.outcome))].map(k=>[k,k])],'',draw);
    const code=picker('판단 사건',[['','전체 사건'],...[...new Set(outcomes.flatMap(o=>o.m.cases))].map(k=>[k,k])],'',draw);
    function draw(){
      const rows=outcomes.filter(o=>(!kind.value||o.outcome===kind.value)&&(!code.value||o.m.cases.includes(code.value)));
      table.replaceChildren(note(rows.length+'건'),usTable(['쟁점','판정 분류','문서와 심사기간','원문 위치'],rows.map(o=>[o.title,o.outcome,docButton(o.m),o.locator])));
    }
    panel.append(container('tools',kind,code),table);draw();root.append(panel);
    if(view==='risk'){
      const cases=entries(u.cases).map(([k,v])=>{
        const list=u.records.filter(r=>r.cases.includes(k)&&r.per);
        const recent=list.find(r=>/예비|최종/.test(r.k));
        const pending=recent&&recent.k.includes('예비')&&!list.some(r=>r.per===recent.per&&r.k.includes('최종')&&r.d>=recent.d);
        const cases=outcomes.filter(x=>x.m.cases.includes(k)&&x.outcome==='불수용'&&x.m.k.includes('최종')&&x.m.per);
        const repeated=[...new Set(cases.map(o=>o.title))].filter(t=>new Set(cases.filter(o=>o.title===t).map(o=>o.m.per)).size>=2);
        return [internal(k+' · '+ref.products[v],'us/compare?case='+k),recent?docButton(recent):'판단 대기',pending?'후속 최종 판정 대조':'최신 절차 확인',repeated.join(', ')||'반복 확인 전'];
      });
      root.append(fold('사건별 차기 검토 · '+cases.length+'건',note('반복 항목은 서로 다른 두 심사기간 이상의 최종 메모에서 같은 제목이 불수용으로 분류된 경우에만 표시합니다.'),usTable(['사건','최근 예비·최종','후속 확인','반복 불수용 쟁점'],cases)));
    }
  }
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
  if(view==='petitions')for(const x of verifiedPetitions())add(x,x.title,x.party,x.party,x.outcome);
  if(view==='policy'||view==='notices')for(const x of view==='policy'?u.korea:u.list)add(x,x.title,x.agency,x.term||x.target,x.date,x.agency);
  if(view==='references')for(const x of u.refs)add(x,x.title,refTypes[x.kind],refTypes[x.kind],x.when);
  if(view==='court')for(const x of u.court)add(x,x.title,x.n,x.code,x.period,x.result);
  if(view==='logic')for(const x of u.pairs)add(x,x.title,topic(x.topic),x.decision);
  if(view==='lex')for(const [key,x] of entries(u.laws))add(x,x[1]+' · '+x[3],x[0],x[0],'',x[2]||x[4],key);
  if(view==='program')for(const x of u.rates)add(x,x.name,product(memoBy(x.b)),x.status,rateText(x.rate));
  const descriptions={signals:'공개 메모의 문구를 찾은 후보입니다. 별도 판단이 필요합니다.',peers:'같은 제도라도 조사 기간과 기업이 다를 수 있습니다. 측정 불가는 0%가 아닙니다.',claims:'공개 결정 메모에 인용된 주장과 상무부 판단을 구분합니다.',program:'제도별 요율과 공고 총계는 각각의 근거에서 확인합니다. 누락값과 반올림 차이가 있을 수 있습니다.',notices:'공고가 특정 기업의 신청이나 실제 수혜를 의미하지 않습니다.',risk:'공개 절차와 후속 확인 문구에 따른 검토 후보입니다.',references:'공개 결정 메모에 인용된 서면의 서지정보입니다.'};
  const extra=container('tools',note(descriptions[view]||'공개 색인 기준 '+u.generated.slice(0,10)));
  let filtered=rows;
  const filters=[['case','사건',r=>memoBy(r.x.b)?.cases||[]],['period','심사기간',r=>[memoBy(r.x.b)?.per]],['status','판단·상태',r=>[r.x.status||r.x.outcome||r.x.decision]],['topic','세부 쟁점',r=>[r.x.topic&&topic(r.x.topic)]]];
  for(const [key,label,value] of filters){
    const options=[...new Set(rows.flatMap(value).filter(Boolean))];
    if(options.length<2||options.length>50)continue;
    const choice=params.get(key)||'';
    extra.append(picker(label+' 필터',[['',label+' 전체'],...options.map(v=>[v,v])],choice,v=>{
      params.delete('item');if(v)params.set(key,v);else params.delete(key);location.hash='us/'+view+'?'+params;
    }));
    if(choice)filtered=filtered.filter(r=>value(r).includes(choice));
  }
  explorer(root,{rows:filtered,id:params.get('item'),memoryKey:'us/'+view,title:usViews[view],choices:groups(filtered,'전체 분류'),placeholder:'쟁점·기업·근거 검색',extra,route:r=>{params.set('item',r.key);return 'us/'+view+'?'+params;},detail(box,r){
    const x=r.x;
    box.append(pill(r.label),el('h2',r.title),note(r.sub));
    if(view==='lex'){
      box.append(el('p',x[4]));if(x[5])box.append(link('법령 원문',x[5],'sourceLine'));
      u.court.forEach((c,i)=>{if(c.laws?.includes(r.key))box.append(internal('관련 판례 · '+c.title,'us/court?item=court'+i));});
      const g=group(box,'결정 메모 인용 위치');
      for(const [b,terms] of entries(u.citations))if(Object.hasOwn(terms,r.key))memoRef(g,b,terms[r.key].join(', '));
      if(g.children.length===1)g.append(note('연결된 메모가 없습니다.'));return;
    }
    if(view==='court'){
      for(const [date,title,desc,url] of x.events)box.append(para(date+' · '+title,desc),link('원문',url,'sourceLine'));
      for(const key of x.laws||[])if(u.laws[key])box.append(internal(u.laws[key][1]+' · '+u.laws[key][3],'us/lex?item='+encodeURIComponent(key)));
      for(const m of u.records)if(m.courts?.[x.id])memoRef(box,m.barcode,m.courts[x.id].join(', '));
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
  if(view==='petitions')petitionCandidates(root,params);
}
function caseRounds(root,code){
  const periods=remedies.periods?.[code]||{};
  const items=remedies.records.filter(r=>r.cases.includes(code));
  function range(r){
    const value=r.perBy?.[code];
    if(!value)return r.per;
    const dates=value.split('-').map(n=>{
      const [m,d,y]=n.split('/');
      return [y?.length===2?'20'+y:y,m?.padStart(2,'0'),d?.padStart(2,'0')].join('-');
    });
    return entries(periods).find(([,p])=>p.b===dates[0]&&p.e===dates[1])?.[0].slice(4)||value;
  }
  const groups=new Map();
  for(const r of items){
    const k=range(r)||'별도 절차·기간 미확인';
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(r);
  }
  const panel=container('panel',el('h2',code+' · 심사기간별 기록'),note('심사 대상 기간과 공고일을 구분합니다. 정정·재심·법원 판결 반영 여부는 관보에서 확인하세요.'));
  for(const [key,rows] of groups){
    const period=periods['REV:'+key];
    const detail=el('details','','inlineDetail');
    detail.append(el('summary',(period?period.b+' ~ '+period.e:key)+' · '+rows.length+'건'));
    if(period)detail.append(note('심사기간 '+key+' · '+code));
    for(const r of rows)detail.append(docButton(r,r.d+' · '+r.k+' · '+r.id));
    panel.append(detail);
  }
  root.append(panel);
}
function recordSteps(box,r){
  const key='carbon-check-'+(r.digest||r.id);
  const states=['대상 품목과 사건번호 대조','심사기간과 적용일 확인','기업별 세율과 정정 여부 확인','후속 결정과 판례 검토'];
  const detail=el('details','','inlineDetail'),summary=el('summary'),msg=note('이 브라우저에만 저장합니다.');
  detail.append(summary,msg);
  let flags=0;
  try{flags=Number(localStorage.getItem(key))&15;}catch{}
  function status(){summary.textContent='검토표 · '+states.filter((v,i)=>flags&(1<<i)).length+' / 4';}
  function write(v){
    flags=v;status();
    try{if(v)localStorage.setItem(key,String(v));else localStorage.removeItem(key);}catch{msg.textContent='현재 화면에서만 유지합니다.';}
  }
  states.forEach((name,i)=>{
    const input=el('input'),label=el('label','','reviewStep');input.type='checkbox';input.checked=!!(flags&(1<<i));
    input.onchange=()=>write(input.checked?flags|(1<<i):flags&~(1<<i));
    label.append(input,name);detail.append(label);
  });
  detail.append(makeButton('검토표 초기화',()=>{write(0);for(const el of detail.querySelectorAll('input'))el.checked=false;}));
  status();box.append(detail);
}
function csvFile(records){
  const clean=value=>{
    const text=String(value??'').replace(/[\r\n\t]+/g,' ');
    return '"'+(/^\s*[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
  };
  const rows=[['일자','품목','사건번호','심사기간','단계','문서번호','대상과 표시 요율','출처']];
  for(const r of records)rows.push([r.d,product(r),r.cases.join(' / '),r.per||entries(r.perBy||{}).map(v=>v.join(' ')).join(' / '),r.k,r.id,r.rates.map(x=>[x.n||x.company,x.r!=null?x.r+'%':x.rate].join(' ')).join(' / '),recordUrl(r)]);
  const a=el('a'),url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(clean).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download='AD-CVD.csv';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function roundCompare(root,code){
  const memos=remedies.records.filter(r=>r.barcode&&r.cases.includes(code)&&r.per);
  if(memos.length<2)return;
  const options=memos.map(r=>[r.barcode,r.per+' · '+r.k+' · '+r.d]);
  const a=picker('기준 차수',options,options[1][0],show),b=picker('비교 차수',options,options[0][0],show);
  const result=container('roundResult');
  const section=container('panel',el('h2',code+' · 두 차수 비교'),note('왼쪽은 기준, 오른쪽은 비교 차수입니다. 단위는 퍼센트포인트(%p)입니다.'),container('tools',a,b,makeButton('순서 바꾸기',()=>{[a.value,b.value]=[b.value,a.value];show();})),result);
  function show(){
    result.replaceChildren();
    if(a.value===b.value){result.append(note('서로 다른 두 차수를 선택하세요.'));return;}
    const pair=[a.value,b.value].map(memoBy);
    const columns=container('pair');
    for(const r of pair){
      const t=remedies.totals[r.barcode];
      const col=container('scenario',el('h3',r.per+' · '+r.k),docButton(r,'결정 메모 '+r.barcode),note(r.issues.length+'개 쟁점'));
      if(t){
        col.append(el('strong','관보 총세율 '+rateText(t.total)));
        const notice=remedies.records.find(x=>x.id===t.id);
        if(notice)col.append(docButton(notice,'공고 '+t.id+' · '+t.p+'쪽'));
      }else addRates(col,r);
      if(r.changes)col.append(para('판단 변화',r.changes));
      for(const o of r.outcomes||[])col.append(para(o.title+' · '+o.outcome,o.kind+' · '+o.locator));
      columns.append(col);
    }
    result.append(columns);
    const groups=pair.map(m=>remedies.rates.filter(x=>x.b===m.barcode));
    const names=new Set(groups.flat().map(x=>x.k));
    const value=x=>x?(Number.isFinite(x.rate)?rateText(x.rate):x.status):'확인 안 됨';
    if(names.size){
      const rows=[...names].map(k=>{
        const [left,right]=groups.map(g=>g.filter(x=>x.k===k));
        const matched=left.length===1&&right.length===1&&[...left,...right].every(x=>Number.isFinite(x.rate));
        const delta=matched?right[0].rate-left[0].rate:null;
        return [(right[0]||left[0]).name,left.map(value).join(', ')||'—',right.map(value).join(', ')||'—',delta===null?'비교 보류':(delta>0?'+':'')+delta.toFixed(2)+'%p'];
      });
      result.append(usTable(['제도','기준','비교','증감'],rows),note('두 차수에서 동일 제도에 수치가 한 개씩 확인될 때만 계산합니다. 제도별 합계와 총세율은 다를 수 있습니다.'));
    }
    const topics=container('pair');
    for(const r of pair){
      const col=el('div');
      for(const x of r.issues){
        const d=el('details','','inlineDetail');d.append(el('summary',x.title),el('p',x.position));col.append(d);
      }
      topics.append(col);
    }
    result.append(fold('쟁점별 판단 대조',topics));
  }
  show();root.append(section);
}
function auditTotals(root){
  const rows=entries(remedies.totals).map(([b,t])=>{
    const r=memoBy(b);
    const rates=remedies.rates.filter(x=>x.b===b&&Number.isFinite(x.rate));
    const sum=rates.reduce((n,x)=>n+x.rate,0);
    return [docButton(r),rateText(t.total),rates.length?rateText(sum):'—',rates.length?(t.total-sum).toFixed(2)+'%p':'—'];
  });
  root.querySelector('.signals').before(fold('관보 총세율과 제도별 확인 수치 대조 · '+rows.length+'건',note('공고 총세율에서 수치가 있는 제도별 요율의 합을 뺀 값입니다. 차이만으로 원인이나 오류를 단정할 수 없습니다.'),usTable(['메모','관보 총세율','확인 합계','차이'],rows)));
}
function weeklyDelta(root,start,end){
  const ago=day=>new Date(Date.parse(day)-604800000).toISOString().slice(0,10);
  const periods=[[start,end],[ago(start),ago(end)]];
  const rows=periods.map(([a,b])=>edition.notices.filter(r=>r.day>=a&&r.day<=b));
  const items=periods.map(([a,b])=>remedies.records.filter(r=>r.barcode&&r.d>=a&&r.d<=b));
  const panel=container('panel',el('h2','직전 주와 비교'),usTable(['구분','선택한 주','직전 주'],[['기간',...periods.map(v=>v.join(' ~ '))],['관보 문서',...rows.map(v=>new Set(v.map(n=>n.code)).size)],['품목별 기록',...rows.map(v=>v.length)],['결정 메모',...items.map(v=>v.length)]]));
  const cases=new Set(rows.flat().flatMap(r=>r.cases));
  for(const code of cases){
    const line=rows.map(v=>[...new Set(v.filter(n=>n.cases.includes(code)).map(n=>n.stage))].join(', ')||'기록 없음');
    panel.append(internal(code+' · '+line[1]+' → '+line[0],'us/compare?case='+code));
  }
  if(rows[1].length||items[1].length){
    const prior=fold('직전 주 공고와 결정 메모');
    for(const n of rows[1])prior.append(internal(n.day+' · '+ref.products[n.product]+' · '+n.stage,'us/'+n.code+'-'+n.product));
    for(const m of items[1])prior.append(docButton(m));
    panel.append(prior);
  }
  root.querySelector('.reporttop').after(panel);
}
