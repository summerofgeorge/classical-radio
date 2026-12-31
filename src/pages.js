export function article({
  view,
  stations,
  programs,
  latest,
  status,
  configured,
  choice,
  unique,
  fmt,
}) {
  if (view === "support") {
    const referral =
      "?utm_source=classicalradio&amp;utm_medium=referral&amp;utm_campaign=community_support";
    return `<article class="reading supportPage">
      <p class="eyebrow">Support Classical Radio Watch</p>
      <h1>Found a station you love?<br><em>Pass it along.</em></h1>
      <p class="lead">One of my favorite things about traveling is turning on the local classical station. I built this guide so I could do that from my desk in Cleveland, too.</p>
      <p>If a host just introduced you to a piece you can’t stop thinking about, send a friend the <a data-nav href="./">radio guide</a>. You can use <strong>Share view</strong> to point them straight to a station or show.</p>
      <section class="supportIntro">
        <p class="eyebrow">A favor you can do for me</p>
        <h2>Know a team that spends a lot of time in Excel?</h2>
        <p>I’m George Mount, the person behind the guide. I run Stringfest Analytics, where I teach teams how to clean up messy spreadsheets with Power Query, check Copilot’s work and use Python right in Excel.</p>
        <p>Classical Radio Watch is free. If someone comes to mind who’d enjoy a hands-on workshop, I’d appreciate an introduction.</p>
        <div class="line"><a class="trainingLink" href="https://stringfestanalytics.com/${referral}">Explore Stringfest Analytics</a><a href="https://stringfestanalytics.com/contact/${referral}">Ask about team training →</a></div>
      </section>
      <h2>A note you can share</h2>
      <blockquote id="introNote">I came across George Mount through Classical Radio Watch, his free guide to classical stations across the U.S. He also teaches Excel, Power Query, Copilot and Python in Excel. Thought his workshops might be useful for your team. https://stringfestanalytics.com/</blockquote>
      <button type="button" class="secondary" data-do="copyNote">Copy introduction</button>
      <p>Thanks for listening,<br><em>George</em></p>
      <a data-nav href="./">← Back to the radio guide</a>
    </article>`;
  }
  const count = stations.length,
    percent = (n) => Math.round((100 * n) / count) + "%",
    contact =
      '<a href="https://stringfestanalytics.com/contact/">Contact George</a>';
  const verified = stations.filter(
    (s) => s.count && ["Checked", "Partial"].includes(status(s)),
  ).length;
  const headers = stations.filter(
    (s) =>
      s.health?.audio &&
      Date.now() - Date.parse(s.health.checked) < 3 * 86400000,
  ).length;
  const local = programs.filter((p) => p.origin === "Local");
  const networks = programs.filter((p) =>
    ["Regional", "National", "International"].includes(p.origin),
  );
  const stats = [
    [count, "US services"],
    [
      unique(
        stations
          .filter((s) => !s.territory && s.state !== "DC")
          .map((s) => s.state),
      ).length,
      "states · " +
        (stations.some((s) => s.state === "DC") ? "DC · " : "") +
        unique(stations.filter((s) => s.territory).map((s) => s.state)).length +
        " territories",
    ],
    [unique(programs.map((p) => p.key)).length, "programs"],
    [unique(networks.map((p) => p.provider)).length, "shared providers"],
    [unique(local.map((p) => p.key)).length, "station-produced programs"],
    [percent(verified), "schedules checked"],
    [percent(headers), "audio headers verified"],
    [stations.filter((s) => s.partial).length, "partial schedules"],
  ];
  const about = `<p class="eyebrow">About the guide</p><h1>Why I built Classical Radio Watch</h1>
<p class="lead">I’m George Mount of <a href="https://stringfestanalytics.com/">Stringfest Analytics</a>. Here in Cleveland, I often have WCLV on while I work. When a national program starts, I get curious. What’s the local host playing in Buffalo or Dayton?</p>
<p>I wanted to find out without opening a dozen station schedules. Some days I’m looking for a familiar voice. Other days it’s an orchestra I’ve never heard, a conversation with a musician or a Sunday morning of sacred music.</p>
<p>That curiosity and a fondness for organizing scattered information led me to build this guide. Try <a data-nav href="./">Listen</a>, choose Midwest and East North Central, then check Produced by the station. You can also find concerts on my companion sites, <a href="https://classicalwatch.stringfestanalytics.com/">Classical Watch</a> and <a href="https://jazzwatch.stringfestanalytics.com/">Jazz Watch</a>.</p>
<h2>Help improve the listings</h2><p>${contact} to suggest a station or report an error. Please include the station, program, date, local time and a link. Here’s <a data-nav href="./methodology.html">how I choose and check listings</a>.</p>
<p>Enjoying Classical Radio Watch? Here are <a data-nav href="./support.html">two ways to support the guide</a>.</p>
<p>This is an independent project. Stations and producers own their names, recordings and programming. They operate the streams and welcome your support. Map data comes from <a href="https://www.naturalearthdata.com/">Natural Earth</a>, displayed with Leaflet, MarkerCluster and TopoJSON.</p>
<h2 id="privacy">Privacy and preferences</h2><p>The guide uses your browser’s time zone automatically. You can change it using the clock above the listings. Your favorites, filters and any time zone you select are saved in this browser. Clearing site data removes them. Location is requested only if you choose it, stays in memory and is omitted from shared links. A shared link can include your search terms and chosen city. Favorites are never included.</p>
<p>The hosting provider and stations you connect to receive routine connection data, including your IP address. Listening sends your browser directly to a broadcaster. No audio is stored or rebroadcast here.</p>
${configured ? `<p>With your permission, Google Analytics uses cookies to measure views, station choices, playback errors and feature use. We exclude search terms, favorites lists and location from event fields. Google may infer a broad region from your connection. <a href="https://policies.google.com/privacy">Google privacy information</a>.</p><p>Analytics is ${choice ? "on" : "off"}. You can change this at any time.</p><div class="line"><button class="secondary" data-do="consent" data-id="yes">Allow analytics</button><button class="secondary" data-do="consent" data-id="no">Keep analytics off</button></div>` : "<p>Google Analytics is inactive on this version of the guide.</p>"}`;
  const method = `<p class="eyebrow">Coverage &amp; methodology</p><h1>What counts as local?</h1>
<p class="lead">A station in Ohio can carry a show made in Minnesota. This guide starts with who made the program, so you can find a local voice even when several stations are carrying the same national show.</p>
<section class="criteria"><h2>What earns a listing</h2><ol><li>A US broadcaster with an identifiable classical service or recurring classical shows.</li><li>An official schedule with enough information to determine when a program starts and ends.</li><li>A way to listen on the station’s site or through its published stream.</li></ol></section>
<h2>What’s covered</h2><div class="metrics">${stats.map(([n, label]) => `<div><b>${n}</b>${label}</div>`).join("")}</div>
<p>Latest successful schedule check · ${fmt(latest, "short", "UTC")} at ${fmt(latest, "clock", "UTC")}. <a data-nav href="./stations.html">Search the coverage directory</a> for sources, dates and gaps.</p>
<p>Each service counts once, even if several transmitters carry it. The guide includes US states and territories. Try a week in <a href="./?when=week&amp;state=AK">Alaska</a>, <a href="./?when=week&amp;state=HI">Hawaiʻi</a>, <a href="./?when=week&amp;state=GU">Guam</a> or <a href="./?when=week&amp;state=PR">Puerto Rico</a>. These links show times on your clock.</p>
<p>Programs count distinct station listings by title and presenter, with recognized shared series counted once. Providers are distinct credited sources of shared shows. The local count includes shows originating at a station even if other stations carry them too.</p>
<h2>How I read a schedule</h2>
<p>Station sites, their embedded public radio schedules, host directories and published grids supply the facts. The guide reads dated program slots where available. A weekly label means a recurring time from a published timetable. It can miss a holiday substitution, a pledge drive or a change of host. A schedule never confirms that a program is actually on the air.</p>
<p>Mixed-format stations contribute selected classical slots. Short breaks and unrecognized titles can leave gaps. Program types are based on titles and known series. A “recorded” label needs evidence, such as a station describing concert recordings. An on-air personality alone doesn’t establish live presentation, automation or production origin.</p>
<h2>How programs are classified</h2>
<p><b>Station-produced</b> means the station makes the show, wherever you’re listening. This filter never uses your IP address. To find nearby stations, open More filters and choose a city under Near or select Use my location.</p><p>The station-produced label requires station-specific evidence such as a matching in-house production credit, program page or presenter role on that station’s own show. A <b>regional</b> series connects area broadcasters, as Michigan’s <a href="https://www.wkar.org/show/great-lakes-concerts">Great Lakes Concerts</a> does. <b>National</b> and <b>international</b> refer to distribution, including Performance Today and Metropolitan Opera broadcasts. A combined slot may be mixed. If we can’t verify the producer, we leave the badge off the listing and say so in the program details.</p>
<p>Open a listing to see how the label was assigned. Matching a known series title is an inference. A “likely” attribution is less certain. Shared shows are grouped only for the same recognized series, provider, credited host and start and end times. Different episodes may still air. Turn off grouping to compare every station separately.</p>
<h2>Time, distance and listening</h2>
<p>Each recurring slot uses the broadcaster’s time zone. The guide converts dates, including overnight shows and daylight saving changes, to the time zone above the listings. “Starting soon” means the next 30 minutes. “This week” covers today and six more days. Past slots are temporary, and downloaded calendar files don’t update.</p>
<p>The location filters follow the <a href="https://www.census.gov/programs-surveys/geography/about/glossary.html">U.S. Census Bureau’s four regions and nine divisions</a>. For New York City, choose Northeast and Middle Atlantic or search for NYC. Alaska and Hawaiʻi are in the Pacific division of the West. To find Guam and Puerto Rico, leave the region and division open and choose a territory directly.</p>
<p>Map pins mark service cities. Select a numbered circle to see the stations inside. Hearts mark stations you’ve saved. KUSC and KDFC share <a href="https://www.classicalcalifornia.org/articles/classical-californias-kdfc-is-the-1-music-station-in-san-francisco-in">one Classical California schedule</a> across Los Angeles and San Francisco. Distance is straight-line mileage, independent of FM reception or streaming rights. Playback connects to a station’s server only when you ask. Try the station player if the stream needs a supported browser or limits access in your area.</p>
<h2>How fresh is the guide?</h2>
<p>Every build checks the next seven days for listings in each state and 35 selected markets. A state counts if at least one service based there has a listing. For part-time stations, choose <strong>This week</strong> to see scheduled hours. The <a href="./maintenance.json">latest coverage report</a> lists any gaps.</p>
<p>Automated checks are scheduled twice daily. A failed check retains the last usable schedule. Automated sources age out of the checked count after three days, and manually reviewed schedules after 45 days. Checked means a current, validated source with at least one listing, including partial schedules. It does not certify complete coverage.</p>
<p>Some stations publish weekly times on individual show pages. We collect those hours where the times are clear. For other stations, we check selected hours or look for a replacement PDF each day, or revisit the station’s published schedule on a weekly rotation. A match on part of a page leaves the full review date unchanged. The <a href="/maintenance.json">maintenance report</a> lists the latest results.</p>
<p>The stream percentage counts services that returned an audio header to a daily request within three days, divided by all services. Some working stations decline that check. It tests neither sound nor availability at your location.</p>
<p>Favorites stay in your browser. See <a data-nav href="./about.html#privacy">privacy and analytics</a>. Missing a program? ${contact} with a date, station and source link.</p>`;
  return `<article class="reading">${view === "about" ? about : method}</article>`;
}
