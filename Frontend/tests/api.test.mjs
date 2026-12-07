import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// Load the same browser module without requiring Next.js or React.
const source=await readFile(new URL('../lib/api.js',import.meta.url),'utf8');
const api=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const store=new Map();
globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
test('inclusive dates, money and query parameters',()=>{
  assert.equal(api.days('2026-12-01','2026-12-03'),3);
  assert.equal(api.decimal(api.cents('20.00')*30n*3n),'1800.00');
  assert.equal(api.money('1800.00'),'৳1,800.00');
  assert.equal(api.query('rentals/',{status:'ACTIVE',due_from:'2026-12-01',search:'',page:1}),'rentals/?status=ACTIVE&due_from=2026-12-01&page=1');
});
test('GET refreshes expired token and retries once',async()=>{
  api.saveTokens({access:'old',refresh:'refresh'}); const calls=[];
  globalThis.fetch=async(url,options)=>{calls.push([url,options]);if(url.includes('refresh'))return response({access:'new'});return options.headers.Authorization==='Bearer old'?response({detail:'expired'},401):response({count:1});};
  assert.deepEqual(await api.api('rentals/'),{count:1});assert.equal(calls.length,3);assert.equal(calls[2][1].headers.Authorization,'Bearer new');
});
test('payment POST is never replayed after token refresh',async()=>{
  api.saveTokens({access:'old',refresh:'refresh'});let payments=0;
  globalThis.fetch=async(url)=>{if(url.includes('refresh'))return response({access:'new'});payments++;return response({detail:'expired'},401);};
  await assert.rejects(api.api('rentals/1/payments/',{method:'POST',body:{amount:'100.00'}}),/not retried/);assert.equal(payments,1);
});
test('authentication response is redacted from activity log',async()=>{
  api.clearHistory();globalThis.fetch=async()=>response({access:'secret',refresh:'secret'});await api.raw('auth/login/',{method:'POST',auth:false,body:{email:'test@example.com',password:'secret'}});assert.equal(api.getHistory()[0].data,'Authentication payload hidden');
});
