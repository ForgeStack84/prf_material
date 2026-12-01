-- The tracker contained testing data only. Remove its isolated tables in dependency
-- order; existing receiving, requisition, issue and inventory records are untouched.
drop table if exists tracker_legacy_allocations;
drop table if exists tracker_allocations;
drop table if exists tracker_postings;
drop table if exists tracker_rows;
drop table if exists tracker_documents;
drop table if exists tracker_contacts;
drop table if exists tracker_counters;
drop table if exists tracker_setup;
