# Administrator access

The administrator page checks the signed-in user's ID against `public.admin_users`. A user cannot grant themselves access from their profile or from a browser request.

For a new Supabase project, run the [installation SQL](quiet_refuges_supabase.sql) once in the SQL Editor. Deploy `functions/admin-api/index.ts` as the `admin-api` Edge Function with JWT verification enabled. Supabase provides the function with its project URL, anonymous key and service role key. Keep the service role key in the function environment.

After the user's account exists and its email is confirmed, grant administrator access to that exact email in the SQL Editor:

```sql
insert into public.admin_users (user_id)
select id
from auth.users
where lower(email) = lower('ADMIN_EMAIL_HERE')
  and email_confirmed_at is not null
on conflict (user_id) do nothing;
```

Check that exactly one row was added before closing the SQL Editor. To remove the role, delete that user's `user_id` from `public.admin_users`. Changes take effect on the next sign-in or role check.

The browser never receives the service role key. The Edge Function verifies the session and role with `es_administrador()` before reading user accounts or changing application records.
