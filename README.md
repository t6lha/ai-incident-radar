# AI Incident Radar

A public page of AI hacks and outages, grouped by sector. GitHub refreshes it about every 30 minutes.

The incident data is encrypted. The page opens only with the day's password, which changes at 06:00 South African time and is emailed to the owner.

## Set it up
1. In the repository: Settings, Pages, Source, choose **GitHub Actions**.
2. In Settings, Secrets and variables, Actions, add three repository secrets:
   - `SITE_SECRET`: at least 40 random characters. Every password comes from it, so never share it.
   - `RESEND_API_KEY`: a Resend key with sending access only.
   - `EMAIL_TO`: the address that gets the password.
3. In the Actions tab, run **Update incidents**. After that it runs about every 30 minutes.

Lost the email? Run **Update incidents** by hand and tick **Email today's password again**.

Think a password or key has leaked? Replace `SITE_SECRET`, delete the `state` branch, and run it again. That changes the password at once, but loses the saved history.

## Work on it
- `npm test` checks everything
- `npm run collect` saves readable incidents in `data/`, which is never uploaded
- With `SITE_SECRET` set, `npm run seal` encrypts them into `site/`
- `python -m http.server 4173 --bind 127.0.0.1 --directory site`, then open http://localhost:4173

## Change things
- Sources: `src/sources.mjs`. Check a feed's terms allow public use before adding it.
- What counts as an incident, sectors and severity: `src/classify.mjs`
- Which reports are treated as the same event: `src/merge.mjs`

## Limits
- Rules sort the headlines, so some types, sectors and severities are wrong, and some incidents are missed or listed twice.
- X, LinkedIn, Facebook and private groups can't be read.
- "Logged" dates from the AI Incident Database are when a report was filed, not when the event happened.
- Someone with a saved copy of an old encrypted page and that day's password can still open that copy.
- Anyone who controls the GitHub account or the inbox can get in.
