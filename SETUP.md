# Setup guide: DevFest Madurai Speaker Kit

No coding needed. All three services below are free.

| What | Service | Cost |
|---|---|---|
| Website (speaker pages and dashboard) | **GitHub Pages**, already live | Free |
| Feedback, ratings and video storage | **Supabase** | Free plan (500 MB database, 1 GB files) |
| *(Optional)* a nicer web address | **Vercel** | Free |

---

## Part 1: Create the backend on Supabase (about 10 minutes, one time only)

1. Go to **https://supabase.com**, click **Start your project**, and sign in with your **GitHub** account.
2. Click **New project**.
   - **Name:** `devfest-speakers`
   - **Database password:** click *Generate a password* and save it somewhere.
   - **Region:** **Mumbai (ap-south-1)**, which is closest to Madurai.
   - Click **Create new project**, then wait about 2 minutes.
3. In the left menu, open **SQL Editor** and click **+ New query**.
4. Open the file [`backend/supabase.sql`](backend/supabase.sql) and copy everything in it.
   - Find the line marked `<<< CHANGE ME` and replace `devfest-admin-2026` with your own admin passcode.
   - Paste it into the SQL Editor and click **Run**. You should see "Success. No rows returned."
5. In the left menu, open **Project Settings → API** (or **API Keys**) and copy two values:
   - **Project URL**, which looks like `https://abcdxyz.supabase.co`
   - **anon / publishable key**, a long text starting with `eyJ…` or `sb_publishable_…`

   ⚠️ Never share the **service_role / secret** key.
6. Send those two values to Claude, or paste them into `config.js`:
   ```js
   SUPABASE_URL: "https://abcdxyz.supabase.co",
   SUPABASE_ANON_KEY: "eyJ...",
   ```

That's all. Feedback, ratings and videos now save to Supabase, and the dashboard reads them.

> ℹ️ On the free plan, Supabase **pauses a project after 7 days with no visitors**. Your data is kept. To wake it up, open supabase.com and click **Restore project**.

## Part 2: Send links to speakers
1. Open **https://celsiar.github.io/devfest-speakers/#/admin** and enter your passcode.
2. Next to each speaker, click **💬 Message** to copy a ready-made thank-you message with their link, or click **WhatsApp**.

## Part 3 (optional): A nicer address with Vercel
1. Go to **https://vercel.com** and sign in with **GitHub**.
2. Click **Add New → Project**, find **devfest-speakers** and click **Import**, then **Deploy**. You don't need to change any settings.
3. You'll get an address like `devfest-speakers.vercel.app`. Every change pushed to GitHub updates it automatically.
4. To use your own domain, for example `speakers.devfest.hoston.app`, go to **Settings → Domains** in Vercel, add the domain, and copy the one DNS record Vercel shows into your domain's DNS settings.

## Where to see data
- **Dashboard:** `…/#/admin` shows everything, including a **CSV** export button.
- **Supabase:** **Table Editor → feedback** shows the raw rows, and **Storage → videos** holds the testimonial videos.
