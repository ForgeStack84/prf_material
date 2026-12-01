import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

test('tracker removal deletes test data without touching original inventory records',async t=>{
  const db=new PGlite();t.after(()=>db.close());
  const migrations=new URL('../db/migrations/',import.meta.url);
  for(const f of fs.readdirSync(migrations).filter(f=>f.endsWith('.sql')&&!f.startsWith('060_')).sort())
    await db.exec(fs.readFileSync(new URL(f,migrations),'utf8'));
  await db.exec(`
    insert into jobs(id,job_number) values(901,'REMOVE'),(902,'OTHER');
    insert into material_items(id,job_id,item_code,description,material_type,uom) values(901,901,'PIPE','Pipe','pipe','EA');
    insert into vendors(id,name) values(901,'Supplier');
    insert into purchase_orders(id,job_id,po_no,vendor_id) values(901,901,'ORIGINAL-PO',901);
    insert into po_lines(id,job_id,po_id,material_item_id,qty_ordered) values(901,901,901,901,20);
    insert into receipts(job_id,po_line_id,qty_received,warehouse,location,osd_status) values(901,901,20,'Yard','A','OK');
    insert into inventory_adjustment_lines(job_id,item_code,warehouse,location,qty_adjustment) values(902,'OTHER','Yard','B',8);
    insert into tracker_documents(id,job_id,kind,number) values(1,901,'receiving','GRR-TEST'),(2,901,'issuing','GRPT-TEST');
    insert into tracker_rows(id,job_id,document_id,material_item_id,item_code,quantity,posted_quantity,reserved_quantity) values
      (1,901,1,901,'PIPE',20,20,0),(2,901,2,901,'PIPE',10,0,4);
    insert into tracker_postings(id,job_id,document_id,request_key,issued_date) values(1,901,2,'test','2026-11-17');
    insert into tracker_allocations(job_id,posting_id,row_id,receipt_row_id,warehouse,location,quantity) values(901,1,2,1,'Yard','A',6);
    insert into tracker_contacts(job_id,day_contact) values(901,'Test Contact');
    insert into tracker_counters(job_id,kind,last_number) values(901,'issuing',100);
    insert into tracker_setup(job_id,source) values(901,'Test');
  `);
  const originals=['jobs','vendors','material_items','purchase_orders','po_lines','receipts','inventory_adjustment_lines','material_issue_transactions','material_requisitions'];
  const snapshot=async()=>Promise.all(originals.map(async table=>(await db.query('select * from '+table+' order by id')).rows));
  const before=await snapshot();
  const migration=fs.readFileSync(new URL('060_remove_job_material_tracker.sql',migrations),'utf8');
  await db.exec(migration);
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual((await db.query("select tablename from pg_tables where schemaname='public' and tablename like 'tracker_%'")).rows,[]);
  await db.exec(migration);
  assert.deepEqual(await snapshot(),before);
  // Item Master no longer has a tracker foreign key preventing normal deletion.
  assert.equal((await db.query("select count(*)::int as n from pg_constraint where confrelid='material_items'::regclass and conrelid::regclass::text like 'tracker_%'")).rows[0].n,0);
});
