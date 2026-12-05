# ProcPad

Personal productivity workspace for a commercial insurance e-doc processor:
reusable **template wordings** (with `{{placeholder}}` fill-ins and image
attachments), an **underwriter contact directory**, and **meeting/training
notes** — all behind a Firebase email/password login.

**Stack:** React 18 · Vite · TypeScript (strict) · Tailwind CSS v4 ·
Firebase (Auth + Firestore) · React Router

> Note: images are stored *inside Firestore* as compressed data, not in
> Firebase Storage — Storage requires the paid Blaze plan on new projects,
> while everything this app uses stays on the free Spark plan.

## One-time Firebase setup (all free)

You need a Firebase project. In the [Firebase Console](https://console.firebase.google.com):

1. **Create the project** — "Add project", name it (e.g. `procpad`).
   Google Analytics can be disabled.
2. **Register a web app** — Project Overview → the `</>` (Web) icon →
   nickname `procpad-web` → Register. You'll be shown a `firebaseConfig`
   object — keep this tab open, you'll copy its values into `.env` below.
3. **Enable Auth** — Build → Authentication → Get started →
   Sign-in method → **Email/Password** → Enable → Save.
   Then under the **Users** tab, click **Add user** and create your own
   login (email + password). There is no self-signup in the app by design.
4. **Enable Firestore** — Build → Firestore Database → Create database →
   choose a region close to you → start in **production mode**.
   Then open the **Rules** tab and replace the contents with
   [`firestore.rules`](firestore.rules) from this repo → Publish.
   These rules make all content **publicly readable** (the app has a
   view-only mode without login). Any signed-in user can create items, but
   only an item's creator can edit or delete it.
4b. **Make yourself admin** — copy your user's **User UID** from
   Authentication → Users. In Firestore → Data, create collection `config`
   with document ID `admins` and an **array** field `uids` holding that UID.
   Admins manage categories, task stages and note types, and own any items
   created before ownership tracking existed.
5. **Configure the app** — copy `.env.example` to `.env` and fill in the
   values from the `firebaseConfig` of step 2 (`apiKey` →
   `VITE_FIREBASE_API_KEY`, etc.). `.env` is gitignored.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build in dist/
```

## Project layout

```
src/
  lib/          Firebase init + typed Firestore functions per collection
  hooks/        useCopyToClipboard
  context/      AuthContext (Firebase auth state)
  components/   Layout, Toast, Modal, form modals, shared UI
  pages/        Login, Templates, Contacts, Notes
```

## Deployment

This is a single-page app: every URL (e.g. `/templates`) must be rewritten to
`index.html` on the server, or refreshing a page will 404. Configs for the
common hosts are included and picked up automatically on deploy:

- **Vercel** — [`vercel.json`](vercel.json)
- **Netlify** — [`public/_redirects`](public/_redirects) (copied into `dist/`)
- **Firebase Hosting** — [`firebase.json`](firebase.json)

GitHub Pages has no rewrite support; prefer one of the hosts above.

## Notes

- Template bodies support `{{placeholder}}` tokens — Copy prompts for each
  value, previews the result, then copies the final text.
- Firestore queries order by `updatedAt` / `name` / `date` (single-field
  indexes only, so no composite indexes need to be created).
- Images are resized to ≤1400px, JPEG-compressed in the browser, and saved
  one-per-document in the `images` collection (each stays well under
  Firestore's 1 MiB document limit). They're deleted best-effort when
  removed from a template or when the template is deleted.
- Firestore's free tier (1 GiB stored, 50k reads / 20k writes per day) is
  far more than this app will use.
