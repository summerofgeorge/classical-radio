// US Census Bureau, Regions and Divisions of the United States
// https://www2.census.gov/geo/pdfs/maps-data/maps/reference/us_regdiv.pdf
export const regions = {
  Northeast: {
    "New England": "CT ME MA NH RI VT",
    "Middle Atlantic": "NJ NY PA",
  },
  Midwest: {
    "East North Central": "IL IN MI OH WI",
    "West North Central": "IA KS MN MO NE ND SD",
  },
  South: {
    "South Atlantic": "DE DC FL GA MD NC SC VA WV",
    "East South Central": "AL KY MS TN",
    "West South Central": "AR LA OK TX",
  },
  West: {
    Mountain: "AZ CO ID MT NV NM UT WY",
    Pacific: "AK CA HI OR WA",
  },
};
export const geography = new Map();
export const parentRegion = new Map();
for (const [region, divisions] of Object.entries(regions))
  for (const [division, codes] of Object.entries(divisions)) {
    parentRegion.set(division, region);
    for (const state of codes.split(" ")) {
      if (geography.has(state)) throw Error("Duplicate state " + state);
      geography.set(state, { region, division });
    }
  }

// Preserve shared links and saved preferences from the original guide.
export function normalizeLocation(f) {
  if (f.region === "Great Lakes")
    f.q = [f.q, "Great Lakes"].filter(Boolean).join(" ");
  if (f.region === "Caribbean") f.state ||= "PR";
  if (f.region === "Pacific Islands") f.state ||= "GU";
  if (!Object.hasOwn(regions, f.region)) delete f.region;
  if (!parentRegion.has(f.division)) delete f.division;
  if (f.division) f.region = parentRegion.get(f.division);
  if (f.state) {
    const location = geography.get(f.state);
    if (f.division && f.division !== location?.division) delete f.division;
    if (f.region && f.region !== location?.region) delete f.region;
  }
}
