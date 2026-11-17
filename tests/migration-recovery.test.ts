import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

it('repairs the actual hosted empty saved-record migration without rewriting its history', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth;grant usage on schema auth to anon,authenticated,service_role;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;$$;
      create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;
      grant usage on schema storage to anon,authenticated;grant select on storage.objects to anon,authenticated;`);
    for (const file of readdirSync('supabase/migrations').sort()) {
      // This version exists in hosted history with an empty statements array.
      if (file === '20261117091659_saved_pets_and_application_drafts.sql') continue;
      await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
    }
    const { rows } = await db.query<{
      saved: string;
      drafts: string;
      rpc: string;
    }>(`select to_regclass('public.saved_pets')::text as saved,
      to_regclass('public.application_drafts')::text as drafts,to_regprocedure('public.save_application_draft(uuid,jsonb)')::text as rpc`);
    expect(rows[0].saved).toBe('saved_pets');
    expect(rows[0].drafts).toBe('application_drafts');
    expect(rows[0].rpc).toBeTruthy();
    // A second run must leave the installed schema intact.
    await db.exec(
      readFileSync('supabase/migrations/20261117095641_repair_saved_adoption_records.sql', 'utf8'),
    );
  } finally {
    await db.close();
  }
}, 30000);
