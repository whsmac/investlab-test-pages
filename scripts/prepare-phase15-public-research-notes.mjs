// Prepare a preview file from already-performed independent research metadata.
// No provider requests, DB access, raw price duplication or ledger writes.
import {readFileSync} from 'node:fs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
try{
 const p=preparePublicResearchNotes(JSON.parse(readFileSync(0,'utf8')));
 if(Date.parse(p.completedAt)>Date.now())throw Error();
 console.log(JSON.stringify(p,null,2));
}catch{console.error('공개자료 점검 메모 입력 오류');process.exitCode=1;}
