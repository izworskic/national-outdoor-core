// Big Island swim beaches and the pure rules that rank them for one day.
// Each beach takes its coast's call from Big Island Beach Day; shelter, lifeguards and distance only
// order beaches inside the same call. Written as a plain list so it can grow into a full beach finder
// (each id is stable and can become its own page later).
// Lifeguard towers: Hawaii County Fire Department towers named in the Honolulu Star-Advertiser,
// Sept 12, 2026 (17 towers at 13 beach parks; staffing varies and some towers go unstaffed).
// Coordinates: Wikipedia and USGS names data where available; Carlsmith and Leleiwi are placed from
// the shoreline road and may be a few hundred meters off, so the map stops at zoom 13.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BigIslandBeaches = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const BEACHES = [
    { id: 'spencer', name: 'Spencer Beach Park', coast: 'kohala', area: 'South Kohala', lat: 20.0225, lon: -155.8223, shelter: 'sheltered', lifeguard: true, kids: true, sand: 'White sand', snorkel: 'spencer', note: 'One of the calmest beaches on the island, with shade, showers and camping.' },
    { id: 'kaunaoa', name: 'Kaunaʻoa (Mauna Kea Beach)', coast: 'kohala', area: 'South Kohala', lat: 20.0044, lon: -155.8250, shelter: 'partial', lifeguard: false, kids: false, sand: 'White sand', note: 'Long crescent of sand. Public parking is a small number of passes at the resort gate, so arrive early.' },
    { id: 'hapuna', name: 'Hāpuna Beach', coast: 'kohala', area: 'South Kohala', lat: 19.9929, lon: -155.8254, shelter: 'open', lifeguard: true, kids: false, sand: 'White sand', snorkel: 'hapuna', note: 'The island’s big sand beach. Winter shore break can knock people over even on calm-looking days.' },
    { id: 'waialea', name: 'Waiʻaleʻa Bay (Beach 69)', coast: 'kohala', area: 'South Kohala', lat: 19.9815, lon: -155.8273, shelter: 'partial', lifeguard: false, kids: false, sand: 'Sand with reef', snorkel: 'waialea', note: 'Shaded sandy cove with reef on both sides.' },
    { id: 'abay', name: 'ʻAnaehoʻomalu Bay (A-Bay)', coast: 'north-kona', area: 'Waikoloa', lat: 19.9133, lon: -155.8896, shelter: 'partial', lifeguard: false, kids: true, sand: 'Sand', snorkel: 'abay', note: 'Wide, gently sloping bay beside the Waikoloa resorts.' },
    { id: 'kua', name: 'Maniniʻōwali (Kua Bay)', coast: 'north-kona', area: 'North Kona', lat: 19.8077, lon: -156.0104, shelter: 'open', lifeguard: true, kids: false, sand: 'White sand', note: 'Clear turquoise water in summer. Winter swell brings strong shore break and the sand can wash away.' },
    { id: 'kamakahonu', name: 'Kamakahonu (Kailua Pier)', coast: 'kona', area: 'Kailua-Kona', lat: 19.6403, lon: -155.9963, shelter: 'sheltered', lifeguard: false, kids: true, sand: 'Small sand cove', snorkel: 'kamakahonu', note: 'Tiny protected cove in town. Watch for boats and swim events.' },
    { id: 'laaloa', name: 'Laʻaloa (Magic Sands)', coast: 'kona', area: 'Kailua-Kona', lat: 19.5939, lon: -155.9714, shelter: 'open', lifeguard: true, kids: false, sand: 'Sand that comes and goes', note: 'Bodyboard beach with a strong shore break. Storms wash the sand away several times a year.' },
    { id: 'kahaluu', name: 'Kahaluʻu Beach Park', coast: 'kona', area: 'Keauhou', lat: 19.5797, lon: -155.9675, shelter: 'sheltered', lifeguard: true, kids: true, sand: 'Sand and rock', snorkel: 'kahaluu', note: 'Shallow, protected bay full of turtles. Big surf can still pull water out of the bay.' },
    { id: 'hookena', name: 'Hoʻokena Beach Park', coast: 'kona', area: 'South Kona', lat: 19.3797, lon: -155.8988, shelter: 'open', lifeguard: false, kids: false, sand: 'Gray sand', snorkel: 'hookena', note: 'Quiet county beach with camping. Open to south and west swell.' },
    { id: 'punaluu', name: 'Punaluʻu Black Sand Beach', coast: 'south', area: 'Kaʻū', lat: 19.1360, lon: -155.5040, shelter: 'partial', lifeguard: true, kids: false, sand: 'Black sand', note: 'Turtles rest on the sand: stay 20 feet away. Rocky entry and very cold spring water near shore.' },
    { id: 'pohoiki', name: 'Isaac Hale Park (Pohoiki)', coast: 'puna', area: 'Puna', lat: 19.4575, lon: -154.8411, shelter: 'open', lifeguard: true, kids: false, sand: 'New black sand (2018)', note: 'Strong currents and big waves are common. Most visitors come for the warm geothermal ponds behind the beach.' },
    { id: 'onekahakaha', name: 'Onekahakaha Beach Park', coast: 'hilo', area: 'Hilo', lat: 19.7408, lon: -155.0414, shelter: 'sheltered', lifeguard: true, kids: true, sand: 'Sand-bottom pool', note: 'A rock wall makes a shallow, calm pool. Hilo’s best spot for small children.' },
    { id: 'carlsmith', name: 'Carlsmith Beach Park (Four Mile)', coast: 'hilo', area: 'Hilo', lat: 19.7333, lon: -155.0275, shelter: 'sheltered', lifeguard: true, kids: false, sand: 'Lawn and lava, no sand', note: 'Clear, cool spring-fed pools with turtles. Ladders into the water.' },
    { id: 'richardson', name: 'Richardson Ocean Park', coast: 'hilo', area: 'Hilo', lat: 19.7347, lon: -155.0136, shelter: 'partial', lifeguard: true, kids: false, sand: 'Small black sand beach', note: 'Black sand pocket beach and tide pools. Winter surf reaches it.' },
    { id: 'leleiwi', name: 'Leleiwi Beach Park', coast: 'hilo', area: 'Hilo', lat: 19.7350, lon: -155.0045, shelter: 'partial', lifeguard: true, kids: false, sand: 'Lava rock and pools', note: 'Lava-rock coves and pools, good on calm days.' }
  ];

  const BASES = [
    { id: 'waimea', name: 'Waimea', lat: 20.0204, lon: -155.6689 },
    { id: 'waikoloa', name: 'Waikoloa', lat: 19.9253, lon: -155.8815 },
    { id: 'kona', name: 'Kailua-Kona', lat: 19.6419, lon: -155.9962 },
    { id: 'keauhou', name: 'Keauhou', lat: 19.5730, lon: -155.9622 },
    { id: 'captaincook', name: 'Captain Cook', lat: 19.4890, lon: -155.9101 },
    { id: 'volcano', name: 'Volcano', lat: 19.4285, lon: -155.2386 },
    { id: 'pahoa', name: 'Pāhoa', lat: 19.4937, lon: -154.9461 },
    { id: 'hilo', name: 'Hilo', lat: 19.7071, lon: -155.0816 }
  ];

  const RANK = { CALM: 0, MODERATE: 1, CHECK: 2, ROUGH: 3, NO_DATA: 4 };
  const SHELTER = { sheltered: 0, partial: 1, open: 2 };
  const SHELTER_WORD = { sheltered: 'Sheltered', partial: 'Partly sheltered', open: 'Open to swell' };

  function miles(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 3958.8 * 2 * Math.asin(Math.sqrt(h));
  }

  /** What this beach's coast call means at this beach, in one line. */
  function beachSay(b, state) {
    if (state === 'ROUGH') return 'Stay out of the water today.';
    if (state === 'NO_DATA') return 'No forecast could be read for this coast.';
    if (state === 'CHECK') return 'The forecast and the model disagree. Look at the water first.';
    if (state === 'CALM') return b.shelter === 'open' ? 'Calm coast, but this beach is open: check the shore break.' : b.shelter === 'partial' ? 'Calm coast and a partly sheltered beach.' : 'Calm coast and a protected beach.';
    return b.shelter === 'sheltered' ? 'Mixed coast. This protected beach is the better bet on it.' : 'Mixed coast and an exposed beach. Ask the lifeguard or skip it.';
  }

  /**
   * Rank beaches for one day. day.coasts comes from the Beach Day API. With a base, beaches within the
   * same call are grouped in 15-mile bands so a protected beach a little farther away still comes first.
   * opts: { lifeguard, kids, snorkel, base } filters and the base to measure from.
   */
  function rankBeaches(day, opts = {}) {
    const byCoast = new Map((day?.coasts || []).map((c) => [c.id, c]));
    const base = BASES.find((x) => x.id === opts.base) || null;
    return BEACHES
      .filter((b) => (!opts.lifeguard || b.lifeguard) && (!opts.kids || b.kids) && (!opts.snorkel || b.snorkel))
      .map((b) => {
        const coast = byCoast.get(b.coast);
        const state = coast?.decision?.state || 'NO_DATA';
        return { ...b, state, coastName: coast?.name || '', say: beachSay(b, state), shelterWord: SHELTER_WORD[b.shelter], alerts: coast?.alerts || [], miles: base ? Math.round(miles(base, b)) : null };
      })
      .sort((a, b) => RANK[a.state] - RANK[b.state]
        || (base ? Math.floor(a.miles / 15) - Math.floor(b.miles / 15) : 0)
        || SHELTER[a.shelter] - SHELTER[b.shelter]
        || Number(b.lifeguard) - Number(a.lifeguard)
        || a.name.localeCompare(b.name));
  }

  /** The one-line answer for the top of the page. */
  function pickLine(ranked) {
    const top = ranked[0];
    if (!top) return { state: 'NO_DATA', text: 'No beach matches those filters.' };
    if (top.state === 'CALM') return { state: 'CALM', text: `${top.name} is your best swim beach.`, beach: top };
    if (top.state === 'MODERATE') return { state: 'MODERATE', text: `No coast is fully calm. ${top.name} is the best bet.`, beach: top };
    if (top.state === 'CHECK') return { state: 'CHECK', text: `Sources disagree. ${top.name} is worth a look.`, beach: top };
    if (top.state === 'ROUGH') return { state: 'ROUGH', text: 'Every coast is rough. Skip swimming today.', beach: top };
    return { state: 'NO_DATA', text: 'The surf could not be read for these beaches.', beach: top };
  }

  return { BEACHES, BASES, RANK, miles, beachSay, rankBeaches, pickLine };
});
