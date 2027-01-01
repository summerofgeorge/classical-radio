# Classical Radio Watch

A Stringfest Analytics guide to local classical programming at https://classicalradio.stringfestanalytics.com/. No accounts, audio relay, database or paid API. The guide uses the broadcaster's schedule and never claims to monitor broadcasts.

## Run and check

Use Node 24. Run `npm ci --ignore-scripts`, `npm run build`, `npm test` and `npm start`. Open http://127.0.0.1:4173/. In another terminal use `npm run browser` with Chrome on Windows or a Playwright Chromium installation (or set CHROME_PATH). Browser tests intercept all media with a silent WAV or a failure. They never contact live audio servers. See the public methodology and searchable station directory for sources and confidence.

## Maintaining the guide

Use the state or territory abbreviation in the registry. The build derives regions and divisions from src/geography.js. Keep the market list in scripts/maintenance.js independent of the registry. Check coverage.missingMarkets, coverage.partialMarkets and coverage.missingStates in the public maintenance report. See [coverage notes](docs/coverage.md) for station-specific limits. Complete a full review of each service in data/reviewed.json at least monthly and check changes sooner as described below.

For the Alaska and territory additions, check [coverage notes](docs/coverage.md) for station-specific exceptions. The CoastAlaska collector reads half-hour grids with Sunday in the first program column. Use the territory flag so the coverage totals distinguish territories from states.

- Start with data/stations.json. One independently programmed service gets one stable ID. Supply service city coordinates, IANA zone, schedule, official website, stream source, evidence and adapter. Validate the selected channel against the station's own player and schedule. For Cadence, use the channelId in that schedule's public iframe. For Composer, use the station identifier from its weekly widget. Never count translators twice.
- Run `node scripts/refresh.js wclv` for one source, or `npm run refresh` for all. Run build and tests before committing. Collection observes robots rules, uses an identified client, checks TLS and paces requests. Only metadata is collected. A header check can fail even when the browser player works. Keep the official fallback available.
- Inspect the Actions summary for failed sources, freshness, unknown classifications, source gaps and stream results. Read errors in data/sources.json. A conflict, unusually short result, malformed response or failed fetch preserves the previous slots. Compare a failed source with the official grid, check the channel ID and time zone, repair scripts/adapters.js and add a regression fixture. The daily header check also tests the schedule links for manually curated services. A failure gets a warning in the Actions log. This check cannot confirm program changes. Never advance review dates on a failed check. Repeated failures can exhaust the time horizon. Verify head-only failures by opening the official player as a listener.
- For manual sources edit data/reviewed.json after checking the linked source. Rules use ISO weekdays (1 Monday to 7 Sunday), start and end in station local 24-hour time, title and optional first and last dates. Update checked only after review. Change a dated slot in data/exceptions.json using the station ID as key and an array of [date, start, end, replacement title] rows. A null title cancels the interval. Run the affected refresh again. WGTE supplies the day shown on its page. It is intentionally partial.
- Match reviewed station shows in scripts/programs.js, keeping origin, presentation and topics independent. A title match is weaker than a direct production credit. Recheck evidence when lineups or hosts change. Review new unclassified shows regularly. To investigate a count warning compare generated radio.json to its previous commit. If an adapter changes, test against representative official samples before re-enabling it.
- The build uses esbuild to bundle the front end from src. Commit source and snapshots. dist contains the published site only. The guide has its own radio icon with the Stringfest seal as the speaker for browser tabs and home screens. Classical Watch supplied the seal, Leaflet stack and Natural Earth 5.1.2 political geography. The vendor license files are included. See https://github.com/summerofgeorge/classical-live/blob/main/docs/school-map.md for original map preparation.

## Schedule checks

The twice-daily refresh reads WCPE specialty hours, KHFM’s weekly grid and the individual Classical California show pages through scripts/recurring.js. Validate the full set of programs before replacing any rows. Hold variable opera times, monthly substitutions and ambiguous start times out of the listings. Check the registry if the California show roster changes.

For the remaining reviewed services, read manual[] in maintenance.json. The checked date is the last full verification. A monitor timestamp records only the latest attempt.

- scripts/monitor.js checks published hours daily for KLEF, KBYU and WQED. Some programs only supply a start time. Verify durations independently. A changed or missing announcement requires review.
- WPR and KXPR checks discover the current schedule link and compare the file with the approved PDF. Check the correct network, effective dates, time zone and all saved slots before copying the new pdf.url and pdf.sha256 from the successful monitor record in data/sources.json into data/reviewed.json. The approved grid is used on the next build. Keep the existing evidence if the PDF is stale, missing or unclear.
- The report flags a possible change immediately, three failed checks or a monitor more than 48 hours old. A failed check keeps the saved rules. A review does not silently approve a changed file.
- A separate cloud review task uses the Eastern weekday in reviewDay for the seven broadcasters with restricted or inconsistent direct access. See [station review sources](docs/coverage.md). Compare current official material with each rule. Preserve the prior listings and verification date when the evidence is inconclusive. A change to data/reviewed.json takes effect in the listings at the next schedule refresh.

## Publishing

The cloud build writes a small [maintenance report](https://classicalradio.stringfestanalytics.com/maintenance.json) to the Pages artifact. It is regenerated from the snapshots at build time. Check the last automatic collection time even when the attention list is empty. A publishing job can succeed while some stations use retained listings. The report flags missing future programs, three failed collection attempts, retained data ending within 24 hours, automated sources older than 36 hours and manual reviews due after 30 days. A successful collection resets a station’s failure count. A link check does not renew a manual review. Rolling rules cover two whole weeks to keep weekend-only counts comparable.

Use GitHub Pages with Actions as source. The first push builds the artifact. After enabling Pages, run Radio schedules and Pages manually to publish. Subsequent pushes publish after testing. Schedule collection runs at 04:23 and 16:23 America/New_York with audio header checks roughly daily. GitHub can delay scheduled runs. The workflow stores only the validated schedule and status snapshots. No personal deployment token is needed.

Reserve classicalradio.stringfestanalytics.com in Pages before adding a DNS-only Cloudflare CNAME for classicalradio to summerofgeorge.github.io. Leave unrelated records alone. Enable HTTPS enforcement when the certificate is ready. Verify the redirect, certificate, homepage, radio.json, map, directory, calendar downloads and mobile guide. GitHub Pages controls cache lifetimes. Restore an earlier site with a reviewed revert on main.

Set the Actions repository variable GA_MEASUREMENT_ID only to the dedicated public GA4 web stream ID for this site. Leave it unset to disable analytics. Disable enhanced measurement including browser history events and URL-based search tracking on this dedicated stream. The app sends explicit page views and feature events after opt-in from About, on the custom host only. Verify consent off and on, navigation and event payloads in the production domain and GA4 Realtime. No search terms or coordinates belong in event fields.

