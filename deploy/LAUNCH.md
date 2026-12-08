# Launching Postloom

Postloom is this fork of Postiz, rebranded at image build time (`branding/apply.mjs`, run by
`Dockerfile.postloom`). The landing site is the separate `Postloom-Landing` repo (Landing-Core).

| What | Where |
| --- | --- |
| Landing site, privacy, terms | https://postloom.unlockfuturix.com (Cloudflare Worker) |
| App | https://app.postloom.unlockfuturix.com (VPS, Caddy → `postiz:5000`) |
| Image | `ghcr.io/unlock-futurix/postloom:<tag>` |
| Source (AGPL) | https://github.com/Unlock-Futurix/postiz-app |

## 1. Build the image

Tag a release; `.github/workflows/postloom-image.yml` checks the rebrand still applies, then builds and pushes.

```bash
git tag postloom-v1.0.0 && git push origin postloom-v1.0.0
```

Upstream's own workflows (`build-containers.yml`, `build-extension.yaml`, `publish-extension.yml`, …) target
gitroomhq's registry and stores. Disable them in GitHub → Actions instead of editing them, so upstream merges stay clean.

## 2. Set up the VPS

Needs Docker with Compose v2, about 3 GB of free RAM, and Caddy running on the `caddy_net` network.

1. **DNS**: in Cloudflare, an A record `app.postloom` → the VPS IP, **DNS only** (Caddy issues the certificate).
2. **R2**: create a bucket and connect a custom domain to it (e.g. `media.postloom.unlockfuturix.com`; TikTok
   won't verify an `r2.dev` URL). Create an R2 API token with Object Read & Write on the bucket. If browser
   uploads fail, add a CORS rule allowing `GET` and `PUT` from `https://app.postloom.unlockfuturix.com`.
3. **Files**: copy `deploy/docker-compose.yml`, `deploy/dynamicconfig/` and `deploy/.env.example` to a folder
   on the server (e.g. `~/postloom`).
4. **`.env`**: `cp .env.example .env && chmod 600 .env`, then fill it. The comments say how to generate
   `JWT_SECRET`, `POSTGRES_PASSWORD` and `ENCRYPTION_KEY`; back those three up. Leave the Stripe keys empty.
5. **Image access**: make the `postloom` package public (GitHub → Unlock-Futurix → Packages → postloom →
   Package settings), or `docker login ghcr.io` on the server with a token that has `read:packages`.
6. **Caddy**: add the `Caddyfile.example` block and reload Caddy.
7. **Start**: `docker compose pull && docker compose up -d`. The first start takes 2–3 minutes (Temporal sets up
   its database first); wait until `docker compose ps` shows `postiz` as `healthy`.
   If it doesn't: `docker compose logs -f postiz temporal`.
8. **First account**: sign up at https://app.postloom.unlockfuturix.com, then make yourself super admin:
   ```bash
   docker exec -it postiz-postgres psql -U postiz-user -d postiz-db-local \
     -c "UPDATE \"User\" SET \"isSuperAdmin\" = true WHERE email = 'you@example.com';"
   ```
9. **Channels**: set each platform app's redirect URI to
   `https://app.postloom.unlockfuturix.com/integrations/social/<platform>`, connect it in Postloom and post a test.
10. **Backups**: nothing backs up the database yet. Schedule a nightly
    `docker exec postiz-postgres pg_dump -U postiz-user postiz-db-local` to storage off the VPS.

**Billing is off for now.** With `STRIPE_PUBLISHABLE_KEY` empty, every workspace gets the top plan with no
channel limit and there is no Billing page. Registration is still open, so anyone who signs up uses it free.

To turn billing on later: add the Stripe webhook `https://app.postloom.unlockfuturix.com/api/stripe` with
`customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted` and
`invoice.payment_succeeded`; put the publishable key, secret key and webhook signing secret (`STRIPE_SIGNING_KEY`)
in `.env`; `docker compose up -d`. Existing workspaces then drop to the free tier until they subscribe, so tell
users first. Run one checkout with test keys before switching to live keys. Plan prices come from
`branding/brand.json` → `plans` (rebuild the image after changing them).

**Email is off for now.** With `EMAIL_PROVIDER` empty, new accounts are active straight away (no activation
email), and nothing is emailed: no password resets, team invites or notification digests. Someone who forgets
their password can't reset it until email is on.

To turn email on later: verify the sending domain in Resend, create an API key, set `EMAIL_PROVIDER=resend`,
`RESEND_API_KEY` and `EMAIL_FROM_ADDRESS` in `.env`, then `docker compose up -d`. New sign-ups then need to click
the activation email; accounts created before stay active.

Updating: tag a release (section 1), then `docker compose pull && docker compose up -d` on the server.

**Rotate the TikTok client secret**: the old one was shared in a chat.

## 3. TikTok audit

TikTok only audits apps open to the public ("Apps must not be for private or personal use"). Until approved:
posts are `SELF_ONLY`, accounts must be private, max 5 users per 24 h.

Portal setup (developers.tiktok.com → the app):
- [ ] App name **Postloom** (matches the website), icon = `branding/assets/favicon.png`, category, description of what it does.
- [ ] Website URL `https://postloom.unlockfuturix.com`, Terms `/terms-and-conditions`, Privacy `/privacy-policy`.
- [ ] Verify the domain/URL prefixes: the landing site, the app, and the R2 media URL (photo posts use `PULL_FROM_URL`).
- [ ] Products: Login Kit + Content Posting API (Direct Post). Redirect URI `https://app.postloom.unlockfuturix.com/integrations/social/tiktok`.
- [ ] Scopes: only those shown in the demo video. In use today: `user.info.basic`, `user.info.profile`,
      `video.publish`, `video.upload`, and for analytics `user.info.stats`, `video.list`. Drop the last two from
      `tiktok.provider.ts` if TikTok analytics isn't shown.

Direct Post UX in `apps/frontend/src/components/new-launch/providers/tiktok/tiktok.provider.tsx`:
- [x] Privacy level has no default; the user must pick (fixed on branch `postloom`).
- [x] Interaction checkboxes start unchecked (Allow Comments was checked; fixed).
- [x] "By posting, you agree to TikTok's Music Usage Confirmation" shown before every direct post (was only with branded content; fixed).
- [x] Commercial content toggle off by default, "Your brand" / "Branded content" labels and Branded Content Policy link.
- [x] Privacy options come from `creator_info` → `privacy_level_options` (TikTok provider `creatorInfo`).
- [x] Show the creator's nickname; "try again later" notice when creator_info says they can't post.
- [x] Grey out Duet/Stitch/Comment when creator_info disables them.
- [x] Videos longer than `max_video_post_duration_sec`: warning in the editor (checked in the browser; the server can't read video length).
- [x] Disclosure on with neither box ticked → hint in the form, and `/posts/valid` refuses to schedule it.
- [x] Branded content can't be `SELF_ONLY`: the option is disabled (hover text "Branded content visibility cannot be set to private"), and `/posts/valid` refuses it.
- [x] No watermark or brand added to the media.

Submission:
- [ ] Record the demo in the sandbox, on `app.postloom.unlockfuturix.com`: open the landing page → sign up →
      connect TikTok (consent screen) → create a post → each setting above → publish → status in the calendar → post on TikTok.
- [ ] Write what each scope is for (copy from the privacy policy's TikTok section).
- [ ] Give reviewers a free demo account (a workspace on a paid tier without charging them).

## 4. Other platforms (same pattern, after TikTok)

- Meta (Facebook, Instagram, Threads): App Review per permission, business verification, data-deletion URL = privacy policy § "Deleting your data".
- Google (YouTube): OAuth consent screen verification; the privacy policy already has the Limited Use statement; homepage must link the policy.
- X, LinkedIn, Pinterest, Reddit: developer apps with the new redirect URIs; LinkedIn page posting needs Community Management API approval.

## Keeping up with upstream

```bash
git fetch upstream && git merge upstream/main
node branding/apply.mjs --dry-run   # fails loudly if upstream changed a line the rebrand patches
```
