'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const root=require('node:path').resolve(__dirname,'..');
const data=JSON.parse(fs.readFileSync(root+'/docs/remedies.json','utf8'));
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(root+'/docs/remedies.js','utf8'),ctx);
const call=(fn,...args)=>JSON.parse(JSON.stringify(ctx[fn](...args)));
test('verified direct CVD rows group only observed numeric rates, keep official total separate',()=>{
 const rows=call('cvdProgramRows',data);assert.equal(rows.length,17);
 const h=rows.find(x=>x.b==='4974166-02');assert.equal(h.code,'C-580-884');assert.equal(h.year,'2024');assert.equal(h.stage,'p');assert.equal(h.total,1.1);assert.equal(h.sum,1.13);assert.equal(h.unknown,5);assert.equal(h.groups.ltar,null);assert.equal(h.groups.mtar,0.49);assert.equal(h.gap,-0.03);
 const f=rows.find(x=>x.b==='4959022-02');assert.equal(f.sum,3.68);assert.equal(f.total,3.68);
});
test('same review stages, same POR pair, and same-year cross-product comparisons',()=>{
 const rows=call('cvdProgramRows',data);
 const choose=(code,mode,year,prior)=>call('cvdProgramSelection',rows,{code,mode,year,prior});
 const f=choose('C-580-884','f');assert.deepEqual(f.chart.map(x=>x.year),['2021','2022','2023']);assert.equal(f.target.year,'2023');assert.equal(f.baseline.year,'2022');
 const p=choose('C-580-884','p');assert.deepEqual(p.chart.map(x=>x.year),['2022','2023','2024']);assert.equal(p.target.total,1.1);
 const stage=choose('C-580-884','stage');assert.deepEqual(stage.chart.map(x=>[x.year,x.stage]),[['2023','p'],['2023','f']]);
 const cross=choose('C-580-884','cross');assert.equal(cross.chart.length,3);assert.ok(cross.chart.every(x=>x.year==='2023'&&x.stage==='f'));
 const crossp=choose('C-580-882','crossp');assert.equal(crossp.chart.length,3);assert.ok(crossp.chart.every(x=>x.year==='2024'&&x.stage==='p'));
 const plate=choose('C-580-888','f');assert.deepEqual(plate.chart.map(x=>x.year),['2022','2023']);assert.equal(plate.target.total,3.7);
 const invalid=choose('A-580-878','nonsense','1900');assert.equal(invalid.target.code,'C-580-884');assert.equal(invalid.target.year,'2023');
});
test('missing values and duplicate or non-original determinations are not invented or double counted',()=>{
 const d=structuredClone(data);d.rates.push({...d.rates[0]});
 const rows=call('cvdProgramRows',d);assert.equal(rows.find(x=>x.b==='4974166-02').sum,null);
 const bad=structuredClone(data);bad.records.find(r=>r.barcode==='4974166-02').k='결정 메모 (수정 최종)';assert.ok(!call('cvdProgramRows',bad).some(x=>x.b==='4974166-02'));
 const missing=structuredClone(data);delete missing.totals['4974166-02'];assert.equal(call('cvdProgramRows',missing).find(x=>x.b==='4974166-02').total,null);
});
test('peer program review includes all six CVD cases, no claimed complete totals',()=>{
 const rows=call('cvdPeerRows',data);assert.equal(new Set(rows.map(x=>x.code)).size,6);
 const core=rows.find(x=>x.b==='4933418-02'&&x.firm==='KG스틸');assert.equal(core.sum,0.54);assert.equal(core.items.length,4);assert.equal(core.total,null);
 assert.ok(rows.every(x=>x.items.every(y=>y.firm===x.firm)));
});
test('non-selected CORE rate does not disappear from case comparison',()=>{
 const rec=data.records.find(r=>r.id==='2026-20699');
 const rates=call('compareRatesForRecord',rec);assert.equal(rates.length,1);assert.equal(rates[0].r,'2.22');assert.match(rates[0].n,/비선정/);
 const old=data.records.find(r=>r.id==='2026-14026');assert.ok(call('compareRatesForRecord',old).every(x=>/비선정/.test(x.n)));
});
