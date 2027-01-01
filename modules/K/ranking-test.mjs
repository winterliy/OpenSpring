import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
// Exercise the migration's SELECT with a fixed epoch (seconds). No Supabase access.
const sql=readFileSync("supabase/migrations/20270101132020_topics_and_notebooks.sql","utf8")
 .split("create function public.hot_topics()")[1].split("$$")[1]
 .replace("now()-interval '1 hour'","6400")
 .replace("wiki_private.topic_hits","hits").replace("public.wiki_current","wiki");
const db=new DatabaseSync(":memory:");
db.exec("create table hits(actor text,topic text,seen integer); create table wiki(title text); insert into wiki values ('문법');");
const query=db.prepare(sql);
const add=db.prepare("insert into hits values(?,?,?)");
for(const user of ["a","a","b"])add.run(user,"문법",9000);
for(const user of ["a","b","c"])add.run(user,"비공개",9000);
assert.equal(query.all().length,0);
add.run("c","문법",6400);
assert.equal(query.all().length,0);
add.run("c","문법",6401);
assert.deepEqual(query.all().map(x=>x.topic),["문법"]);
db.exec("delete from hits where actor='b'");
assert.equal(query.all().length,0);
db.close();
console.log("public titles, distinct actors, one-hour boundary and withdrawal OK");
