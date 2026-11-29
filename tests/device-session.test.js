import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeviceSession} from '../src/device-session.js';

test('inference is rejected until explicit device preparation succeeds', async () => {
  let initCalls=0;
  const model={initializeDeviceModel:async()=>{initCalls++;}};
  const session=createDeviceSession(()=>model);
  assert.equal(session.isReady(),false);
  assert.throws(()=>session.requireModel(),/Initialize button/);
  assert.equal(initCalls,0);
  await session.prepare();
  assert.equal(initCalls,1);
  assert.equal(session.requireModel(),model);
  await session.prepare();
  assert.equal(initCalls,1);
});

test('failed initialization leaves manual workflow able to retry without claiming readiness', async () => {
  let calls=0;
  const session=createDeviceSession(()=>({initializeDeviceModel:()=>{calls++; if(calls===1) throw new Error('unavailable'); return Promise.resolve();}}));
  await assert.rejects(session.prepare(),/unavailable/);
  assert.equal(session.isReady(),false);
  assert.throws(()=>session.requireModel(),/Prepare/);
  await session.prepare();
  assert.equal(session.isReady(),true);
});

test('overlapping prepare requests share one initialization and propagate failure', async () => {
  let calls=0, reject;
  const session=createDeviceSession(()=>({initializeDeviceModel:()=>{calls++;return new Promise((_,r)=>{reject=r;});}}));
  const first=session.prepare(), second=session.prepare();
  assert.equal(calls,1);
  reject(new Error('download failed'));
  const results=await Promise.allSettled([first,second]);
  assert.ok(results.every(r=>r.status==='rejected'));
  assert.equal(session.isReady(),false);
});
