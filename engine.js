/* Jyotish Agent – calculation engine
   Planet positions: Astronomy Engine (MIT, github.com/cosinekitty/astronomy), accurate to ±1 arcminute.
   Everything else (ayanamsa, houses, nakshatra, dasha, yogas) is computed here. */
(function (global) {
  'use strict';
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const norm = x => ((x % 360) + 360) % 360;
  const sind = x => Math.sin(x * D2R), cosd = x => Math.cos(x * D2R), tand = x => Math.tan(x * D2R);

  const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const RASHI = ['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya','Tula','Vrishchika','Dhanu','Makara','Kumbha','Meena'];
  const SIGN_LORD = ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
  const ELEMENT = ['Fire','Earth','Air','Water'];
  const MODALITY = ['Cardinal','Fixed','Mutable'];
  const NAKSHATRAS = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
  const DASHA_ORDER = ['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'];
  const DASHA_YEARS = {Ketu:7,Venus:20,Sun:6,Moon:10,Mars:7,Rahu:18,Jupiter:16,Saturn:19,Mercury:17};
  const TITHIS = ['Pratipada','Dwitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi'];
  const YOGAS = ['Vishkambha','Priti','Ayushman','Saubhagya','Shobhana','Atiganda','Sukarma','Dhriti','Shula','Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyana','Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Indra','Vaidhriti'];
  const VARA = ['Ravivara (Sun)','Somavara (Moon)','Mangalavara (Mars)','Budhavara (Mercury)','Guruvara (Jupiter)','Shukravara (Venus)','Shanivara (Saturn)'];

  // Vedic dignities (sign index)
  const EXALT = {Sun:0,Moon:1,Mars:9,Mercury:5,Jupiter:3,Venus:11,Saturn:6,Rahu:1,Ketu:7};
  const OWN = {Sun:[4],Moon:[3],Mars:[0,7],Mercury:[2,5],Jupiter:[8,11],Venus:[1,6],Saturn:[9,10]};

  const VEDIC_BODIES = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
  const WESTERN_BODIES = ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto','Rahu'];

  function julianCenturies(date) { return (date.getTime() / 86400000 + 2440587.5 - 2451545.0) / 36525; }

  // Lahiri (Chitrapaksha) ayanamsa: Swiss Ephemeris epoch value + general precession in longitude (IAU 2006).
  function ayanamsaLahiri(date) {
    const T = julianCenturies(date), T0 = (2435553.5 - 2451545.0) / 36525;
    const pA = t => 5028.796195 * t + 1.1054348 * t * t + 0.00007964 * t * t * t;
    return 23.245524743 + (pA(T) - pA(T0)) / 3600;
  }
  function meanObliquity(date) {
    const T = julianCenturies(date);
    return 23.439291111 - (46.8150 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600;
  }
  // Lunar node (Meeus ch. 47); true node adds the main periodic terms.
  function lunarNode(date, trueNode) {
    const T = julianCenturies(date);
    let om = 125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + T * T * T / 467441;
    if (trueNode) {
      const Dm = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T,
            Mp = 134.9633964 + 477198.8675055 * T, F = 93.2720950 + 483202.0175233 * T;
      om += -1.4979 * sind(2 * (Dm - F)) - 0.1500 * sind(M) - 0.1226 * sind(2 * Dm) + 0.1176 * sind(2 * F) - 0.0801 * sind(2 * (F - Mp));
    }
    return norm(om);
  }

  function tropicalLon(body, date, trueNode) {
    const A = global.Astronomy;
    if (body === 'Sun') return A.SunPosition(date).elon;
    if (body === 'Moon') return A.EclipticGeoMoon(date).lon;
    if (body === 'Rahu') return lunarNode(date, trueNode);
    if (body === 'Ketu') return norm(lunarNode(date, trueNode) + 180);
    return A.Ecliptic(A.GeoVector(body, date, true)).elon;
  }

  function angles(date, lat, lon) {
    const ramc = norm(global.Astronomy.SiderealTime(date) * 15 + lon);
    const eps = meanObliquity(date);
    const asc = norm(Math.atan2(cosd(ramc), -(sind(ramc) * cosd(eps) + tand(lat) * sind(eps))) * R2D);
    const mc = norm(Math.atan2(sind(ramc), cosd(ramc) * cosd(eps)) * R2D);
    return { asc, mc, ramc, eps };
  }

  // Local wall-clock time in an IANA zone -> UTC Date (handles historical offsets such as India's 1942–45 war time).
  function tzOffsetMinutes(utcMs, tz) {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const p = {}; f.formatToParts(new Date(utcMs)).forEach(x => p[x.type] = x.value);
    const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return Math.round((asUTC - utcMs) / 60000);
  }
  function localToUTC(y, mo, d, h, mi, tz) {
    const guess = Date.UTC(y, mo - 1, d, h, mi);
    if (typeof tz === 'number') return { date: new Date(guess - tz * 60000), offset: tz };
    let off = tzOffsetMinutes(guess, tz);
    off = tzOffsetMinutes(guess - off * 60000, tz);
    return { date: new Date(guess - off * 60000), offset: off };
  }

  function signOf(lon) { return Math.floor(norm(lon) / 30); }
  function fmtDeg(lon) {
    const inSign = norm(lon) % 30; let d = Math.floor(inSign), m = Math.round((inSign - d) * 60);
    if (m === 60) { d += 1; m = 0; }
    return d + '°' + String(m).padStart(2, '0') + '′';
  }
  function nakshatraOf(lon) {
    const span = 360 / 27, i = Math.floor(norm(lon) / span), frac = (norm(lon) - i * span) / span;
    return { index: i, name: NAKSHATRAS[i], pada: Math.floor(frac * 4) + 1, lord: DASHA_ORDER[i % 9], frac };
  }
  function dignity(body, sign) {
    if (EXALT[body] === sign) return 'Exalted';
    if (EXALT[body] !== undefined && (EXALT[body] + 6) % 12 === sign) return 'Debilitated';
    if (OWN[body] && OWN[body].includes(sign)) return 'Own sign';
    return '';
  }

  function houseCusps(system, asc, mc) {
    if (system === 'whole') return Array.from({ length: 12 }, (_, i) => (signOf(asc) + i) * 30 % 360);
    if (system === 'equal') return Array.from({ length: 12 }, (_, i) => norm(asc + 30 * i));
    // Porphyry: trisect each quadrant
    const ic = norm(mc + 180), dsc = norm(asc + 180), c = new Array(12);
    const q = (a, b) => norm(b - a);
    c[0] = asc; c[3] = ic; c[6] = dsc; c[9] = mc;
    [[0, 3], [3, 6], [6, 9], [9, 12]].forEach(([s, e]) => {
      const span = q(c[s], c[e % 12]); c[s + 1] = norm(c[s] + span / 3); c[s + 2] = norm(c[s] + 2 * span / 3);
    });
    return c;
  }
  function houseOf(lon, cusps) {
    for (let i = 0; i < 12; i++) {
      const a = cusps[i], b = cusps[(i + 1) % 12];
      if (norm(lon - a) < norm(b - a)) return i + 1;
    }
    return 1;
  }

  function vimshottari(moonSid, birth) {
    const nk = nakshatraOf(moonSid), YEAR = 365.25 * 86400000;
    const startIdx = DASHA_ORDER.indexOf(nk.lord);
    let t = birth.getTime() - nk.frac * DASHA_YEARS[nk.lord] * YEAR;
    const list = [];
    for (let k = 0; k < 18; k++) {
      const lord = DASHA_ORDER[(startIdx + k) % 9], len = DASHA_YEARS[lord] * YEAR, sub = [];
      let s = t;
      for (let j = 0; j < 9; j++) {
        const sl = DASHA_ORDER[(startIdx + k + j) % 9], sLen = len * DASHA_YEARS[sl] / 120;
        sub.push({ lord: sl, start: new Date(s), end: new Date(s + sLen) }); s += sLen;
      }
      list.push({ lord, start: new Date(t), end: new Date(t + len), sub });
      t += len;
      if (t > birth.getTime() + 120 * YEAR) break;
    }
    return list;
  }
  function currentDasha(dashas, when) {
    const t = when.getTime();
    const md = dashas.find(d => d.start <= t && d.end > t); if (!md) return null;
    const ad = md.sub.find(d => d.start <= t && d.end > t);
    return { md, ad };
  }

  const ASPECTS = [['Conjunction', 0, 8], ['Sextile', 60, 5], ['Square', 90, 7], ['Trine', 120, 7], ['Opposition', 180, 8]];
  function aspects(planets) {
    const out = [], ps = planets.filter(p => p.name !== 'Ketu');
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const d = Math.abs(((ps[i].trop - ps[j].trop + 540) % 360) - 180);
      for (const [n, a, orb] of ASPECTS) {
        const o = Math.abs(d - a);
        if (o <= orb) out.push({ a: ps[i].name, b: ps[j].name, type: n, orb: o });
      }
    }
    return out.sort((x, y) => x.orb - y.orb);
  }

  function snapshot(date, opts) {
    const ayan = ayanamsaLahiri(date), names = opts.mode === 'vedic' ? VEDIC_BODIES : WESTERN_BODIES;
    return names.map(name => {
      const trop = tropicalLon(name, date, opts.trueNode);
      let retro = name === 'Rahu' || name === 'Ketu';
      if (!retro && name !== 'Sun' && name !== 'Moon') {
        const a = tropicalLon(name, new Date(date.getTime() - 43200000)), b = tropicalLon(name, new Date(date.getTime() + 43200000));
        retro = norm(b - a + 180) - 180 < 0;
      }
      const lon = opts.mode === 'vedic' ? norm(trop - ayan) : trop;
      return { name, trop, lon, sign: signOf(lon), retro };
    });
  }

  function computeChart(input) {
    const opts = Object.assign({ mode: 'vedic', houses: 'whole', trueNode: true }, input.opts || {});
    const { date, offset } = localToUTC(input.y, input.mo, input.d, input.h, input.mi, input.tz);
    const ang = angles(date, input.lat, input.lon), ayan = ayanamsaLahiri(date);
    const shift = opts.mode === 'vedic' ? ayan : 0;
    const hasLagna = input.hasLagna !== false;
    let asc = norm(ang.asc - shift), mc = norm(ang.mc - shift);
    if (!hasLagna) { // no birth time/place: Chandra lagna (Vedic) or solar chart (Western)
      const ref = opts.mode === 'vedic' ? norm(tropicalLon('Moon', date) - ayan) : tropicalLon('Sun', date);
      asc = signOf(ref) * 30; mc = norm(asc + 270);
    }
    const cusps = houseCusps(opts.mode === 'vedic' || !hasLagna ? 'whole' : opts.houses, asc, mc);
    const planets = snapshot(date, opts).map(p => Object.assign(p, {
      house: houseOf(p.lon, cusps), deg: fmtDeg(p.lon), nak: nakshatraOf(norm(p.trop - ayan)),
      dignity: opts.mode === 'vedic' ? dignity(p.name, p.sign) : '',
      navamsa: Math.floor(norm(p.trop - ayan) / (30 / 9)) % 12
    }));
    const sun = planets.find(p => p.name === 'Sun'), moon = planets.find(p => p.name === 'Moon');
    const moonSid = norm(moon.trop - ayan), sunSid = norm(sun.trop - ayan);
    const elong = norm(moon.trop - sun.trop), tIdx = Math.floor(elong / 12);
    const panchang = {
      tithi: (tIdx < 15 ? 'Shukla ' : 'Krishna ') + (tIdx % 15 === 14 ? (tIdx < 15 ? 'Purnima' : 'Amavasya') : TITHIS[tIdx % 15]),
      paksha: tIdx < 15 ? 'Shukla (waxing)' : 'Krishna (waning)',
      yoga: YOGAS[Math.floor(norm(moonSid + sunSid) / (360 / 27))],
      vara: VARA[new Date(date.getTime() + offset * 60000).getUTCDay()],
      moonPhasePct: Math.round((1 - cosd(elong)) * 50)
    };
    const dashas = vimshottari(moonSid, date);
    const mars = planets.find(p => p.name === 'Mars');
    const ascSign = signOf(asc), moonSign = signOf(moonSid);
    const fromSign = (s, ref) => (s - ref + 12) % 12 + 1;
    const manglikH = [1, 2, 4, 7, 8, 12];
    // Moon moves ~13° a day: when the time is unknown, report the range of the day.
    let moonRange = null;
    if (input.noTime) {
      const t0 = localToUTC(input.y, input.mo, input.d, 0, 0, input.tz).date, t1 = new Date(t0.getTime() + 86399000);
      const m0 = norm(tropicalLon('Moon', t0) - ayanamsaLahiri(t0)), m1 = norm(tropicalLon('Moon', t1) - ayanamsaLahiri(t1));
      moonRange = { start: nakshatraOf(m0), end: nakshatraOf(m1), signStart: signOf(m0), signEnd: signOf(m1) };
    }
    const chart = {
      hasLagna, moonRange, input, opts, utc: date, offset, ayanamsa: ayan, asc, mc, ascSign, cusps, planets, panchang, dashas,
      moonNak: nakshatraOf(moonSid), moonSign, sunSignTropical: signOf(sun.trop),
      manglik: { fromLagna: manglikH.includes(fromSign(signOf(norm(mars.trop - ayan)), signOf(norm(ang.asc - ayan)))),
                 fromMoon: manglikH.includes(fromSign(signOf(norm(mars.trop - ayan)), moonSign)) },
      aspects: aspects(planets)
    };
    return chart;
  }

  // Gochar (transits) relative to the natal Moon sign, using sidereal positions for "now".
  const GOOD_FROM_MOON = { Sun: [3, 6, 10, 11], Moon: [1, 3, 6, 7, 10, 11], Mars: [3, 6, 11], Mercury: [2, 4, 6, 8, 10, 11],
    Jupiter: [2, 5, 7, 9, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12], Saturn: [3, 6, 11], Rahu: [3, 6, 11], Ketu: [3, 6, 11] };
  function transits(chart, when) {
    const now = snapshot(when, { mode: 'vedic', trueNode: chart.opts.trueNode });
    return now.map(p => {
      const h = (p.sign - chart.moonSign + 12) % 12 + 1;
      return Object.assign(p, { deg: fmtDeg(p.lon), fromMoon: h, favourable: GOOD_FROM_MOON[p.name].includes(h),
        nak: nakshatraOf(p.lon) });
    });
  }

  global.AstroEngine = { computeChart, transits, currentDasha, ayanamsaLahiri, angles, localToUTC, lunarNode,
    SIGNS, RASHI, SIGN_LORD, ELEMENT, MODALITY, NAKSHATRAS, DASHA_YEARS, signOf, fmtDeg, norm, nakshatraOf };
})(typeof window !== 'undefined' ? window : globalThis);
