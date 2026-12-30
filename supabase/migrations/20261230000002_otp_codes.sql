-- =============================================================================
-- BPost - Nodemailer OTP Codes Table (server-only via service_role)
-- =============================================================================

create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  purpose text not null check (purpose in ('signup', 'login')),
  expires_at timestamptz not null,
  used_at timestamptz,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_otp_codes_email_purpose
  on public.otp_codes (email, purpose, created_at desc);

-- Enable RLS with NO public policies: only server-side service_role can read/write
alter table public.otp_codes enable row level security;
