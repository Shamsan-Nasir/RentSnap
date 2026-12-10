import test from 'node:test';
import assert from 'node:assert/strict';
import {actionsFor,assignmentPayload,warningLabel,statusLabel} from '../features/maintenance/workflow.mjs';

test('owner has allowed lifecycle transitions only',()=>{
 for(const [status,expected] of Object.entries({ASSIGNED:['start','return'],IN_PROGRESS:['finish','return'],FINISHED:['return'],RETURNED_TO_STOCK:[]}))assert.deepEqual(actionsFor(status,true).map(x=>x.key),expected);
});
test('staff can start and finish but cannot release stock',()=>{
 for(const [status,expected] of Object.entries({ASSIGNED:['start'],IN_PROGRESS:['finish'],FINISHED:[],RETURNED_TO_STOCK:[]}))assert.deepEqual(actionsFor(status,false).map(x=>x.key),expected);
});
test('create sends only backend accepted fields',()=>{
 assert.deepEqual(assignmentPayload('5','12','  Fix chairs  '),{product_id:5,quantity:12,reason:'Fix chairs'});
 for(const args of [[0,1,'a'],[1,0,'a'],[1,-1,'a'],[1,1.5,'a'],[1,2147483648,'a'],[1,1,'  ']])assert.throws(()=>assignmentPayload(...args));
});
test('warning and lifecycle labels preserve server semantics',()=>{
 assert.equal(warningLabel('NONE'),null);assert.match(warningLabel('SOFT'),/7 days/);assert.match(warningLabel('HARD'),/10\+ days/);assert.equal(statusLabel('FINISHED'),'Awaiting return');assert.equal(statusLabel('RETURNED_TO_STOCK'),'Returned');
});
