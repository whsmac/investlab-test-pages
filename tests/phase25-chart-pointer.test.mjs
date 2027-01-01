import test from 'node:test';
import assert from 'node:assert/strict';
import {chartPointer} from '../src/phase25/ui.mjs';

test('vertical pan, cancellation and a second finger leave the reading unchanged',()=>{
 const node={},readings=[];
 chartPointer(node,e=>readings.push(e.clientX));
 const touch=(x,y,id=1)=>({clientX:x,clientY:y,pointerType:'touch',pointerId:id,isPrimary:id===1});
 node.onpointerdown(touch(20,20));
 node.onpointermove(touch(23,42));
 node.onpointerup(touch(90,55));
 node.onpointerdown(touch(20,20));
 node.onpointercancel();
 node.onpointerup(touch(24,22));
 node.onpointerdown(touch(20,20));
 node.onpointerdown(touch(30,20,2));
 node.onpointerup(touch(20,20));
 assert.deepEqual(readings,[]);
 node.onpointerdown(touch(20,20));
 node.onpointerup(touch(21,20));
 node.onpointerdown(touch(20,20));
 node.onpointermove(touch(48,22));
 node.onpointerup(touch(60,22));
 node.onpointermove({pointerType:'mouse',clientX:80});
 assert.deepEqual(readings,[21,48,60,80]);
});
