import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
const source=readFileSync('answers.ts','utf8').replace(/^import .*$/gm,'').replaceAll('export function','function');
const context=vm.createContext({
 document:{createElement:()=>({setAttribute(){}})},
 cities:{제주:{}},
});
vm.runInContext(stripTypeScriptTypes(source),context);
for(const name of ['calculator','converter','clock','weather']){
 context[name]=(box,...args)=>box.card=[name,...args];
}
for(const [query,expected] of [
 ['12*7',['calculator','12*7']],['계산기',['calculator','']],
 ['3km m',['converter','3','km','m']],['단위변환',['converter','1','km','m']],
 ['뉴욕 시간',['clock','뉴욕']],['세계시계',['clock','서울']],
 ['제주 날씨',['weather','제주']],['날씨',['weather',undefined]],
 ['2027-01-02',null],['1km kg',null],['일반 문서',null],
]){
 const cards=[];
 context.answer({prepend:box=>cards.push(box.card)},query);
 assert.deepEqual(cards,expected?[expected]:[],query);
}
console.log('search card selection OK');
