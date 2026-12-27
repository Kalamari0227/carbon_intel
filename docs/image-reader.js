'use strict';
// All images and decoded text stay in this disposable, same-origin worker.
importScripts('./tesseract-core-lstm.js');
const patterns={
  iaa:/산업가속화|산업촉진법|IAA|INDUSTRIALACCELERATORACT/,cbam:/CBAM|탄소국경/,
  goes:/방향성전기강판|적층강판코어|GOES/,quota:/할당관세|관세할당|철강.{0,16}(쿼터|TRQ|세이프가드)/,
  origin:/원산지.{0,12}철강|철강.{0,12}원산지/,steel:/철강.{0,15}수입(제한|규제|조치)/,remedy:/반덤핑|상계관세|반보조금/,
  alloy:/합금철/,ets:/배출권거래|EUETS|탄소배출권|무상할당/,circular:/순환경제법|CIRCULARECONOMYACT/,
  crma:/핵심원자재|핵심광물|CRMA/,russia:/러시아.{0,14}제재|대러제재/,gber:/GBER|국가보조금.{0,12}면제/,
  'india-fta':/인도.{0,15}(자유무역협정|FTA)/,plastic:/폐플라스틱/,'packaging-call':/일회용포장/,
  cars:/(자동차|승용차|완성차).{0,20}(배출|CO2)/,gpp:/공공조달/,ppwr:/포장재규정|포장폐기물|PPWR/,
  dpp:/디지털제품여권/,espr:/에코디자인|친환경설계규정|ESPR/,wind:/풍력.{0,14}(경매|단지|개발|타워|입찰)/,
  reporting:/공급망실사|지속가능성공시|CSDDD|CSRD/
};
async function asset(name){
  const res=await fetch('./'+name,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error();
  return new Uint8Array(await res.arrayBuffer());
}
async function recognize(files){
  if(!files.length||files.length>40)throw Error();
  const [binary,ko,en]=await Promise.all(['tesseract-core-lstm.wasm','kor.traineddata','eng.traineddata'].map(asset));
  const core=await TesseractCore({wasmBinary:binary,print(){},printErr(){},TesseractProgress(){}});
  core.FS.writeFile('/kor.traineddata',ko);core.FS.writeFile('/eng.traineddata',en);
  const api=new core.TessBaseAPI();
  if(api.Init(null,'kor+eng',1,null))throw Error();
  api.SetVariable('tessedit_pageseg_mode','6');api.SetVariable('user_defined_dpi','180');
  const seen=new Set(),topics={},issues=new Set();
  let weak=0;
  for(const [i,file] of files.entries()){
    const fingerprint=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())).join('-');
    if(seen.has(fingerprint))throw Error('duplicate');
    seen.add(fingerprint);
    const image=await createImageBitmap(file);
    if(image.width*image.height>20000000)throw Error('size');
    const scale=Math.min(2,1750/Math.max(image.width,image.height));
    const canvas=new OffscreenCanvas(Math.round(image.width*scale),Math.round(image.height*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();
    const png=await canvas.convertToBlob({type:'image/png'});
    core.FS.writeFile('/input',new Uint8Array(await png.arrayBuffer()));
    if(api.SetImageFile(1,0)||api.Recognize(null))throw Error();
    const text=api.GetUTF8Text().normalize('NFKC').toUpperCase().replace(/[\s\u200b]/g,'').replace(/[–—−]/g,'-');
    const match=text.slice(0,260).match(/(?:제|\()([0-9]{2}-[0-9]{2,3})호/);
    if(match)issues.add(match[1]);
    if(issues.size>1)throw Error('mixed');
    if(api.MeanTextConf()<50||text.length<12)weak++;
    else if(!/분야별의견수렴|무역구제조치동향|수입규제현황/.test(text)){
      for(const [k,re] of Object.entries(patterns))if(re.test(text))(topics[k]??=[]).push(i+1);
    }
    api.Clear();core.FS.unlink('/input');postMessage({progress:i+1});
  }
  api.End();
  postMessage({done:true,issue:[...issues][0]||'',weak,topics});
}
onmessage=({data})=>recognize(data).catch(e=>postMessage({error:['size','duplicate','mixed'].includes(e.message)?e.message:'read'}));
