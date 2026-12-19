# Nexify Tech Solutions — Customer Portal & Admin Dashboard

This update adds customer email/password and Google authentication, customer profiles, service requests, customer/admin messaging, admin user/order management, product publishing, and an optional SendGrid email notification function.

## 1. Firebase Authentication
1. Open Firebase Console → Authentication → Sign-in method.
2. Enable **Email/Password** and **Google**.
3. Add your deployed website hostname to Authentication → Settings → Authorized domains (for example, your `*.pages.dev` hostname if using Cloudflare Pages). Also ensure the `nexify-8bc28.firebaseapp.com` auth domain is present.
4. In Google Cloud Console, make sure the OAuth consent screen is configured and the Firebase-managed Google provider is enabled. For a testing-mode consent screen, add the Google accounts that will test sign-in.
4. Create the administrator account using `whb4912@gmail.com` and verify that email address. The admin dashboard requires that exact email and a verified email token.

## 2. Firestore
1. Open Firestore Database → Rules.
2. Replace the current rules with `firestore.rules` from this project and publish.
3. The website creates `userProfiles`, `serviceOrders`, `customerMessages`, and `mailQueue` documents. Products are stored in `products`.
4. Firestore may prompt you to create a composite index for customer order/message queries. Follow the Firebase Console link shown in the browser console.

## 3. Email replies (optional but required for actual inbox delivery)
Admin replies are always saved in the customer's website inbox. To also deliver them to the customer's email inbox, deploy the included Cloud Function with SendGrid:

1. Upgrade the Firebase project to the Blaze billing plan if Firebase requires it for Cloud Functions.
2. Create a SendGrid account and verify a sender identity for `whb4912@gmail.com` (or replace the sender in `functions/index.js` with your verified sender).
3. From the project directory, install Firebase CLI and sign in: `npm install -g firebase-tools` then `firebase login`.
4. Initialize/select the existing Firebase project `nexify-8bc28` and configure Functions.
5. In the `functions` directory run `npm install`.
6. From the project root set the secret: `firebase functions:secrets:set SENDGRID_API_KEY`.
7. Deploy: `firebase deploy --only functions`.

Without this optional function, replies remain visible in the customer portal, but email inbox delivery is not active. Never put the SendGrid API key in browser JavaScript.

## 4. Deploy the website
Upload the website files (`index.html`, `style.css`, `app.js`, `firebase.js`) to the existing Cloudflare Worker/static asset deployment. Keep the `functions` folder and `firestore.rules` for Firebase backend deployment; they are not browser assets.

## 5. Product management
Sign in to `#admin`. Add an app, website, or software project, include any available live/Play Store/App Store/GitHub links, optionally enter a price or price label, and choose whether to publish it. Products marked published appear in the public Products section.

## Security notes
- Firebase web config is public by design. Security comes from Authentication and Firestore Rules.
- Admin permissions are enforced by Firestore Rules using the verified `whb4912@gmail.com` account; hiding the admin UI is not the security boundary.
- The registered users view shows profiles created after this update. Firebase Authentication users created before this profile feature will appear after they sign in once, unless migrated separately.
- Admin dashboard queries are limited to the most recent 200 users/orders/messages per list.


## Administrator account

The single permitted administrator email in this build is `whb4912@gmail.com`.
The website does not contain or expose an administrator password. Create this account
in Firebase Authentication (Email/Password provider), set a strong unique password,
sign in once and verify the email address. Only this verified email is accepted by
the admin route and Firestore admin rules. Do not share the password or put it in source
code. If you change the admin email, update `ADMIN_EMAIL` in `app.js` and the matching
email check in `firestore.rules` together.

## Admin dashboard coverage

The dashboard supports viewing registered profile records, reviewing service orders,
changing order status, replying to customers, adding/editing/publishing/unpublishing/
deleting product listings, reviewing contact enquiries and career applications, and
emailing enquiry/career contacts using the visitor-provided email address. Static
company sections (hero, about, service descriptions, team and legal copy) remain
maintained in `index.html`/source code; they are not yet a no-code CMS.
