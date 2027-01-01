import {readFileSync,writeFileSync} from 'node:fs'
import MiniSearch from 'minisearch'
const index=new MiniSearch({fields:['title','body'],idField:'title'})
index.addAll(JSON.parse(readFileSync('public/posts.json','utf8')).map(p=>({title:p.Title,body:p.Source})))
writeFileSync('public/search-index.json', JSON.stringify(index))
