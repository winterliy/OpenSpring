import assert from "node:assert/strict";
import { test } from "node:test";
import { orderResults, resolveTitles } from "./order.ts";
import { norm, titleMatch, titleIndex } from "./ranking.ts";
import { publicSearchJSON } from "./requests.ts";

test("title lookup respects collisions and rank order while explicit sort wins", () => {
  const rows = ["가 나", "가나", "나"].map((Title, i) => ({
    p: { Title, Date: String(i) },
    t: [norm(Title), "공통"],
    tier: [1, 2, 0][i],
    score: 500 * i,
    inbound: 100 * i,
  }));
  for (const docs of [rows, rows.toReversed()]) {
    const direct = resolveTitles(docs, norm);
    assert.equal(direct("가나"), rows[1]);
    assert.equal(direct("가  나"), undefined);
    assert.equal(direct("공통"), undefined);
    assert.equal(docs.toSorted(orderResults("score"))[0], rows[1]);
    for (const by of ["date", "links"])
      assert.equal(docs.toSorted(orderResults(by))[0], rows[2]);
  }
});
test("adjacent vowel mistakes only for short Korean titles", () => {
  const calendar = titleIndex("캘린더", []);
  for (const [word, score] of [
    ["캘린다", 60],
    ["캘린버", 0],
    ["캘린두", 0],
  ])
    assert.equal(titleMatch(calendar, word, [], "", true), score);
});
test("age and oversize prevent cache reuse", async () => {
  for (const headers of [
    { "Cache-Control": "max-age=10", Age: "10" },
    { "Content-Length": "2097152" },
  ]) {
    let calls = 0;
    const read = publicSearchJSON(async () =>
      Response.json(
        {
          n: ++calls,
          body: headers["Content-Length"] ? "a".repeat(1024 * 1024) : "",
        },
        { headers },
      ),
    );
    await read("fixture");
    await read("fixture");
    assert.equal(calls, 2);
  }
});
