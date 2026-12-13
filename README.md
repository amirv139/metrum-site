# Metrum landing page: setup

Files:
- `index.html` (the whole site)
- `assets/` (logo, favicon, and `vendor/` with the animation libraries GSAP and Lenis plus metrum-gear.js, the 3D gear, all stored locally so the site has no outside dependencies)

## 1. Connect the waitlist form (Formspree, free plan)
1. Sign up at https://formspree.io and click **New Form**. Name it "Metrum waitlist" and set the email where you want to receive signups.
2. Copy the form URL. It looks like `https://formspree.io/f/abcdwxyz`.
3. Open `index.html` and find this line near the bottom:
   `const FORM_ENDPOINT = "https://formspree.io/f/YOUR_FORM_ID";`
   Replace the URL with yours and save the file.
4. Every signup is emailed to you and saved in your Formspree dashboard, where you can export the answers as a CSV.

The free plan takes about 50 submissions a month, which is plenty for outreach.

## 2. Put it on metrum.ca (GitHub Pages)
1. Create a new GitHub repo, for example `metrum-site`, and upload `index.html` and the `assets` folder.
2. In the repo, go to **Settings → Pages**, choose **Deploy from a branch**, then select `main` and `/ (root)`.
3. Under **Custom domain**, enter `metrum.ca` and save.
4. In your domain's DNS settings, add:
   - Four **A** records for `@`: 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153
   - One **CNAME** record for `www` pointing to `YOURUSERNAME.github.io`
5. Once the DNS check passes, tick **Enforce HTTPS**.

## 3. Things to check before you go live
- The contact email `hello@metrum.ca` appears in the FAQ and footer. Set up that address, or change it.
- The FAQ promises to sign an NDA before a pilot. Keep that line only if you're OK with that.
