import test from "node:test";
import assert from "node:assert/strict";
import {createFeed} from "./notifications.mjs";
import {pushControls} from "./push.mjs";

test("collapse concurrent reads, reuse cursor and stop after logout", async t => {
  const events = Array.from({length:20},(_,id)=>({id,title:"알림"}));
  let calls=0,bytes=0,received=0;
  const feed=createFeed({muted:()=>false,ingest:items=>{received+=items.length;}},async cursor=>{
    calls++;
    const page={events:cursor?events.slice(-1):events,cursor:"next"};
    bytes+=Buffer.byteLength(JSON.stringify(page));
    return page;
  });
  await Promise.all(Array.from({length:10},()=>feed.refresh()));
  await feed.refresh();
  assert.equal(calls,2);
  assert.equal(received,21);
  const baseline=11*Buffer.byteLength(JSON.stringify({events,cursor:"next"}));
  assert(bytes<baseline);
  t.diagnostic("Mock reads/bytes: 11/"+baseline+" -> "+calls+"/"+bytes);
  feed.stop();
  await feed.refresh();
  assert.equal(calls,2);
});

test("push setup, reuse, revoke and rollback without network", async ()=>{
  let current,created=0;
  const manager={
    getSubscription:async()=>current,
    subscribe:async()=>{
      created++;
      return current={endpoint:"mock",toJSON:()=>({endpoint:"mock"}),unsubscribe:async()=>{current=null;return true;}};
    }
  };
  const config={registration:{pushManager:manager},applicationServerKey:"mock",save:async()=>{},remove:async endpoint=>assert.equal(endpoint,"mock")};
  const flow=pushControls(config);
  await flow.enable();
  await flow.enable();
  assert.equal(created,1);
  await flow.disable();
  assert.equal(current,null);
  await assert.rejects(pushControls({...config,save:async()=>{throw Error("offline");}}).enable(),/offline/);
  assert.equal(current,null);
  await assert.rejects(pushControls({}).enable(),/설정/);
});
