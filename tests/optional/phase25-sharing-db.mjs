// Run with an isolated PGlite installation. No external database connection.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
const {PGlite}=createRequire(import.meta.url)('@electric-sql/pglite');
test('owner publishes selected item, only recipient reads, owner revokes',async t=>{
 const db=new PGlite();
 t.after(()=>db.close());
 const [a,b,c]=[1,2,3].map(i=>'10000000-0000-0000-0000-00000000000'+i);
 await db.exec(`create role anon; create role authenticated;
 create schema auth; create table auth.users(id uuid primary key);
 insert into auth.users values ('${a}'),('${b}'),('${c}');
 create function auth.uid() returns uuid language sql stable as
 $$ select current_setting('fixture.owner',true)::uuid $$;
 grant usage on schema auth to authenticated;`);
 await db.exec(readFileSync(new URL('../../sql/phase25-sharing-REVIEW-ONLY.sql',import.meta.url),'utf8'));
 const login=id=>db.exec(`reset role; set role authenticated; set fixture.owner='${id}'`);
 const table='public.investlab_phase25_shares';
 const count=async()=> (await db.query('select * from '+table)).rows.length;
 const payload=JSON.stringify({title:'selected',source:'test',date:'2026-01-01',kind:'study',body:'example'});
 const insert=recipient=>db.query('insert into '+table+'(recipient_id,payload) values ($1,$2)',[recipient,payload]);
 await db.exec('set role anon');
 await assert.rejects(count,/permission denied/);
 await login(a);
 assert.equal(await count(),0);
 await assert.rejects(insert(a),/check constraint/);
 await assert.rejects(db.query('insert into '+table+'(owner_id,recipient_id,payload) values ($1,$2,$3)',[c,b,payload]),/permission denied/);
 await insert(b);assert.equal(await count(),1);
 await login(b);assert.equal(await count(),1);
 await assert.rejects(db.query('update '+table+' set recipient_id=$1',[c]),/permission denied/);
 await db.exec('delete from '+table);assert.equal(await count(),1);
 await login(c);assert.equal(await count(),0);
 await login(a);await db.exec('delete from '+table);
 await login(b);assert.equal(await count(),0);
});
