# Go-live steps

The app runs in test mode until step 3. Try everything in a Supabase **development** project first.

## 1. Supabase and Google sign-in
1. Create a Supabase project.
2. In Google Cloud, create an OAuth client (web). Use the redirect address shown in Supabase under Authentication > Providers > Google, then enter the client ID and secret there.
3. In Authentication > URL Configuration, add your site address and `https://YOUR-SITE/family_financial_record.html`.
4. Run `supabase_setup.sql` in the SQL editor.

### Free first year: code FREEONE
- Each user can apply it once. Premium lasts until 1 year after the day they registered, and the code is refused after that day.
- To stop the offer, set `v_free_code` to `''` in `redeem_access_code()` (SQL) and `free_code` to `''` in `database.js`, then change the pricing text in `index.html` and `languages.js`.

## 2. Payment (Razorpay): not used for now
Payment is switched off. Skip this section until you want to charge. Before switching it on, check `premium_quote()`: it charges Rs. 99 for a user's first payment, but the website now says Rs. 999 after the free year.

1. Create a Razorpay account. Use test keys first. Turn on automatic capture of payments.
2. Set the secrets and deploy both functions from this folder:
   ```
   supabase secrets set RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... RAZORPAY_WEBHOOK_SECRET=... SITE_ORIGIN=https://YOUR-SITE
   supabase functions deploy create-order
   supabase functions deploy razorpay-webhook --no-verify-jwt
   ```
3. In Razorpay, add a webhook to `https://YOUR-PROJECT.supabase.co/functions/v1/razorpay-webhook` with the same webhook secret and the event `payment.captured`.
4. Prices are set in `premium_quote()` (SQL, in paise). If you change them, also change `payment` in `database.js` and `database.supabase.js`, and the pricing text in `index.html` and `languages.js`.

Never put the Razorpay secret or the Supabase service key in any file of the website.

## 3. Switch the website to live
1. Keep a copy of `database.js` (the test version). Replace it with `database.supabase.js`, renamed to `database.js`.
2. Fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `app_url`.
3. Set `payment.enabled` to `true` only after a test payment has added Premium.
4. In `family_financial_record.html`, find `var CO=` and replace every `[ ... ]`: business name, email, place, court city and refund policy. Have the Privacy Policy and Terms checked before launch.

## 4. Upload
Serve over https: `index.html`, `family_financial_record.html`, `database.js`, `supabase.js`, `secure.js`, `i18n.js`, `languages.js`.

Do **not** upload `test_data.json`, `Task_List.xlsx`, `supabase_setup.sql`, `GO_LIVE.md`, `supabase/` or `_original_2026-12-27/`.

## 5. Check
Work through the "Test Cases" sheet in `Task_List.xlsx`, first in test mode and again on the live project.
