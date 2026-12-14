import test from 'node:test';
import assert from 'node:assert/strict';
import {forward} from '../lib/backend-proxy.mjs';

const response=(data,status=200)=>Response.json(data,{status});
const request=(route,method,body)=>new Request(`http://localhost:3000/api/backend/${route}`,{method,headers:{Authorization:'Bearer test-access'},...(body===undefined?{}:{body:JSON.stringify(body),'headers':{Authorization:'Bearer test-access','Content-Type':'application/json'}})});
const send=(route,method='GET',body)=>forward(request(route,method,body),{params:Promise.resolve({path:route.split('?')[0].split('/')})});

const endpoints=[
 ['GET','health'],['POST','auth/register'],['POST','auth/login'],['POST','auth/refresh'],['GET','auth/me'],
 ['POST','shops'],['GET','shops/me'],['GET','shops/staff'],['POST','shops/staff'],
 ['GET','products'],['POST','products'],['GET','products/1'],['PATCH','products/1'],['PATCH','products/1/status'],
 ['GET','customers'],['POST','customers'],['GET','customers/1'],['PATCH','customers/1'],
 ['GET','rentals'],['POST','rentals'],['GET','rentals/availability'],['GET','rentals/1'],
 ...['dispatch','return','payments','cancel','complete'].map(a=>['POST',`rentals/1/${a}`]),
 ['GET','dashboard'],['GET','maintenance'],['POST','maintenance'],['GET','maintenance/1'],
 ...['start','finish','return'].map(a=>['POST',`maintenance/1/${a}`]),
];

test('all 34 method/route combinations forward to the Django API',async()=>{
  const actual=[];
  globalThis.fetch=async (url,options)=>{actual.push([options.method,new URL(url).pathname]);return response({ok:true});};
  for(const [method,route] of endpoints){const res=await send(route,method);assert.equal(res.status,200,`${method} ${route}`);}
  assert.deepEqual(actual,endpoints.map(([m,r])=>[m,`/api/${r}/`]));
});
test('maintenance filters and JWT are forwarded unchanged',async()=>{
 globalThis.fetch=async(url,options)=>{const target=new URL(url);assert.equal(target.pathname,'/api/maintenance/');assert.equal(target.searchParams.get('status'),'IN_PROGRESS');assert.equal(target.searchParams.get('product'),'3');assert.equal(target.searchParams.get('ordering'),'assigned_at');assert.equal(options.headers.Authorization,'Bearer test-access');return response({count:1,results:[{id:1}]});};
 const res=await send('maintenance?status=IN_PROGRESS&product=3&ordering=assigned_at');assert.equal(res.status,200);assert.equal((await res.json()).count,1);
});
test('assignment and lifecycle preserve payloads, status and API errors',async()=>{
 const calls=[];globalThis.fetch=async(url,options)=>{calls.push([new URL(url).pathname,options.body]);return calls.length===1?response({id:9,status:'ASSIGNED'},201):response({detail:'Only assigned maintenance can be started.'},400);};
 const payload={product_id:3,quantity:5,reason:'Repair'};const res=await send('maintenance','POST',payload);assert.equal(res.status,201);assert.equal((await res.json()).id,9);
 const invalid=await send('maintenance/9/start','POST');assert.equal(invalid.status,400);assert.equal((await invalid.json()).detail,'Only assigned maintenance can be started.');
 assert.deepEqual(calls,[['/api/maintenance/',JSON.stringify(payload)],['/api/maintenance/9/start/','']]);
});
test('unknown and disallowed operations never reach Django',async()=>{
 globalThis.fetch=async()=>{throw Error('should not fetch');};
 for(const [method,route] of [['DELETE','maintenance/1'],['PATCH','maintenance/1'],['GET','maintenance/1/start'],['GET','admin'],['POST','maintenance/1/unknown']])assert.equal((await send(route,method)).status,404);
});
test('backend errors remain actionable and redirects are not followed',async()=>{
 globalThis.fetch=async()=>new Response('',{status:301,headers:{Location:'http://example.test'}});
 assert.equal((await send('maintenance')).status,502);
 globalThis.fetch=async()=>new Response('<html>Error</html>',{status:500,headers:{'Content-Type':'text/html'}});
 assert.equal((await send('maintenance')).status,500);
 globalThis.fetch=async()=>{throw Error('network');};
 assert.equal((await send('maintenance')).status,502);
});

test('HTTPS proxy header is deployment-controlled, never copied from a request', async () => {
 const previous=process.env.DJANGO_PROXY_HTTPS;
 try {
  delete process.env.DJANGO_PROXY_HTTPS;
  const req=new Request('http://localhost:3000/api/backend/health',{headers:{'X-Forwarded-Proto':'https'}});
  globalThis.fetch=async(url,options)=>{
   assert.equal(options.headers['X-Forwarded-Proto'],undefined);
   return response({ok:true});
  };
  assert.equal((await forward(req,{params:Promise.resolve({path:['health']})})).status,200);
  process.env.DJANGO_PROXY_HTTPS='true';
  globalThis.fetch=async(url,options)=>{
   assert.equal(options.headers['X-Forwarded-Proto'],'https');
   return response({ok:true});
  };
  assert.equal((await send('health')).status,200);
 } finally {
  if(previous===undefined) delete process.env.DJANGO_PROXY_HTTPS;
  else process.env.DJANGO_PROXY_HTTPS=previous;
 }
});
