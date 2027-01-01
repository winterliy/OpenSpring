import assert from "node:assert/strict";
import { test } from "node:test";
import { discover } from "./discovery.ts";

test("image search requests only metadata and shares simultaneous requests", async t => {
  const request = t.mock.method(globalThis, "fetch", async (target, options) => {
    const endpoint = new URL(target);
    assert.equal(endpoint.hostname, "commons.wikimedia.org");
    assert.equal(endpoint.searchParams.get("srnamespace"), "6");
    assert.equal(endpoint.searchParams.get("srsearch"), "봄 & 꽃 filetype:bitmap");
    assert.equal(endpoint.searchParams.get("sroffset"), "10");
    assert.equal(endpoint.searchParams.get("srprop"), "");
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    return Response.json({
      query: { search: [
        { ns: 6, title: "File:봄_꽃.jpg" },
        { ns: 6, title: "File:봄 꽃.jpg".normalize("NFD") },
        { ns: 0, title: "잘못된 영역" },
        null,
      ] },
      continue: { sroffset: 20 },
    });
  });
  const results = await Promise.all([discover("image", "봄 & 꽃", 2), discover("image", " 봄 & 꽃 ", 2)]);
  assert.equal(request.mock.callCount(), 1);
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[0], {
    items: [{ title: "File:봄 꽃.jpg", url: "https://commons.wikimedia.org/wiki/" + encodeURIComponent("File:봄_꽃.jpg") }],
    more: true,
  });
});

test("news retries failed and malformed responses and handles the last page", async t => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async target => {
    const endpoint = new URL(target);
    assert.equal(endpoint.hostname, "ko.wikinews.org");
    assert.equal(endpoint.searchParams.get("sroffset"), "0");
    if (++calls === 1) return new Response("", {status:429});
    if (calls === 2) return Response.json({error:{code:"badrequest"}});
    return Response.json({query:{search:[{ns:0,title:"A#B"}]}});
  });
  const run = () => discover("news", "봄", 1);
  await assert.rejects(run(), /429/);
  await assert.rejects(run(), /Invalid/);
  assert.deepEqual(await run(), {
    items:[{title:"A#B",url:"https://ko.wikinews.org/wiki/A%23B"}], more:false,
  });
});

test("contact data and invalid offsets stay local", async t => {
  const request = t.mock.method(globalThis, "fetch", () => { throw Error(); });
  for (const term of ["", "https://example.invalid", "a@example.invalid", "010 0000 0000"])
    await assert.rejects(discover("news", term, 1));
  await assert.rejects(discover("image", "봄", 0), RangeError);
  assert.equal(request.mock.callCount(), 0);
});
