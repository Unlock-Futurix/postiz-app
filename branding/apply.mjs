#!/usr/bin/env node
// Applies the Postloom brand to this (upstream Postiz) checkout. Run it on a clean tree,
// right before `pnpm run build` (Dockerfile.postloom does). Source files stay identical
// to upstream in git, so `git merge upstream/main` never conflicts on brand strings.
//
// Every exact edit below must match exactly once; if upstream changed that code the script
// fails and names the file, so a silent half-rebrand can't ship.
//
// Usage: node branding/apply.mjs            (writes files)
//        node branding/apply.mjs --dry-run  (reports what would change)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const here = path.join(root, 'branding');
const dry = process.argv.includes('--dry-run');
const brand = JSON.parse(fs.readFileSync(path.join(here, 'brand.json'), 'utf8'));
const host = new URL(brand.landingUrl).host;
const emailDomain = new URL(brand.appUrl).host;

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const write = (f, s) => !dry && fs.writeFileSync(path.join(root, f), s);
let changed = 0;

// 1. Assets and whole-file overrides.
const copies = [
  ['assets/logo.svg', 'apps/frontend/public/logo.svg'],
  ['assets/logo.svg', 'apps/frontend/public/postiz.svg'],
  ['assets/logo-text.svg', 'apps/frontend/public/logo-text.svg'],
  ['assets/logo-text.svg', 'apps/frontend/public/postiz-text.svg'],
  ['assets/favicon.png', 'apps/frontend/public/favicon.png'],
  ['assets/favicon.png', 'apps/frontend/public/postiz-fav.png'],
  ['assets/favicon.ico', 'apps/frontend/public/favicon.ico'],
];
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
for (const f of walk(path.join(here, 'overrides'))) {
  copies.push([path.relative(here, f), path.relative(path.join(here, 'overrides'), f)]);
}
for (const [from, to] of copies) {
  if (!fs.existsSync(path.join(root, to))) throw new Error(`override target missing upstream: ${to}`);
  if (!dry) fs.copyFileSync(path.join(here, from), path.join(root, to));
  changed++;
}

// 2. Exact edits: claims and links that are Postiz's, not ours.
const tutorial = brand.tutorialEmbedUrl
  ? `<iframe className="h-full aspect-video" src="${brand.tutorialEmbedUrl}" title="${brand.name} tutorial" allowFullScreen />`
  : `<a className="m-auto underline" href="${brand.landingUrl}/support" target="_blank" rel="noreferrer">${brand.landingUrl.replace('https://', '')}/support</a>`;
const edits = [
  {
    file: 'apps/frontend/src/app/(app)/auth/layout.tsx',
    find: `Over <span className="text-[42px] text-[#FC69FF]">20,000+</span>{' '}
            Entrepreneurs use
            <br />
            Postiz To Grow Their Social Presence`,
    replace: `Schedule once.
            <br />
            <span className="text-[#FC69FF]">Post everywhere.</span>`,
  },
  {
    file: 'apps/frontend/src/app/(app)/auth/layout.tsx',
    find: `          <TestimonialComponent />`,
    replace: ``,
  },
  {
    // AGPL-3.0 section 13: offer the source to everyone using the hosted app.
    file: 'apps/frontend/src/app/(app)/auth/layout.tsx',
    find: `            <div className="flex">{children}</div>`,
    replace: `            <div className="flex">{children}</div>
            <div className="text-[12px] text-white/50">
              Open source (AGPL-3.0), based on{' '}
              <a className="underline" href="https://github.com/gitroomhq/postiz-app" target="_blank" rel="noreferrer">postiz-app</a>.{' '}
              <a className="underline" href="${brand.sourceUrl}" target="_blank" rel="noreferrer">Source code</a>
            </div>`,
  },
  {
    file: 'apps/frontend/src/components/billing/first.billing.component.tsx',
    find: `          {t('billing_join_over', 'Join Over')}{' '}
          <span className="text-[#FC69FF]">
            {t('billing_entrepreneurs_count', '20,000+ Entrepreneurs')}
          </span>{' '}
          {t('billing_who_use', 'who use')}{' '}
          {t(
            'billing_postiz_grow_social',
            'Postiz To Grow Their Social Presence'
          )}`,
    replace: `          {t('postloom_billing_headline', 'Grow Your Social Presence')}`,
  },
  {
    file: 'apps/frontend/src/components/billing/first.billing.component.tsx',
    find: `        <div className="flex" onClick={showYouTube}>
          <div className="tablet:mb-[32px] cursor-pointer mt-[32px] flex gap-[10px] items-center underline hover:font-[700]">
            <PlatformIcon identifier="youtube" size={20} />
            <div>See the power of Postiz (click here)</div>
          </div>
        </div>`,
    replace: ``,
  },
  {
    file: 'apps/frontend/src/components/new-layout/billing.after.tsx',
    find: `          {t(
            'join_10000_entrepreneurs_who_use_postiz',
            'Join 10,000+ Entrepreneurs Who Use Postiz'
          )}
          <br />`,
    replace: ``,
  },
  {
    file: 'apps/frontend/src/components/onboarding/onboarding.modal.tsx',
    find: `          <iframe
            className="h-full aspect-video"
            src="https://www.youtube.com/embed/BdsCVvEYgHU?si=vvhaZJ8I5oXXvVJS?autoplay=1"
            title="Postiz Tutorial"
            allow="autoplay"
            allowFullScreen
          />`,
    replace: tutorial,
  },
  {
    // AI agent page: AI features are off in Postloom (see the pricing step below).
    file: 'apps/frontend/src/components/layout/top.menu.tsx',
    find: `      path: '/agents',`,
    replace: `      path: '/agents',
      hide: true,`,
  },
  {
    // Postiz's affiliate program isn't ours.
    file: 'apps/frontend/src/components/layout/top.menu.tsx',
    find: `      path: 'https://affiliate.postiz.com',`,
    replace: `      path: '',
      hide: true,`,
  },
  {
    // Agency submissions were emailed to a Postiz employee.
    file: 'libraries/nestjs-libraries/src/database/prisma/agencies/agencies.service.ts',
    find: `'nevo@postiz.com'`,
    replace: `'${brand.supportEmail}'`,
  },
];
for (const { file, find, replace } of edits) {
  const src = read(file);
  const n = src.split(find).length - 1;
  if (n !== 1) throw new Error(`${file}: expected 1 match, found ${n}. Upstream changed; update branding/apply.mjs.\n--- ${find.slice(0, 120)}`);
  write(file, src.replace(find, () => replace));
  changed++;
}

