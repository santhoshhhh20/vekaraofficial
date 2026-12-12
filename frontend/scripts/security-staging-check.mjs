import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { Client } = require('../test-results/security-tools/node_modules/pg');
const values = Object.fromEntries([...fs.readFileSync('.env.local','utf8').matchAll(/^([A-Z][A-Z0-9_]+)=(.*)$/gm)].map(m=>[m[1],m[2].trim().replace(/^['"]|['"]$/g,'')]));
const ref='kyrkyhrawqhrxkfzsnae';
if(values.SUPABASE_URL!==`https://${ref}.supabase.co`) throw new Error('Staging target mismatch');
const url=new URL(values.DIRECT_URL || values.DATABASE_URL);
if(!`${url.hostname} ${url.username}`.includes(ref))throw new Error('Database target is not confirmed staging');
url.search=''; // Do not let URL parameters downgrade certificate verification.
const client=new Client({connectionString:url.toString(),ssl:{rejectUnauthorized:true},connectionTimeoutMillis:10000,query_timeout:15000});
try {
 await client.connect();
 await client.query('BEGIN READ ONLY');
 await client.query("SET LOCAL statement_timeout = '10s'");
 const queries={
 tables:"select n.nspname as schema,c.relname as name,c.relrowsecurity as rls from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and c.relkind in ('r','p') order by 1,2",
 views:"select schemaname,viewname from pg_catalog.pg_views where schemaname='public'",
 functions:"select n.nspname as schema,p.proname as name,pg_catalog.pg_get_function_identity_arguments(p.oid) as args,p.prosecdef as security_definer,p.proconfig as config,has_function_privilege('anon',p.oid,'execute') as anon_execute,has_function_privilege('authenticated',p.oid,'execute') as customer_execute from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') order by 1,2",
 policies:"select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_catalog.pg_policies where schemaname in ('public','storage') order by 1,2,3",
 grants:"select grantee,table_schema,table_name,privilege_type from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') order by 1,3,4",
 columns:"select grantee,table_name,column_name,privilege_type from information_schema.column_privileges where table_schema='public' and table_name='profiles' and grantee='authenticated' order by 2,3,4",
 buckets:"select id,public,file_size_limit,allowed_mime_types from storage.buckets order by id",
 publications:"select pubname,schemaname,tablename from pg_catalog.pg_publication_tables order by 1,2,3",
 extensions:"select extname from pg_catalog.pg_extension order by extname",
 migrations:"select version from supabase_migrations.schema_migrations order by version"
 };
 const result={checked_at:new Date().toISOString(),target:'owner-confirmed staging',read_only:true};
 for(const [name,sql]of Object.entries(queries))result[name]=(await client.query(sql)).rows;
 if(result.extensions.some(e=>e.extname==='pg_cron'))result.jobs=(await client.query('select jobname,schedule,active from cron.job')).rows;
 await client.query('ROLLBACK');
 fs.writeFileSync('../docs/security/staging-catalog.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify({tables:result.tables.length,rls_missing:result.tables.filter(t=>!t.rls).map(t=>`${t.schema}.${t.name}`),functions:result.functions.length,buckets:result.buckets.length}));
}catch(e){console.error(`Staging read-only check failed (${e.code || e.name}); connection details suppressed.`);process.exitCode=1;}
finally{await client.end();}
