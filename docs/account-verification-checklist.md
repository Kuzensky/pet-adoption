# Account verification and security checks

These checks need your own inbox, your Google login, or an Auth setting change, so they are not run automatically. Use the dedicated test simulator (**PawLink Journey Verification**) and its packager on port 8082, never your everyday simulator. Live Auth settings (checked): guest, email and Google sign-in are enabled; email confirmation is required.

## 1. Enable leaked password protection

In Supabase Dashboard, open **Authentication → Security and Protection** and
enable **Leaked password protection**. This rejects passwords found in Have I
Been Pwned during signup and password changes. It is a hosted Auth setting, so
it cannot be enabled by an app migration. The feature is available on Pro plans
and above. Confirm it is on before release; use a disposable test account for
any rejection check, never a real user's password.

## 2. Allow the test simulator's return link (once, in Supabase)

Expo Go returns to `exp://…`, not `pawlink://`. Without this exact entry, links in emails and the Google login cannot come back to the app (typing the emailed code still works).

Supabase dashboard → Authentication → URL Configuration → Redirect URLs → **Add** exactly:

```
exp://127.0.0.1:8082/--/auth/callback
```

Use this exact address, not a wildcard. Remove it when testing ends; installed builds use `pawlink://auth/callback`, which is already allowed.

## 3. Email signup and verification on a guest

1. On the test simulator: Profile → Save my account → enter an email address you own → Verify email.
2. Enter the code from that email in the app (or open the link once step 2 is done).
3. Set a password when asked.
4. Expect: the profile no longer says Guest, and My Journey still shows the same records. In Supabase the same user ID now has `is_anonymous = false` and an email identity.

## 4. Google linking on a guest

1. Start a fresh guest on the test simulator (Welcome → Continue as guest → finish onboarding).
2. Profile → Save my account → Link Google to this guest profile → Continue → sign in with your Google account and consent.
3. Expect: the same user ID gains a Google identity; records stay. If the Google login already belongs to another PawLink account, the app keeps the guest and explains.

## 5. Merge into an existing Google-only account

1. You need a PawLink account created with Google only (step 4 creates one).
2. Start another fresh guest, create one record (save a pet or message a shelter).
3. Profile → Save my account → Already have an account? Combine my records → **Sign in with Google to review** → sign in with that Google account.
4. Review the summary, then Confirm and combine my records.
5. Expect: the app switches to the Google account only after the server confirms; the guest's saved pet or conversation appears there; the guest is marked merged. Cancelling the Google sheet (verified) keeps the guest signed in.

## 6. Second staff account for the invitation round trip

After step 3 or 4 gives you a permanent test account: as a shelter administrator, Workspace → People & access → Create invitation; on the test account, Settings → Join a shelter team → enter the code. Expect the workspace to open for that shelter only.

Afterwards, remove test accounts you created only by their exact user IDs.
