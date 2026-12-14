import test from 'node:test';import assert from 'node:assert/strict';
import {editReportSelection} from '../src/analysis/shared-report-selection.mjs';
const allowed=new Set(['a','b','c']);
test('include, exclude and reinclude preserve explicit order and source map',()=>{
 const s=new Map([['a','support'],['b','counter']]);const c=editReportSelection(s,allowed,{type:'include',id:'c',stance:'uncertain'});assert.deepEqual([...c.keys()],['a','b','c']);assert.equal(s.size,2);
 const d=editReportSelection(c,allowed,{type:'exclude',id:'a'});assert.deepEqual([...editReportSelection(d,allowed,{type:'include',id:'a',stance:'support'}).keys()],['b','c','a']);
});
test('move both directions, keep classification, respect boundaries',()=>{
 const s=new Map([['a','support'],['b','counter'],['c','uncertain']]);const a=editReportSelection(s,allowed,{type:'up',id:'b'});assert.deepEqual([...a],[['b','counter'],['a','support'],['c','uncertain']]);assert.deepEqual([...editReportSelection(a,allowed,{type:'up',id:'b'})],[...a]);assert.deepEqual([...editReportSelection(a,allowed,{type:'down',id:'b'})],[...s]);
 const b=editReportSelection(a,allowed,{type:'stance',id:'a',stance:'uncertain'});assert.deepEqual([...b.keys()],['b','a','c']);assert.equal(b.get('a'),'uncertain');
});
test('invalid candidates, classification, actions and limit rejected',()=>{
 const s=new Map([['a','support']]);assert.throws(()=>editReportSelection(s,allowed,{type:'include',id:'x',stance:'support'}));assert.throws(()=>editReportSelection(s,allowed,{type:'stance',id:'b',stance:'counter'}));assert.throws(()=>editReportSelection(s,allowed,{type:'include',id:'b',stance:'approved'}));assert.throws(()=>editReportSelection(s,allowed,{type:'unknown',id:'a'}));
 const all=new Set(Array.from({length:51},(_,i)=>String(i)));const full=new Map([...all].slice(0,50).map(id=>[id,'uncertain']));assert.throws(()=>editReportSelection(full,all,{type:'include',id:'50',stance:'support'}));
});
