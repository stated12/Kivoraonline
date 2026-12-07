# Kivora Travel setup (do in this order)
1. Supabase: create a NEW project (not the Kivora one). SQL Editor: run supabase/01 ... 08 in order, one file at a time. Each says "Success". Authentication -> URL Configuration: Site URL https://kivorahq.online, add https://kivorahq.online/auth/callback to Redirect URLs. Authentication -> MFA: make sure TOTP is enabled.
2. Copy from Project Settings -> API: URL, anon key, service_role key.
3. GitHub: new repo. Upload this zip, the "Unpack project zip" action runs and puts the files in the repo.
4. Vercel: import that repo as a NEW project. Add env vars from .env.example. Set CRON_SECRET to a long random string (Vercel sends it to the cron route). Add domain kivorahq.online.
5. Owner admin: register at /register with OWNER_EMAIL, open the verification email, sign in. You become super admin once (only while no super admin exists). Then /account/security to set up the authenticator app. Admin pages stay locked until that is done.
6. Razorpay: add webhook https://kivorahq.online/api/razorpay/webhook with events payment.captured, order.paid, refund.processed; paste its secret into RAZORPAY_WEBHOOK_SECRET. Use test keys first and do a test booking.
7. Admin -> Commission: confirm 6% and Pro prices. Admin -> Providers: follow the guide per provider; add partner links as affiliate programmes approve you.
8. Invite 20-30 local hosts to /partner. Approve them in Admin -> Suppliers, then their properties.
Never share a password in chat. If one was shared, change it.
