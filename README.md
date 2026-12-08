# Brick by Bisht Website

A responsive two-page website for Brick by Bisht, built with Next.js, React, and TypeScript.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The public pages are `/` and `/privacy-policy`.

## Checks

```bash
npm run lint
npm run typecheck
```

The site has no CMS, analytics, database, or authentication. Inquiry responses are submitted directly to Google Forms and are not stored by this website. Update page content in `app/page.tsx`, `app/privacy-policy/page.tsx`, and shared styles in `app/globals.css`.

## Content and launch setup

- `public/brick-by-bisht-logo.jpg` is the supplied brand image, copied without alteration. Replace it with an owner-provided transparent or alternate logo asset if one becomes available.
- Home-page property cards and remote Unsplash photos are illustrative only, not live listings or verified claims. Replace them with approved property details and appropriately licensed imagery before launch.
- The contact section embeds a Google Form using `GOOGLE_FORM_EMBED_URL`. Before launch, create and publish a form with **Name** (required), **Phone** (required), **Email** (optional), and **Message** (required), then set the variable to its responder URL before building/deploying the site. The site adds Google's `embedded=true` parameter automatically. If the variable is missing or invalid, the contact section displays an unavailable/setup message rather than a fake form.
- The OAuth client secret JSON is not used by the public-site embed. Keep it private and out of source control; never put OAuth secrets in `NEXT_PUBLIC_*` variables.
- The privacy policy is a draft with placeholders. The owner must confirm actual collection, usage, sharing, security, cookie, analytics, and legal practices, fill in the missing business details, and obtain appropriate legal review before launch.

## Configuration

The site has no inquiry backend, database, CMS, analytics, or authentication. Set `GOOGLE_FORM_EMBED_URL` in the build environment (or in a local `.env.local` file) before running `next build` to configure the public Google Form. Update page content in `app/page.tsx`, `app/privacy-policy/page.tsx`, and shared styles in `app/globals.css`.

## Deploy to Render

The repository includes a Render Blueprint in `render.yaml` and a GitHub Actions deployment workflow. Connect the repository as a Blueprint and provide `GOOGLE_FORM_EMBED_URL` when prompted. The form responses are handled by Google Forms; this website does not store them.

In the Render service settings, create a deploy hook. In the GitHub repository, add its URL as the `RENDER_DEPLOY_HOOK_URL` Actions secret under **Settings > Secrets and variables > Actions**. Pull requests run lint, type checks, and a production build; pushes to `main` run those checks and deploy to Render only when they pass. Render's independent auto-deploy is disabled by the Blueprint so deployments stay gated on these checks.

Keep `GOOGLE_FORM_EMBED_URL` configured in Render's environment settings. It is not required for GitHub's validation build.
