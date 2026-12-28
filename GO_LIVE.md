# Go-live steps

The site is hosted on GitHub Pages: **every push to `main` updates the live site** at https://nysautosystems.github.io/FamilyFinancialRecords/. The app uses the live Supabase login. The old test version is in Git history (commit `33c778e`).

## 1. Supabase and Google sign-in
1. Create a Supabase project.
2. In Google Cloud, create an OAuth client (web). Use the redirect address shown in Supabase under Authentication > Providers > Google, then enter the client ID and secret there.
3. In Authentication > URL Configuration, set the Site URL to `https://nysautosystems.github.io/FamilyFinancialRecords/family_financial_record.html`. Add the same address and `http://localhost:8080/family_financial_record.html` to the Redirect URLs.
4. Run `supabase_setup.sql` in the SQL editor.

### Free first year: code FREEONE
- Each user can apply it once. Premium lasts until 1 year after the day they registered, and the code is refused after that day.
- To stop the offer, set `v_free_code` to `''` in `redeem_access_code()` (SQL) and `free_code` to `''` in `database.js`, then change the pricing text in `index.html` and `languages.js`.

## 2. Payment (Razorpay): not used for now
Payment is switched off. Skip this section until you want to charge. Before switching it on, check `premium_quote()`: it charges Rs. 99 for a user's first payment, but the website now says Rs. 999 after the free year.

1. Create a Razorpay account. Use test keys first. Turn on automatic capture of payments.
2. Set the secrets and deploy both functions from this folder:
   ```
   supabase secrets set RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... RAZORPAY_WEBHOOK_SECRET=... SITE_ORIGIN=https://nysautosystems.github.io
   supabase functions deploy create-order
   supabase functions deploy razorpay-webhook --no-verify-jwt
   ```
3. In Razorpay, add a webhook to `https://wrqocosuhmepkokmgxew.supabase.co/functions/v1/razorpay-webhook` with the same webhook secret and the event `payment.captured`.
4. Prices are set in `premium_quote()` (SQL, in paise). If you change them, also change `payment` in `database.js`, and the pricing text in `index.html` and `languages.js`.

5. Set `payment.enabled` to `true` in `database.js` only after a test payment has added Premium.

Never put the Razorpay secret or a Supabase secret key (`sb_secret_...` or `service_role`) in any file: this repository is public.

## 3. Business details
In `family_financial_record.html`, find `var CO=` and replace every `[ ... ]`: business name, email, place, court city and refund policy. Have the Privacy Policy and Terms checked.

## 4. Release
1. Try the change on `http://localhost:8080` first.
2. Commit and push to `main`. GitHub Pages publishes it within a few minutes.

Every file in the repository is public. Keep `Task_List.xlsx`, real access codes and secret keys out of it.

## 5. Check
Work through the "Test Cases" sheet in `Task_List.xlsx`.
