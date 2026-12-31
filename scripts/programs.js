// Editorial matches are scoped to the producing service. Generic host credits do not qualify.
const stationCredits = {
  wabe: {
    "Atlanta Symphony Orchestra with Lois Reitzes": [
      "Lois Reitzes",
      "https://www.wabe.org/radio/shows/concert90.html",
      "WABE’s weekly concert broadcast returns on its classical channel.",
    ],
  },
  wrcj: {
    "Midday Music with Haley Taylor": [
      "Haley Taylor",
      "https://www.wrcjfm.org/programs/midday-music/",
      "Haley Taylor hosts the midday hours in Detroit, including Bach’s Lunch at noon.",
    ],
    "The Drive-Time Elixir with Peter Whorf": [
      "Peter Whorf",
      "https://www.wrcjfm.org/programs/drive-time-elixir/",
      "Peter Whorf plays lighter classics and orchestral arrangements for the drive home.",
    ],
  },
  kcnd: {
    "Prebys on Classics": [
      "Scott Prebys",
      "https://news.prairiepublic.org/show/prebys-on-classics",
      "Scott Prebys introduces recordings and shares listening notes on Prairie Public.",
    ],
  },
  kucv: {
    "Nebraska Concerts": [
      "",
      "https://nebraskapublicmedia.org/en/listen/meet-the-team/",
      "Concert recordings from around Nebraska. The season may change, so check the station’s dated schedule.",
    ],
    "Morning Concert": [
      "Genevieve Randall",
      "https://nebraskapublicmedia.org/en/listen/meet-the-team/",
      "Genevieve Randall hosts Nebraska Public Media’s morning classical program.",
    ],
    "Afternoon Concert": [
      "Penelope Morrow",
      "https://nebraskapublicmedia.org/en/listen/meet-the-team/",
      "Penelope Morrow presents classical music on Nebraska Public Media.",
    ],
    "Classics by Request": [
      "Penelope Morrow",
      "https://nebraskapublicmedia.org/en/listen/meet-the-team/",
      "Listeners choose the music for this Friday program.",
    ],
    "The Verge": [
      "Genevieve Randall",
      "https://nebraskapublicmedia.org/en/listen/meet-the-team/",
      "Nebraska Public Media explores contemporary music, including video game scores.",
    ],
  },
  wcri: {
    "Conducting Conversations with Mike Maino": [
      "Mike Maino",
      "https://classical959.com/programs",
      "Mike Maino interviews people from the local arts community and shares their music.",
    ],
  },
  wltr: {
    "Sonatas and Soundscapes": [
      "",
      "https://www.southcarolinapublicradio.org/show/sonatas-and-soundscapes",
      "South Carolina Public Radio explores classical music in the state and beyond.",
    ],
  },
  wcpe: {
    "Great Sacred Music": [
      "James Steelmon",
      "https://theclassicalstation.org/programs/great-sacred-music/",
      "A Sunday morning of sacred music, including a Bach cantata.",
    ],
  },
  wvpb: {
    "Classical Music": [
      "Matt Jackfert",
      "https://wvpublic.org/classical/",
      "West Virginia Public Broadcasting’s weekday classical program.",
    ],
  },
  wqxr: {
    "Middays with Elliott Forrest": [
      "Elliott Forrest",
      "https://www.wqxr.org/shows/middays-elliott-forrest",
      "Elliott Forrest hosts WQXR’s midday classical program in New York.",
    ],
    "Afternoons and Evenings with Terrance McKnight": [
      "Terrance McKnight",
      "https://www.wqxr.org/shows/afternoons-and-evenings-terrance-mcknight",
      "Terrance McKnight hosts WQXR’s afternoon and evening program.",
    ],
    "Mornings with Paul Cavalconte": [
      "Paul Cavalconte",
      "https://www.wqxr.org/shows/morning-paul",
      "Paul Cavalconte hosts the morning program on WQXR.",
    ],
  },
  kuac: {
    "Afternoon Concert": [
      "",
      "https://fm.kuac.org/show/afternoon-concert",
      "Fairbanks hosts choose the music and sometimes welcome visiting artists for Alaska Live.",
    ],
  },
  klef: {
    "Sacred Concert": [
      "Jon Sharpe",
      "https://www.klef98.com/on-air",
      "Jon Sharpe produces and hosts this Sunday morning program of sacred music in Anchorage.",
    ],
  },
  wipr: {
    "Allegro Driving Time": [
      "John Márquez",
      "https://wipr.pr/allegro-driving-time-nuevo-espacio-radial-por-allegro-91-3-fm/",
      "A weekday drive home with stories about composers and their music, in Spanish. Hours follow WIPR’s 2025 announcement.",
    ],
  },
  kpac: {
    "Classical Connections": [
      "Barry Brake",
      "https://www.tpr.org/show/classical-connections",
      "Hear artists and directors in the studio alongside local performances from San Antonio.",
    ],
    "Classics à la Carte": [
      "James Baker",
      "https://www.tpr.org/show/classics-a-la-carte",
      "Friday evening selections requested by Texas Public Radio listeners.",
    ],
  },
  kwmu: {
    "St. Louis Symphony Orchestra": [
      "",
      "https://info.stlpr.org/programs/symphony/",
      "St. Louis Public Radio’s concert series with the St. Louis Symphony Orchestra.",
    ],
  },
  kanu: {
    "Classics Live": [
      "Cordelia Brown",
      "https://kansaspublicradio.org/show/genres-classics-live",
      "Performances recorded in Kansas Public Radio’s studios and at venues across the region.",
    ],
    "Classics by Request": [
      "Destiny Ann Mermagen",
      "https://kansaspublicradio.org/show/classicsbyrequest",
      "Music requested by the Kansas Public Radio community.",
    ],
  },
  kbsu: {
    "Boise Philharmonic Showcase": [
      "Bradley Berg",
      "https://www.boisestatepublicradio.org/people/bradley-berg",
      "The Boise Philharmonic on Boise State Public Radio.",
    ],
  },
  wual: {
    "Classical Music": [
      "David Duff",
      "https://www.apr.org/show/classical-music-on-apr",
      "Alabama Public Radio’s weekday classical program.",
    ],
  },
};
const origins = {
  wvud: /^Fine Tuning(?: with (?:Evan MacBride|Larry Carr))?$/i,
  weta: /^(WETA Classical with .+|Choral Showcase)$/,
  king: /^(The Morning Show|Late Mornings|Mornings|Middays|Afternoons|Late Afternoons|Evenings|Northwest Focus Live|Second Inversion|Unmute The Voices) with /,
  wrr: /^(Morning Classical|The Homestretch|At Work|The Dinner Concert|The Evening Concert|Saturday Classical|Sunday Classical|Saturday Evening Concert|Sunday Evening Concert) with |^WRR Concert Hall$/,
  kmfa: /^(Breakfast Blend|Midday Oasis|Rideshare|Intermezzo|Night Music|Saturday Mornings|Saturday Matinee|KMFA By Request) with |^Classical Austin$/,
  kvod: /^(The Morning Show with Kabin Thomas|CPR Classical with .+|Beethoven Bash with William Carman)$/,
  wqed: /^WQED-FM Morning Show with Jim Cunningham$/,
  kbyu: /^Classical 89 Top 100$/,
  wcpe: /^(Preview!|Peaceful Reflections|Drop the Needle|Monday Night at the Symphony|Thursday Night Opera House)$/,
  wqxr: /^(Classical Countdown with (Paul Cavalconte|Elliott Forrest|Terrance McKnight|Lauren Rico)|Weekend Mornings with Lauren Rico|Weekend Afternoons with Annie Bergen|Weekend Evenings with Brisa Siegel|New York At Night)$/i,
  wkcr: /^(Cereal Music|Early Music|Afternoon Classical|Bach Hour|Saturday Night at the Opera|Bachfest(?:: .*)?|Bachfest \d{4}(?:: .*)?)$/i,
  krbd: /^(Early Classical|Sunday Classical|Classically Driven)$/,
  kcbx: /^KCBX in Concert$/i,
  khfm: /^(Mornings with Tanya Cole|Mid-Days with Amy O'Brien|Weeknights with David Sinkus|(Saturday Mornings|Sunday Afternoon) with Brent Stevens|The Sacred Hours with Kathlene Ritch|Alexis in the Afternoons with Alexis Corbin)$/,
  hpr2: /^(Morning Caf[eé]\/Morning Concert|Classical Pacific|Evening Concert|Howard's Day Off|Sunday Brunch with Gene Schiller)$/i,
  wcrb: /^(Mornings with David O'Leary|Mid-Days with Edyn-Mae Stevenson|Afternoons with Greg Ferrisi|Evenings with Cathy Fuller|Classical Music with (Katie Ladrigan|Jamie Kmak)|The Bach Hour with Brian McCreath|In Concert)$/,
  kqac: /^(Andrea Murray|Leb Borgerson|Warren Black|Brandi Parisi|Christa Wessel|John Burk|Dylan Bodnarick|John Pitman|Played in Oregon)$/,
  kxpr: /^Classical Music with (Mike Nelson|Jennifer Reason|Victor Forman)$/,
  wclv: /^Ovations$|^Classical Music with (Jacqueline Gerber|Mark Satola|John Mills|Bill O.Connell)$|^Dinner Classics with Bill|^Symphony at Seven with John|^WCLV Sunday Morning|^If It Ain.t Baroque|^Innovations with Mark|^Lunchtime with The Cleveland Orchestra|^The Cleveland Orchestra on the Radio/i,
  wosa: /^Classical Music with (Christopher Purdy|Jennifer Hambrick)$|^The American Sound$/i,
  wysu: /^Classical Music with Jenny Tullis$/i,
  wguc: /^(Mornings with Brian O.Donnell|Middays with Elaine Diehl|Evenings with Megan Lavilla|Cincinnati Spotlight)$/i,
  wdpr: /^Classical Music with (Larry Coressel|David Crean|Adam Alonzo|Samee Griffith|Aaron Mood)$|^A Little Night Music with Samee|^Live & Local$|^The Intimate Guitar with Jim|^Opera House with Aaron/i,
  wgte: /^(Morning Classics with Mickey Miller|Afternoon Classics with Brad Cresswell|WGTE in Concert)$/,
  wqln: /^Classics with Brian Hannah$/i,
  wned: /^(Mornings with Mark Swarts|Middays with Marty Wimmer|Afternoons with Stratton Rawson|Evenings with Genevieve Randall|Sacred Classics with Ed Simone|Sunday Morning with Ed Simone|Sunday Afternoon with Peter Hall|Saturday with Marty Wimmer|Late Night with Ed. Simone)$/i,
  wxxi: /^Classical Music with (Mona Seghatoleslami|Brenda Tremblay)$/,
  wiaa: /^(Morning Medley|Music at Midday|Afternoon Classical|Repose|Music by Request|The Interlochen Collection|New Year.s Eve Beethoven Marathon)$/i,
  wblv: /^(AM Classical with Norm Kittleson|PM Classical Drive with Matt Sumner|Classical Music with Foley Schuler|Sundays on Blue Lake)$/i,
  wkar: /^90.5 Classical with (Jody Knol|Jamie Paisley|Linda Kernohan)$/i,
  wfmt: /^Mornings with Jan Weller$/,
  wrcj: /^The Morning Show with Dave Wagner$/,
  wpr: /^(Morning Classics with Ezra Wall|Midday Classics with Stephanie Elkins|Afternoon Classics with Lori Skelton|Drivetime Classics with Jason Heilman|Wisconsin Classical with Lori Skelton)$/,
  wsmr: /^Classical Overnight$/,
};
const apm = "American Public Media",
  wfmt = "WFMT Radio Network";
const shows = [
  [
    /^Living Classical(?: with Tyler Kline)?$/i,
    "Living Classical",
    "Loose Leaf Transmissions",
    "Tyler Kline presents new classical recordings.",
    "National",
    "https://www.looseleaftransmissions.com/living-classical-listen",
  ],
  [
    /^Anytime Classical$/i,
    "Anytime Classical",
    "Classical Music Indy",
    "A syndicated classical music service from Indianapolis.",
    "National",
    "https://classicalmusicindy.org/about-anytime-classical/",
  ],
  [
    /^(The )?WFMT Orchestra Series$/i,
    "WFMT Orchestra Series",
    wfmt,
    "Orchestra concerts from the United States and abroad.",
    "National",
    "https://radionetwork.wfmt.com/programs/wfmt-orchestra-series/",
  ],
  [
    /^Chicago Symphony Orchestra Radio Broadcasts$|^Chicago Symphony( Orchestra)? with Lisa Simeone$/i,
    "Chicago Symphony Orchestra Radio Broadcasts",
    wfmt,
    "The weekly Chicago Symphony Orchestra series hosted by Lisa Simeone.",
    "National",
    "https://radionetwork.wfmt.com/programs/chicago-symphony-orchestra-radio-broadcasts/",
  ],
  [
    /^Performance Today Weekend/i,
    "Performance Today Weekend",
    apm,
    "Highlights from concerts and conversations with performers.",
  ],
  [
    /^Performance Today\b/i,
    "Performance Today",
    apm,
    "Performances from concert halls and stories behind the music.",
  ],
  [
    /Classical[ -]?24\b|Classical Twenty.?Four|^Classical: C24$/i,
    "Classical 24",
    apm,
    "A nationally distributed classical music service.",
  ],
  [
    /Beethoven (Satellite )?Network/i,
    "Beethoven Network",
    wfmt,
    "Orchestral and chamber repertoire from the WFMT Radio Network.",
  ],
  [
    /^Exploring Music/i,
    "Exploring Music",
    wfmt,
    "Bill McGlaughlin follows a musical theme across a week of programs.",
  ],
  [
    /^Sunday Baroque/i,
    "Sunday Baroque",
    "WSHU / Sunday Baroque",
    "Music of the Baroque and early music eras with Suzanne Bona.",
  ],
  [
    /^((The )?Metropolitan Opera|The Metropolitain Opera|The Met Opera|The Met Saturday Matinee)/i,
    "Metropolitan Opera",
    "Metropolitan Opera",
    "Opera from the Metropolitan Opera radio network.",
    "International",
  ],
  [/^Symphony ?Cast/i, "SymphonyCast", apm, "Concerts by leading orchestras."],
  [
    /^Pipedreams/i,
    "Pipedreams",
    apm,
    "Pipe organs, their players and the buildings they fill.",
  ],
  [
    /^With Heart (and|&) Voice/i,
    "With Heart and Voice",
    "WXXI",
    "Sacred choral and organ music.",
  ],
  [
    /^Harmonia\b/i,
    "Harmonia",
    "WFIU",
    "Music from the Middle Ages through the Baroque.",
  ],
  [
    /^Great Lakes Concerts$/i,
    "Great Lakes Concerts",
    "WKAR · Classical IPR · Blue Lake",
    "Recordings of Michigan orchestras and chamber ensembles.",
    "Regional",
  ],
  [
    /^The Interlochen Collection$/i,
    "The Interlochen Collection",
    "Classical IPR",
    "Performances from the Interlochen archives.",
    "Regional",
  ],
  [
    /^From the Top\b/i,
    "From the Top",
    "From the Top",
    "Performances and interviews with young classical musicians.",
  ],
  [
    /^Feminine Fusion/i,
    "Feminine Fusion",
    "WCNY",
    "Women who shape classical music.",
  ],
  [
    /^Concierto/i,
    "Concierto",
    "WDAV",
    "Classical music with a focus on Latin American and Spanish traditions.",
  ],
  [
    /^The Score\b/i,
    "The Score",
    "All Classical Radio",
    "Music composed for film.",
  ],
  [
    /^Early Music Now/i,
    "Early Music Now",
    "Early Music Now",
    "Medieval, Renaissance and Baroque music.",
  ],
  [
    /^(The )?Chamber Music Society of Lincoln Center/i,
    "Chamber Music Society of Lincoln Center",
    wfmt,
    "Chamber music from Lincoln Center.",
  ],
  [
    /^(Fiesta!|Fiesta:|Fiesta$)/i,
    "Fiesta",
    wfmt,
    "Latin American concert music.",
  ],
  [/^Saturday Cinema/i, "Saturday Cinema", apm, "A tour through film scores."],
  [
    /^Composer.?s? Datebook/i,
    "Composers Datebook",
    apm,
    "A short look at a date in music history.",
  ],
  [
    /^The New York Philharmonic This Week|^New York Philharmonic This Week/i,
    "New York Philharmonic This Week",
    wfmt,
    "Concert highlights from New York.",
    "National",
    "https://radionetwork.wfmt.com/programs/the-new-york-philharmonic-this-week/",
  ],
  [
    /^Collector.?s.?.? Corner/i,
    "Collectors’ Corner",
    wfmt,
    "Recordings chosen by Henry Fogel.",
  ],
];
const categories = [
  [
    "Orchestras",
    /symphon(y|ies)|orchestra|philharmonic|Great Lakes Concerts|new year.*vienna|MSU in Concert/i,
  ],
  [
    "Concerts",
    /concert|orchestra|symphon(y|ies)|philharmonic|live & local|performance today|from the top|New Year.*Vienna|Live from|Chamber Music Society|Maine Stage|The Interlochen Collection/i,
  ],
  ["Opera", /opera\b|met saturday/i],
  ["Chamber", /chamber|quartet|great lakes concerts/i],
  [
    "Early & Baroque",
    /baroque|early music|harmonia|millennium of music|bach hour|bach at noon/i,
  ],
  [
    "Sacred",
    /sacred|with heart (and|&) voice|music of faith|messiah|sing for joy|tabernacle choir/i,
  ],
  [
    "Contemporary",
    /innovations|new music|living classical|modern classical|new classical tracks|club mod/i,
  ],
  [
    "Interviews & commentary",
    /exploring music|interview|from the top|a tempo|performance today|face the music|composer.?s? datebook|cincinnati spotlight/i,
  ],
];
const specialty =
  /classical|classics?|orchestra|symphon|phil[h]?armonic|opera|chamber|choral|baroque|classics|concert|performance today|early music|harmonia|beethoven|bach|with heart|feminine fusion|concierto|pipedreams|WFMT|exploring music|guitar alive|millennium of music|collector.?s|the fugue|music of faith|^from the top|fiesta|music from st|music through the night|the interlochen collection|morning music|afternoon music|new year.*vienna|the score|music and the spoken word|UT concert hall|music in the making/i;
const exclusions =
  /jazz|^morning edition|folk|^news |politics|capitol pressroom|^what.s next|city club forum|^marketplace|^florida matters|^the 90-second naturalist|^all things considered|^bbc |^fresh air|^afterglow$|^heart[s]? of space|^high country celtic|^swing |^the retro cocktail hour|^radio deluxe|^the midnight special|^sing out|^world cafe|^the daily$/i;
export function relevant(s, t) {
  if (s.id === "wcnh" && /^NH News Recap$/i.test(t)) return false;
  if (s.id === "weta" && /^PBS News ?Hour/i.test(t)) return false;
  if (s.id === "wltr" && /^(On the Keys|Sonatas and Soundscapes)$/.test(t))
    return true;
  if (s.id === "wkcr" || s.id === "wvud") return origins[s.id].test(t);
  if (s.id === "wmpn" && /^Baroque Down Palace$/i.test(t)) return false;
  if (s.id === "wcri")
    return /^(Dinner Classics|All-Time Classics|Sunday Brunch|The Score with Edmund Stone|Living Classical with Tyler Kline|WCRI Saturday at the Symphony|Conducting Conversations with Mike Maino|WCRI Chamber Series)$/.test(
      t,
    );
  if (Array.isArray(stationCredits[s.id]?.[t])) return true;
  if (s.id === "wqxr" && /^(State of Affairs|Special Programming)/i.test(t))
    return false;
  // These slots may carry a municipal meeting in place of music.
  if (s.id === "kuac" && /or FNSB Borough Assembly Meeting/i.test(t))
    return false;
  if (s.id === "kstk" && /Assembly Meeting or/i.test(t)) return false;
  if (/^Classic Rock\b/i.test(t)) return false;
  return (
    !exclusions.test(t) &&
    (!s.mixed ||
      specialty.test(t) ||
      origins[s.id]?.test(t) ||
      shows.some((x) => x[0].test(t)))
  );
}
export function program(s, raw) {
  let label = raw
    .replace(/\s*\(HD[- ]?2\)/gi, "")
    .replaceAll("’", "'")
    .replace(/\s+/g, " ")
    .trim();
  if (s.id === "wsmr") label = label.split(/[;,]| \(Met Opera Season/)[0];
  let match = label.match(/^(.+?)\s+(?:with |w\/\s*)([\p{L} .,‘'’-]{3,54})$/iu);
  let host = match?.[2] || "",
    title = match?.[1] || label;
  if (s.id === "wcnh" && /^Peter Van de Graaff$/i.test(label)) {
    host = label;
    title = "Classical music";
  }
  if (label === "Living Classical") host = "Tyler Kline";
  if (
    /^(The Cleveland Orchestra|the Tabernacle Choir|the Rose Ensemble)$/i.test(
      host,
    )
  ) {
    title = label;
    host = "";
  }
  if (
    s.id === "wuol" &&
    /^(Matt Rogers|Daniel Gilliam|Laura Atkinson|Kiana Del|Colleen Wheelahan|Peter van de Graaff)$/.test(
      label,
    )
  ) {
    host = label;
    title = "Classical music";
  }
  if (
    s.id === "kqac" &&
    /^[A-Z]\w+ [A-Z]\w+$/.test(label) &&
    !/Concert|Brunch|Opera|Score|Music|Oregon|Club/.test(label)
  ) {
    host = label;
    title = "Classical music";
  }
  let origin = "Unknown",
    provider = "",
    confidence = "Unknown",
    format = "Unspecified",
    description = "",
    evidence = s.schedule,
    series = "";
  const known = shows.find((x) => x[0].test(label));
  if (known) {
    const [, name, network, summary, kind, credit] = known;
    if (credit) evidence = credit;
    origin = kind || "National";
    provider = network;
    description = summary;
    confidence = "Title match";
    series = name;
    if (name === "Great Lakes Concerts") {
      format = "Recorded";
      evidence = "https://www.wkar.org/show/great-lakes-concerts";
    }
    if (name === "Metropolitan Opera")
      evidence =
        "https://www.metopera.org/Support/Make-a-Gift/Support-the-Met-Broadcasts/";
    if (
      (name === "With Heart and Voice" && s.id === "wxxi") ||
      (name === "Harmonia" && s.id === "wfiu") ||
      (name === "Sunday Baroque" && s.id === "wshu") ||
      (name === "The Score" && s.id === "kqac")
    ) {
      origin = "Local";
      confidence = "Originating station";
    }
  } else if (/^(Classical Music with )?Peter van de Graaff$/i.test(label)) {
    provider = wfmt;
    origin = "National";
    confidence = "Likely · network presenter";
    description =
      "Likely Beethoven Network. The station credits the presenter only.";
    evidence = "https://radionetwork.wfmt.com/programs/beethoven-network/";
  }
  const credit = stationCredits[s.id]?.[label];
  if (Array.isArray(credit)) {
    [host, evidence, description] = credit;
    origin = "Local";
    provider = s.code;
    confidence = "Station program credit";
  }
  if (origins[s.id]?.test(label)) {
    origin = "Local";
    provider = s.code;
    confidence = "Station evidence";
    evidence = s.staff || s.schedule;
    if (s.id === "hpr2") {
      const credits = {
        "Classical Pacific": [
          "classical-pacific",
          "Sharene Taba",
          "A Hawaiʻi perspective on classical music, from early works to new compositions.",
        ],
        "Evening Concert": [
          "evening-concert",
          "",
          "Classical recordings and previews of concerts in Hawaiʻi.",
        ],
        "Howard's Day Off": [
          "howards-day-off",
          "Howard Dicus",
          "Howard Dicus explores themes through recordings from his own library.",
        ],
        "Sunday Brunch": [
          "sunday-brunch-with-gene-schiller",
          "Gene Schiller",
          "Sunday requests from Hawaiʻi Public Radio listeners.",
        ],
        "Morning Cafe/Morning Concert": [
          "morning-cafe-morning-concert",
          "Gene Schiller",
          "A themed morning program from Hawaiʻi Public Radio.",
        ],
      };
      const info = credits[title.replace("é", "e")];
      if (info) {
        evidence = "https://www.hawaiipublicradio.org/show/" + info[0];
        host = info[1];
        description = info[2];
      }
    }
    if (s.id === "wclv" && title === "Ovations") {
      evidence = "https://www.ideastream.org/show/ovations";
      description =
        "Recordings of performers who live and work in Northeast Ohio.";
    }
    if (s.id === "wclv" && /Cleveland Orchestra on the Radio/i.test(label)) {
      description = "Hear the Cleveland Orchestra in WCLV’s concert series.";
      evidence = "https://www.ideastream.org/wclv/cleveland-orchestra";
    }
    if (s.id === "wdpr" && title === "Live & Local") {
      format = "Recorded";
      description = "Recorded performances by ensembles in the Dayton area.";
      evidence = "https://www.discoverclassical.org/program.php?p=livelocal";
    }
    if (s.id === "wsmr") evidence = s.schedule;
  }
  if (
    !known &&
    /^(The )?(Chicago Symphony( Orchestra)?( Concert)?|New York Philharmonic( Orchestra| Concerts)?)$/i.test(
      label,
    ) &&
    !["wfmt", "wqxr"].includes(s.id)
  ) {
    origin = "National";
    provider = wfmt;
    confidence = "Likely · orchestra name only";
    const cs = /Chicago/.test(label);
    evidence =
      "https://radionetwork.wfmt.com/programs/" +
      (cs
        ? "chicago-symphony-orchestra-radio-broadcasts/"
        : "the-new-york-philharmonic-this-week/");
    description =
      "The station names the orchestra. The network series is a likely match, but the broadcast and episode aren’t confirmed.";
  }
  if (s.id === "wdav" && s.shows?.[raw]) {
    evidence = s.shows[raw];
    origin = "Local";
    provider = s.code;
    confidence = "Station program page";
  }
  if (s.id === "kvod" && label.startsWith("Beethoven Bash")) evidence = s.grid;
  if (s.id === "wabe" && /New Year.*Vienna/.test(label)) evidence = s.grid;
  if (s.id === "wabe" && label === "Saturday opera") {
    origin = "National";
    provider = "Metropolitan Opera / WFMT Radio Network";
    description =
      "WABE alternates the Metropolitan Opera and WFMT opera series by season. Performance lengths vary.";
    confidence = "Station schedule";
  }
  if (s.id === "wlrn" && label === "WLRN Classical HD2") {
    description = s.note;
    format = "Continuous";
  }
  if (s.id === "kcbx" && origin === "Local") {
    evidence = "https://www.kcbx.org/show/kcbx-in-concert";
    host = "Craig Russell and Lisa Nauful";
  }
  if (s.id === "kusc" && s.shows?.[raw]) {
    origin = "Regional";
    provider = "Classical California";
    evidence = s.shows[raw];
    confidence = "Published program schedule";
    description =
      "KUSC in Los Angeles and KDFC in San Francisco share this Classical California schedule. The guide lists it once.";
  }
  if (s.id === "ksjn" && /MN Orchestra/.test(title)) {
    origin = "Regional";
    provider = "Minnesota Public Radio";
    confidence = "Station schedule";
  }
  if (s.id === "wosa") {
    if (title === "The American Sound")
      evidence = "https://www.wosu.org/show/the-american-sound";
  }
  if (/Met Opera \//.test(label)) {
    origin = "Mixed";
    confidence = "Station schedule";
  }
  if (/^(automated|continuous music)$/i.test(label)) format = "Continuous";
  if (/live hosted|hosted live/i.test(label)) format = "Live host";
  if (/pre.?recorded/i.test(label)) format = "Recorded";
  const tags = categories.filter((x) => x[1].test(label)).map((x) => x[0]);
  if (s.id === "wcri" && label.startsWith("Conducting Conversations"))
    tags.push("Interviews & commentary");
  if (s.id === "kucv" && label === "The Verge") tags.push("Contemporary");
  if (s.id === "wipr" && label === "Allegro Driving Time")
    tags.push("Interviews & commentary");
  if (label === "Classical Connections" && s.id === "kpac")
    tags.push("Interviews & commentary");
  if (label === "Classics Live" && s.id === "kanu") tags.push("Concerts");
  if (!tags.length) tags.push("General");
  const key = series ? series.toLowerCase() : s.id + "-" + label.toLowerCase();
  return {
    key,
    title,
    host,
    origin,
    provider,
    confidence,
    format,
    description,
    tags,
    evidence,
    series,
  };
}