// 3. Plans: no AI in any tier (the UI shows AI tools only when tier.ai is true), no Postiz
// marketplace feature, and our own prices when brand.json sets them. Stripe prices are
// created from these numbers, so changing them here is enough.
{
  const file = 'libraries/nestjs-libraries/src/database/prisma/subscriptions/pricing.ts';
  let src = read(file);
  const off = [
    [/\bai: true/g, 'ai: false'],
    [/\bimage_generator: true/g, 'image_generator: false'],
    [/\bfeatured_by_gitroom: true/g, 'featured_by_gitroom: false'],
    [/\bimage_generation_count: \d+/g, 'image_generation_count: 0'],
    [/\bgenerate_videos: \d+/g, 'generate_videos: 0'],
    [/\bclipping_minutes: \d+/g, 'clipping_minutes: 0'],
  ];
  for (const [re, to] of off) {
    if (!re.test(src)) throw new Error(`${file}: no match for ${re}. Upstream changed; update branding/apply.mjs.`);
    src = src.replace(re, to);
  }
  for (const [tier, fields] of Object.entries(brand.plans || {})) {
    const start = src.indexOf(`  ${tier}: {`);
    if (start === -1) throw new Error(`${file}: no plan ${tier}`);
    const end = src.indexOf('\n  },', start);
    let block = src.slice(start, end);
    for (const [k, v] of Object.entries(fields)) {
      const re = new RegExp(`\\b${k}: [^,]+,`);
      if (!re.test(block)) throw new Error(`${file}: plan ${tier} has no field ${k}`);
      block = block.replace(re, `${k}: ${JSON.stringify(v)},`);
    }
    src = src.slice(0, start) + block + src.slice(end);
  }
  write(file, src);
  changed++;
}

// 4. Word and link replacements in every source and locale file of the hosted apps.
// Leaves env names (POSTIZ_*), package names (@postiz/*), the `postiz` CLI and docs.postiz.com alone.
const links = [
  ['https://www.trustpilot.com/evaluate/postiz.com', ''], // review ask turns itself off with no URL
  ['https://postiz.com/terms', `${brand.landingUrl}/terms-and-conditions`],
  ['https://postiz.com/privacy', `${brand.landingUrl}/privacy-policy`],
  ['https://postiz.com', brand.landingUrl],
  ['@postiz.com', `@${emailDomain}`],
  [`'postiz.com'`, `'${host}'`],
  [`"postiz.com"`, `"${host}"`],
];
const dirs = ['apps/frontend/src', 'apps/backend/src', 'apps/orchestrator/src', 'libraries'];
const exts = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.html']);
for (const d of dirs) {
  for (const f of walk(path.join(root, d))) {
    if (f.includes(`${path.sep}node_modules${path.sep}`) || !exts.has(path.extname(f))) continue;
    const rel = path.relative(root, f);
    const src = read(rel);
    let out = src.replace(/\bPostiz\b/g, brand.name);
    for (const [from, to] of links) out = out.split(from).join(to);
    if (out !== src) {
      write(rel, out);
      changed++;
    }
  }
}

console.log(`${dry ? '[dry run] ' : ''}${brand.name}: ${changed} files ${dry ? 'would change' : 'changed'}`);
