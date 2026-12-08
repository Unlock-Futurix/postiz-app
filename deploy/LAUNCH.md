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

## 2. Move the VPS from content.unlockfuturix.com

1. DNS: `app.postloom` A/AAAA record to the VPS (DNS only, Caddy issues the certificate).
2. In the server's Postiz folder, keep the old `docker-compose.yml` as a backup, then copy
   `deploy/docker-compose.yml` and `deploy/dynamicconfig/` there.
3. Create `.env` from `deploy/.env.example`. Copy **`JWT_SECRET` and the Postgres password from the old compose**.
   Generate `ENCRYPTION_KEY` (`openssl rand -base64 32`) and keep a copy somewhere safe.
4. Add the `Caddyfile.example` blocks to Caddy and reload it.
5. `docker compose pull && docker compose up -d`. Keep `name: postiz`, so the existing volumes are reused.
6. Encrypt the tokens stored before step 3: start `encryptTokensWorkflow` once on task queue `main`.
7. Update every platform's OAuth redirect URI to `https://app.postloom.unlockfuturix.com/integrations/social/<platform>`
   and reconnect channels if a platform asks.
8. Stripe: add the webhook `https://app.postloom.unlockfuturix.com/api/stripe`, then put the keys in `.env`.
   Plan prices come from `branding/brand.json` → `plans` (rebuild the image after changing them).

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
