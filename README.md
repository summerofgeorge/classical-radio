# Classical Radio Watch

A Stringfest Analytics guide to local classical programming at https://classicalradio.stringfestanalytics.com/. No accounts, audio relay, database or paid API. The guide uses the broadcaster's schedule and never claims to monitor broadcasts.

## Run and check

Use Node 24. Run `npm ci --ignore-scripts`, `npm run build`, `npm test` and `npm start`. Open http://127.0.0.1:4173/. In another terminal use `npm run browser` with Chrome on Windows or a Playwright Chromium installation (or set CHROME_PATH). Browser tests intercept all media with a silent WAV or a failure. They never contact live audio servers. See the public methodology and searchable station directory for sources and confidence.

## Maintaining the guide

- Start with data/stations.json. One independently programmed service gets one stable ID. Supply service city coordinates, IANA zone, schedule, official website, stream source, evidence and adapter. Validate the selected channel against the station's own player and schedule. For Cadence, use the channelId in that schedule's public iframe. For Composer, use the station identifier from its weekly widget. Never count translators twice.
- Run `node scripts/refresh.js wclv` for one source, or `npm run refresh` for all. Run build and tests before committing. Collection observes robots rules, uses an identified client, checks TLS and paces requests. Only metadata is collected. A header check can fail even when the browser player works. Keep the official fallback available.
- Inspect the Actions summary for failed sources, freshness, unknown classifications, source gaps and stream results. Read errors in data/sources.json. A conflict, unusually short result, malformed response or failed fetch preserves the previous slots. Compare a failed source with the official grid, check the channel ID and time zone, repair scripts/adapters.js and add a regression fixture. Never advance review dates on a failed check. Repeated failures can exhaust the time horizon. Verify head-only failures by opening the official player as a listener.
- For manual sources edit data/reviewed.json after checking the linked source. Rules use ISO weekdays (1 Monday to 7 Sunday), start and end in station local 24-hour time, title and optional first and last dates. Update checked only after review. Change a dated slot in data/exceptions.json using the station ID as key and an array of [date, start, end, replacement title] rows. A null title cancels the interval. Run the affected refresh again. Review Classical California (KUSC and KDFC), KHFM, WFMT, WRCJ and WPR at least monthly. WGTE supplies the day shown on its page. It is intentionally partial.
- Match reviewed station shows in scripts/programs.js, keeping origin, presentation and topics independent. A title match is weaker than a direct production credit. Recheck evidence when lineups or hosts change. Review new unclassified shows regularly. To investigate a count warning compare generated radio.json to its previous commit. If an adapter changes, test against representative official samples before re-enabling it.
- The build uses esbuild to bundle the front end from src. Commit source and snapshots. dist contains the published site only. Classical Watch supplied the seal, icons, Leaflet stack and Natural Earth 5.1.2 political geography. The vendor license files are included. See https://github.com/summerofgeorge/classical-live/blob/main/docs/school-map.md for original map preparation.

## Publishing

Use GitHub Pages with Actions as source. The first push builds the artifact. After enabling Pages, run Radio schedules and Pages manually to publish. Subsequent pushes publish after testing. Schedule collection runs at 04:23 and 16:23 America/New_York with audio header checks roughly daily. GitHub can delay scheduled runs. The workflow stores only the validated schedule and status snapshots. No personal deployment token is needed.

Reserve classicalradio.stringfestanalytics.com in Pages before adding a DNS-only Cloudflare CNAME for classicalradio to summerofgeorge.github.io. Leave unrelated records alone. Enable HTTPS enforcement when the certificate is ready. Verify the redirect, certificate, homepage, radio.json, map, directory, calendar downloads and mobile guide. GitHub Pages controls cache lifetimes. Restore an earlier site with a reviewed revert on main.

Set the Actions repository variable GA_MEASUREMENT_ID only to the dedicated public GA4 web stream ID for this site. Leave it unset to disable analytics. Disable enhanced measurement including browser history events and URL-based search tracking on this dedicated stream. The app sends explicit page views and feature events after opt-in from About, on the custom host only. Verify consent off and on, navigation and event payloads in the production domain and GA4 Realtime. No search terms or coordinates belong in event fields.

