// Shared by the static dashboard and the authenticated reader. Never use feed URLs.
(() => {
  'use strict';
  const node = (tag, text, cls) => {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (cls) item.className = cls;
    return item;
  };
  const time = value => value ? new Date(Date.parse(value) + 32400000).toISOString().slice(0,16).replace('T',' ')+' KST' : '기록 없음';
  const status = {ok:'정상 반영', filtered:'필터 제외', failed:'수집 실패', reauth:'재로그인 필요',
    restricted:'접근 제한', unreleased:'미공개 확인', outside_scope:'검색 범위 밖', unconfirmed:'미확인'};
  const type = {selection:'의무답변자 선정', questionnaire:'질의서', selection_comment:'선정 의견',
    deadline:'기한 변경·안내', deadline_request:'기한 변경 요청', cbp:'CBP 자료 공개', cbp_comment:'CBP 의견',
    response:'답변', brief:'의견서', remand:'환송'};
  function source(r) {
    const details = node('details');
    details.append(node('summary','근거 보기 · '+r.barcode+' · '+r.evidence_page.join('·')+'쪽'));
    const a = node('a','ACCESS 문서 검색 ↗');
    a.href='https://access.trade.gov/search';
    a.target='_blank';
    a.rel='noopener noreferrer';
    details.append(node('p',[r.document_title,r.document_type,r.filing_entity,r.security_classification].join(' · ')),
      node('p','작성 '+r.document_date+' · 접수 '+r.filed_date+' · 공개일 '+(r.released_at||'미확인')),
      node('p','최초 등록 '+time(r.first_seen_at)+' · 최종 대조 '+time(r.last_checked_at)),
      node('p','PDF SHA-256 · '+r.sha256),a,' 로그인 후 Barcode에 '+r.barcode+' 입력');
    if(r.supersedes) details.append(node('p','대체한 문서 · '+r.supersedes));
    return details;
  }
  function segment(rows,history) {
    const r=rows[0], box=node(history?'details':'article',null,'proc-group');
    const title=r.case_type+' · '+r.case_number+'　POR '+r.por_start+' – '+r.por_end;
    box.append(node(history?'summary':'h3',(history?'이전 재심 · ':'')+title));
    const pending=rows.filter(x=>x.verification_status==='candidate');
    for(const e of rows.filter(x=>x.verification_status==='verified')) {
      const item=node('div',null,'proc-event');
      item.append(node('small',e.filed_date+' 접수　'+type[e.event_type]+(e.event_type==='questionnaire'?' 발송 · 최초 기한':'')+(e.superseded?' · 대체됨':' · 원문 확인')));
      if(e.superseded) {item.append(source(e));box.append(item);continue;}
      if(e.event_type==='selection'){
        for(const name of e.selected_company)item.append(node('strong',name));
      } else if(e.event_type==='questionnaire'){
        item.append(node('strong',e.recipient));
        for(const d of e.deadlines||[])item.append(node('p',d.section+'　'+d.due_at.slice(0,16).replace('T',' ')+' ET → '+time(d.due_at)));
      }
      item.append(source(e));
      box.append(item);
    }
    if(pending.length){
      const queue=node('details',null,'proc-pending');
      queue.append(node('summary','원문 검토 대기 '+pending.length+'건 · 제목 기준'));
      for(const x of pending)queue.append(node('p',[x.filed_date,x.barcode,type[x.event_type]+' 후보',x.document_title,x.filing_entity,
        x.supersedes?'대체 여부 확인 '+x.supersedes:''].filter(Boolean).join(' · ')));
      box.append(queue);
    }
    return box;
  }
  window.showProcedures=(root,data)=>{
    const panel=node('section',null,'proc');
    root.append(panel);
    panel.append(node('h2','한국산 도금강판 CORE · 연례재심'));
    if(!Array.isArray(data?.events)){
      panel.append(node('p','절차 자료를 읽지 못했습니다. 다시 열어 주세요.'));
      return;
    }
    const run=data.run;
    const label=run?(status[run.status]+' · '+time(run.checked)+(run.total?' · 목록 '+run.total+'건 중 필터 제외 '+run.excluded+'건':'')):'';
    panel.append(node('p','ACCESS 수동 확인 · 마지막 반영 성공 '+time(data.last_success_at)+' · 관보 자동 갱신과 별도','proc-note'));
    if(label)panel.append(node('p',label,run.status==='ok'?'proc-note':'proc-warning'));
    const rows=data.events.filter(r=>r.segment_type==='REV' && ['Public Document','Public Version'].includes(r.security_classification)
      && (r.verification_status==='verified' || (run && r.verification_status==='candidate')));
    if(!rows.length){panel.append(node('p','표시할 절차 기록이 없습니다.'));return;}
    const newest=new Map();
    for(const r of rows)if(!newest.has(r.case_number)||r.por_end>newest.get(r.case_number))newest.set(r.case_number,r.por_end);
    const groups=new Map();
    for(const r of rows){
      if(!groups.has(r.segment_id))groups.set(r.segment_id,[]);
      groups.get(r.segment_id).push(r);
    }
    const tools=node('div',null,'proc-tools'),list=node('div',null,'proc-grid');
    const alert=node('div',null,'proc-alert');
    alert.setAttribute('aria-live','polite');
    const filter=node('select');
    filter.setAttribute('aria-label','재심 사건');
    filter.add(new Option('전체 사건',''));
    for(const code of newest.keys())filter.add(new Option(code,code));
    const count=node('small');
    tools.append(filter,count);
    panel.append(tools,alert,list);
    function draw(){
      list.replaceChildren();
      let total=0;
      alert.replaceChildren();
      const active=rows.filter(r=>(!filter.value||r.case_number===filter.value)&&!r.superseded&&newest.get(r.case_number)===r.por_end);
      const focus=active.filter(r=>r.verification_status==='candidate'&&(r.event_type==='selection'||r.supersedes));
      if(focus.length)alert.append(node('p','우선 검토 · 선정 또는 정정 후보 '+focus.map(r=>r.barcode).join(', ')));
      const due=active.flatMap(r=>(r.deadlines||[]).map(d=>({...d,code:r.case_number})))
        .filter(d=>Date.parse(d.due_at)>Date.now()).sort((a,b)=>Date.parse(a.due_at)-Date.parse(b.due_at))[0];
      if(due)alert.append(node('strong',due.code+' · 질의서 최초 기한 · '+due.section+'　'+time(due.due_at)),
        node('p','후속 연장·정정 여부는 ACCESS에서 확인하세요.'));
      alert.hidden=!alert.childNodes.length;
      for(const history of [false,true])for(const items of groups.values()){
        const first=items[0];
        if(filter.value && filter.value!==first.case_number)continue;
        if((newest.get(first.case_number)!==first.por_end)!==history)continue;
        if(!history)total+=items.filter(x=>x.verification_status==='verified'&&!x.superseded).length;
        list.append(segment(items,history));
      }
      count.textContent='사건별 최신 재심 · 원문 확인 '+total+'건';
    }
    filter.onchange=draw;
    draw();
    panel.append(node('p','선정 법인은 메모의 정식 명칭으로 표시합니다. 개시 명단과 당사자 의견은 선정 근거에서 제외합니다.','proc-note'));
  };
})();
