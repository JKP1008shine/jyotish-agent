{
'use strict';
const E = window.AstroEngine, KB = window.KB, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AB = { Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke', Uranus: 'Ur', Neptune: 'Ne', Pluto: 'Pl' };
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const fmtDate = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const LOCAL_TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'; } catch (e) { return 'Asia/Kolkata'; } })();
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

let chart = null, view = 'rasi', isSample = true;

/* ---------- input ---------- */
function parseTz(v) {
  v = (v || '').trim(); if (!v) return LOCAL_TZ;
  const m = v.match(/^(?:UTC|GMT)?\s*([+-])(\d{1,2})(?::?(\d{2}))?$/i);
  if (m) return (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0));
  try { new Intl.DateTimeFormat('en', { timeZone: v }); return v; } catch (e) { throw new Error('Unknown time zone "' + v + '". Use a name like Asia/Kolkata or an offset like +5:30.'); }
}
function readForm() {
  const name = $('name').value.trim(), date = $('date').value, time = $('time').value;
  if (!name) throw new Error('Please enter a name.');
  if (!date) throw new Error('Please enter the date of birth.');
  const [y, mo, d] = date.split('-').map(Number);
  const hasPlace = $('lat').value !== '' && $('lon').value !== '';
  const [h, mi] = time ? time.split(':').map(Number) : [12, 0];
  return { name, y, mo, d, h, mi, noTime: !time, noPlace: !hasPlace, hasLagna: !!time && hasPlace,
    place: $('place').value.trim(), tzRaw: $('tz').value.trim(), tz: parseTz($('tz').value),
    lat: hasPlace ? +$('lat').value : 0, lon: hasPlace ? +$('lon').value : 0,
    opts: { mode: $('mode').value, houses: $('houses').value, trueNode: $('node').value === 'true' } };
}
function fillForm(p) {
  $('name').value = p.name || ''; $('date').value = `${p.y}-${String(p.mo).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
  $('time').value = p.noTime ? '' : `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}`;
  $('place').value = p.place || ''; $('lat').value = p.noPlace ? '' : p.lat; $('lon').value = p.noPlace ? '' : p.lon; $('tz').value = p.tzRaw || '';
  $('mode').value = p.opts.mode; $('houses').value = p.opts.houses; $('node').value = p.opts.trueNode ? 'true' : 'mean';
  $('placeinfo').textContent = p.noPlace ? '' : `${(+p.lat).toFixed(4)}°, ${(+p.lon).toFixed(4)}° · ${p.tzRaw || LOCAL_TZ}`;
}

/* ---------- place search: OpenStreetMap Nominatim + GeoNames (Open-Meteo), exact time zone from coordinates ---------- */
let searchTimer, searchSeq = 0;
const placeStatus = t => $('placeinfo').textContent = t;
async function tzFor(lat, lon) { // IANA zone for any coordinate, so historical offsets are exact
  try { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=auto&forecast_days=1`); const j = await r.json(); if (j.timezone && j.timezone !== 'GMT') return j.timezone; } catch (e) {}
  return null;
}
async function choosePlace(c) {
  $('placeList').hidden = true; $('place').value = c.label; $('lat').value = c.lat.toFixed(5); $('lon').value = c.lon.toFixed(5);
  let tz = c.tz; if (!tz) { placeStatus('Finding the time zone…'); tz = await tzFor(c.lat, c.lon); }
  $('tz').value = tz || '';
  placeStatus(`${c.lat.toFixed(4)}°, ${c.lon.toFixed(4)}° · ${tz || 'time zone not found – set it under Advanced options'}${c.src ? ' · ' + c.src : ''}`);
}
function showPlaces(list, note) {
  const ul = $('placeList'); ul.innerHTML = ''; ul.hidden = !list.length && !note;
  list.slice(0, 10).forEach(c => { const li = document.createElement('li'), bt = document.createElement('button'); bt.type = 'button'; bt.textContent = c.label; const sm = document.createElement('div'); sm.className = 'small muted'; sm.textContent = `${c.kind ? c.kind + ' · ' : ''}${c.lat.toFixed(3)}, ${c.lon.toFixed(3)}`; bt.appendChild(sm); bt.onclick = () => choosePlace(c); li.appendChild(bt); ul.appendChild(li); });
  if (note) { const li = document.createElement('li'); li.className = 'small muted'; li.style.padding = '8px 12px'; li.textContent = note; ul.appendChild(li); }
}
async function searchNominatim(q) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&accept-language=en&q=' + encodeURIComponent(q));
  return (await r.json()).filter(x => /place|boundary/.test(x.category) || /city|town|village|hamlet|suburb|municipality|administrative/.test(x.addresstype)).map(x => {
    const a = x.address || {}, name = a.city || a.town || a.village || a.hamlet || a.suburb || a.municipality || x.name;
    return { label: [name, a.state_district || a.county, a.state, a.country].filter((v, i, arr) => v && arr.indexOf(v) === i).join(', '), lat: +x.lat, lon: +x.lon, kind: x.addresstype, src: 'OpenStreetMap' };
  });
}
async function searchGeoNames(q) {
  const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&name=' + encodeURIComponent(q.split(',')[0]));
  return ((await r.json()).results || []).map(x => ({ label: [x.name, x.admin2, x.admin1, x.country].filter((v, i, arr) => v && arr.indexOf(v) === i).join(', '), lat: x.latitude, lon: x.longitude, tz: x.timezone, kind: x.population ? 'pop. ' + x.population.toLocaleString('en-IN') : '', src: 'GeoNames' }));
}
async function searchPlaces(q) {
  const res = await Promise.allSettled([searchNominatim(q), searchGeoNames(q)]), out = [];
  res.forEach(r => r.status === 'fulfilled' && r.value.forEach(c => { if (!out.some(o => Math.abs(o.lat - c.lat) < 0.03 && Math.abs(o.lon - c.lon) < 0.03)) out.push(c); }));
  return { list: out, offline: res.every(r => r.status === 'rejected') };
}
const localCities = q => KB.cities.filter(c => c[0].toLowerCase().includes(q)).map(c => ({ label: c[0], lat: c[1], lon: c[2], tz: c[3], src: 'built-in list' }));
$('place').addEventListener('input', () => {
  const q = $('place').value.trim(), ql = q.toLowerCase(), seq = ++searchSeq;
  $('lat').value = $('lon').value = $('tz').value = ''; placeStatus('');
  if (!q) { showPlaces([]); return; }
  const local = localCities(ql); showPlaces(local, q.length >= 3 ? 'Searching every town and village…' : '');
  clearTimeout(searchTimer); if (q.length < 3) return;
  searchTimer = setTimeout(async () => { // ≤1 request/second, as Nominatim's usage policy asks
    const { list, offline } = await searchPlaces(q); if (seq !== searchSeq) return;
    const merged = list.concat(local.filter(l => !list.some(o => Math.abs(o.lat - l.lat) < 0.05 && Math.abs(o.lon - l.lon) < 0.05)));
    showPlaces(merged, offline ? 'Online search unavailable – showing built-in cities. You can enter coordinates under Advanced options.' : merged.length ? 'Add the district or state to narrow it down.' : 'No match – check the spelling or add the state, e.g. “Bhatad, Himachal Pradesh”.');
  }, 700);
});
// If a place was typed but not picked, resolve the best match before casting.
async function ensurePlace() {
  const q = $('place').value.trim();
  if (!q || ($('lat').value && $('lon').value)) return;
  placeStatus('Looking up ' + q + '…');
  const { list } = await searchPlaces(q), best = list[0] || localCities(q.toLowerCase())[0];
  if (!best) throw new Error('Could not find "' + q + '". Pick a place from the list, or clear the field.');
  await choosePlace(best);
}

/* ---------- drawing ---------- */
const NI = [[200, 105], [100, 45], [45, 100], [100, 200], [45, 300], [100, 355], [200, 295], [300, 355], [355, 300], [300, 200], [355, 100], [300, 45]];
const NI_SIGN = [[200, 175], [100, 82], [82, 100], [175, 200], [82, 300], [100, 318], [200, 225], [300, 318], [318, 300], [225, 200], [318, 100], [300, 82]];
function northIndian(firstSign, byHouse, title) {
  let s = `<svg viewBox="0 0 400 400" role="img" aria-label="${esc(title)}"><rect x="4" y="4" width="392" height="392" fill="var(--soft)" stroke="var(--red)" stroke-width="3"/>
  <path d="M4 4L396 396M396 4L4 396M200 4L396 200L200 396L4 200Z" fill="none" stroke="var(--red)" stroke-width="2"/>`;
  for (let h = 0; h < 12; h++) {
    const sign = (firstSign + h) % 12, [sx, sy] = NI_SIGN[h], [cx, cy] = NI[h], items = byHouse[h] || [];
    s += `<text x="${sx}" y="${sy}" text-anchor="middle" dominant-baseline="middle" font-size="13" fill="var(--gold)" font-weight="700">${sign + 1}</text>`;
    const rows = []; for (let i = 0; i < items.length; i += 3) rows.push(items.slice(i, i + 3));
    rows.forEach((r, i) => s += `<text x="${cx}" y="${cy + (i - (rows.length - 1) / 2) * 17}" text-anchor="middle" dominant-baseline="middle" font-size="${h === 0 || h % 3 === 0 ? 15 : 13}" fill="var(--ink)" font-weight="600">${r.join(' ')}</text>`);
  }
  return s + '</svg>';
}
function wheel(c) {
  const cx = 200, cy = 200, R = 190, r1 = 160, r2 = 120, toXY = (lon, rad) => { const a = (180 + lon - c.asc) * Math.PI / 180; return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)]; };
  let s = `<svg viewBox="0 0 400 400" role="img" aria-label="Western chart wheel"><circle cx="200" cy="200" r="${R}" fill="var(--soft)" stroke="var(--red)" stroke-width="3"/><circle cx="200" cy="200" r="${r1}" fill="none" stroke="var(--red)"/><circle cx="200" cy="200" r="${r2 - 30}" fill="var(--panel)" stroke="var(--line)"/>`;
  for (let i = 0; i < 12; i++) {
    const [x1, y1] = toXY(i * 30, r1), [x2, y2] = toXY(i * 30, R), [tx, ty] = toXY(i * 30 + 15, (R + r1) / 2);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--red)"/><text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="middle" font-size="12" fill="var(--ink)">${E.SIGNS[i].slice(0, 3)}</text>`;
  }
  c.cusps.forEach((cu, i) => { const [x1, y1] = toXY(cu, r2 - 30), [x2, y2] = toXY(cu, r1); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--line)" stroke-width="${i % 3 ? 1 : 2.5}"/>`; const [hx, hy] = toXY(cu + 6, r2 - 18); s += `<text x="${hx}" y="${hy}" font-size="10" text-anchor="middle" dominant-baseline="middle" fill="var(--muted)">${i + 1}</text>`; });
  c.aspects.filter(a => a.type !== 'Conjunction' && a.orb < 5).forEach(a => {
    const pa = c.planets.find(p => p.name === a.a), pb = c.planets.find(p => p.name === a.b), [x1, y1] = toXY(pa.lon, r2 - 30), [x2, y2] = toXY(pb.lon, r2 - 30);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${/Square|Opposition/.test(a.type) ? 'var(--red)' : 'var(--good)'}" stroke-opacity=".45"/>`;
  });
  const ps = [...c.planets].sort((a, b) => E.norm(a.lon - c.asc) - E.norm(b.lon - c.asc)); let last = -99;
  ps.forEach(p => { let pos = E.norm(p.lon - c.asc); if (pos - last < 9) pos = last + 9; last = pos; const [x, y] = toXY(c.asc + pos, r2 + 10); s += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="700" fill="var(--ink)">${AB[p.name]}${p.retro && p.name !== 'Rahu' ? '℞' : ''}</text>`; });
  if (c.hasLagna) { const [ax, ay] = toXY(c.asc, R + 2); s += `<text x="${ax + 2}" y="${ay - 6}" font-size="11" fill="var(--red)" font-weight="700">ASC</text>`; }
  return s + '</svg>';
}

/* ---------- render ---------- */
const sid = p => E.norm(p.trop - chart.ayanamsa), sidSign = p => E.signOf(sid(p));
const lagnaLabel = () => chart.hasLagna ? 'Ascendant' : (chart.opts.mode === 'vedic' ? 'Chandra lagna' : 'Sun sign (solar chart)');
function drawChart() {
  const c = chart, box = $('chart');
  if (view === 'wheel') { box.innerHTML = wheel(c); return; }
  const by = {};
  if (view === 'rasi') {
    const first = c.opts.mode === 'vedic' ? c.ascSign : E.signOf(c.asc);
    c.planets.forEach(p => { const h = (p.sign - first + 12) % 12; (by[h] = by[h] || []).push(AB[p.name] + (p.retro && !/Rahu|Ketu/.test(p.name) ? '℞' : '')); });
    if (c.hasLagna) (by[0] = by[0] || []).unshift('As');
    box.innerHTML = northIndian(first, by, 'Rasi chart');
  } else {
    const ref = c.hasLagna ? Math.floor(E.norm(c.opts.mode === 'vedic' ? c.asc : c.asc - c.ayanamsa) / (30 / 9)) % 12 : c.planets.find(p => p.name === 'Moon').navamsa;
    c.planets.filter(p => AB[p.name] && !/Uranus|Neptune|Pluto/.test(p.name)).forEach(p => { const h = (p.navamsa - ref + 12) % 12; (by[h] = by[h] || []).push(AB[p.name]); });
    if (c.hasLagna) (by[0] = by[0] || []).unshift('As');
    box.innerHTML = northIndian(ref, by, 'Navamsa chart');
  }
}
function render() {
  const c = chart, i = c.input, moon = c.planets.find(p => p.name === 'Moon'), sun = c.planets.find(p => p.name === 'Sun');
  $('chartTitle').textContent = (i.name ? i.name + "'s " : '') + (c.opts.mode === 'vedic' ? 'kundli' : 'birth chart');
  $('sampleNote').hidden = !isSample;
  drawChart();
  const facts = [
    [lagnaLabel(), c.hasLagna ? `${E.SIGNS[E.signOf(c.asc)]} ${E.fmtDeg(c.asc)}` : E.SIGNS[E.signOf(c.asc)]],
    ['Moon sign (Rashi)', `${E.RASHI[c.moonSign]} / ${E.SIGNS[c.moonSign]}`],
    ['Nakshatra', `${c.moonNak.name}, pada ${c.moonNak.pada}`],
    ['Western Sun sign', E.SIGNS[c.sunSignTropical]]
  ];
  if (c.opts.mode === 'vedic') facts.push(['Ayanamsa', E.fmtDeg(c.ayanamsa).replace('°', '° ') + ' (Lahiri, ' + c.ayanamsa.toFixed(2) + '°)']);
  $('facts').innerHTML = facts.map(([k, v]) => `<span>${esc(k)}: <b>${esc(v)}</b></span>`).join('') +
    (i.noTime || i.noPlace ? `<span class="small muted" style="flex-basis:100%">${i.noTime ? 'Birth time unknown – positions for 12:00 noon. ' : ''}${i.noPlace ? 'Birth place unknown – no ascendant. ' : ''}${c.moonRange && c.moonRange.start.index !== c.moonRange.end.index ? `The Moon moved from ${c.moonRange.start.name} to ${c.moonRange.end.name} that day, so the nakshatra depends on the time.` : ''}</span>` : '');

  $('planets').innerHTML = `<table class="stack"><thead><tr><th>Planet</th><th>Sign</th><th>Degree</th><th>House</th><th>Nakshatra</th><th>Notes</th></tr></thead><tbody>${c.planets.map(p =>
    `<tr><td>${p.name}</td><td>${E.SIGNS[p.sign]}</td><td class="num">${p.deg}</td><td class="num">${p.house}</td><td>${p.nak.name} ${p.nak.pada}</td><td>${[p.retro && !/Rahu|Ketu/.test(p.name) ? 'Retrograde' : '', p.dignity].filter(Boolean).map(x => `<span class="pill">${x}</span>`).join(' ')}</td></tr>`).join('')}</tbody></table>
    <p class="small muted">Houses: ${c.hasLagna ? (c.opts.mode === 'vedic' ? 'whole sign from the ascendant' : c.opts.houses) : 'whole sign from the ' + lagnaLabel().toLowerCase()}.</p>`;

  const pc = c.panchang;
  $('panchang').innerHTML = `<table class="stack"><tbody>${[['Vara (weekday)', pc.vara], ['Tithi', pc.tithi], ['Paksha', pc.paksha], ['Nakshatra', `${c.moonNak.name} (lord ${c.moonNak.lord})`], ['Yoga', pc.yoga], ['Moon illuminated', pc.moonPhasePct + '%']].map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
  $('yogas').innerHTML = '<ul style="padding-left:18px;margin:0">' + findYogas().map(y => `<li><b>${y[0]}</b> – ${y[1]}</li>`).join('') + '</ul>';

  const cur = E.currentDasha(c.dashas, new Date()), total = c.dashas.slice(0, 9), span = total[8].end - total[0].start;
  const tint = { Ketu: '#d9c6b8', Venus: '#f7d6e0', Sun: '#ffc98a', Moon: '#e9eef5', Mars: '#ff9e8f', Rahu: '#b9c4cc', Jupiter: '#ffe07a', Saturn: '#9fb3c8', Mercury: '#a8e0b8' };
  $('dasha').innerHTML = `<div class="dasha" aria-hidden="true">${total.map(d => `<div style="width:${(d.end - d.start) / span * 100}%;background:${tint[d.lord]}" class="${cur && cur.md === d ? 'now' : ''}" title="${d.lord}">${d.lord.slice(0, 2)}</div>`).join('')}</div>
    <p>${cur ? `Now running: <b>${cur.md.lord} mahadasha</b> (${fmtDate(cur.md.start)} – ${fmtDate(cur.md.end)}), <b>${cur.ad.lord} antardasha</b> until ${fmtDate(cur.ad.end)}.` : ''}</p>
    <div class="scroll"><table><thead><tr><th>Mahadasha</th><th>From</th><th>To</th></tr></thead><tbody>${total.map(d => `<tr${cur && cur.md === d ? ' style="font-weight:700"' : ''}><td>${d.lord}</td><td class="num">${fmtDate(d.start)}</td><td class="num">${fmtDate(d.end)}</td></tr>`).join('')}</tbody></table></div>
    ${i.noTime ? '<p class="small muted">Dasha dates shift with birth time; without it they may be off by months.</p>' : ''}`;

  renderTimeline();
  const tr = E.transits(c, new Date());
  $('transits').innerHTML = `<table class="stack"><thead><tr><th>Planet</th><th>Now in</th><th>From Moon</th><th>Effect</th></tr></thead><tbody>${tr.map(t =>
    `<tr><td>${t.name}${t.retro && !/Rahu|Ketu/.test(t.name) ? ' ℞' : ''}</td><td>${E.SIGNS[t.sign]} ${t.deg}</td><td class="num">${ord(t.fromMoon)}</td><td class="${t.favourable ? 'good' : 'bad'}">${t.favourable ? 'Supportive' : 'Testing'} – ${KB.fromMoon[t.fromMoon - 1]}</td></tr>`).join('')}</tbody></table>`;
}

/* ---------- timing windows & Jaimini ---------- */
let TL = null;
function renderTimeline() {
  const c = chart; TL = E.timeline(c, new Date(), 8);
  const today = Date.now(), dk = c.karakas.find(k => k.karaka === 'Darakaraka'), ak = c.karakas[0];
  const DUR = { dt7: 'Meeting, commitment or marriage is traditionally triggered here', dt5: 'Romance, creativity or children', sade: 'Saturn tests, pressure and maturing' };
  $('windows').innerHTML = TL.windows.length ? `<table class="stack"><thead><tr><th>Window</th><th>From</th><th>To</th><th>Theme</th></tr></thead><tbody>${TL.windows.map(w =>
    `<tr${w.start <= today && (!w.end || w.end > today) ? ' style="font-weight:700"' : ''}><td>${w.label}</td><td class="num">${fmtDate(w.start)}</td><td class="num">${w.end ? fmtDate(w.end) : 'beyond'}</td><td>${DUR[w.key]}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No double transits in the next 8 years.</p>';
  $('windows').insertAdjacentHTML('beforeend', `<p class="small muted">Houses counted from the ${c.hasLagna ? 'ascendant' : 'Moon sign'}: 7th = ${E.SIGNS[TL.h7]}, 5th = ${E.SIGNS[TL.h5]}. Read windows together with the dasha – a window inside a supportive dasha is strongest.</p>`);
  $('jaimini').innerHTML = `<table class="stack"><tbody>
    <tr><th>Atmakaraka (soul)</th><td>${ak.planet} – ${KB.planet[ak.planet]}</td></tr>
    <tr><th>Darakaraka (spouse)</th><td>${dk.planet} – the partner carries ${dk.planet}'s qualities: ${KB.planet[dk.planet]}</td></tr>
    <tr><th>Upapada (marriage)</th><td>${E.SIGNS[c.upapada.sign]}${c.upapada.occupants.length ? ' with ' + c.upapada.occupants.join(', ') : ''} <span class="small muted">(from the ${c.upapada.from})</span></td></tr></tbody></table>`;
  $('ingress').innerHTML = `<table class="stack"><thead><tr><th>Planet</th><th>Enters</th><th>Date</th></tr></thead><tbody>${['Jupiter', 'Saturn', 'Rahu'].flatMap(b => TL.ingress[b].slice(1, 6).map(x =>
    `<tr><td>${b}</td><td>${E.SIGNS[x.sign]}</td><td class="num">${fmtDate(x.date)}</td></tr>`)).join('')}</tbody></table>`;
}

/* ---------- yogas & checks (sidereal) ---------- */
function findYogas() {
  const P = n => chart.planets.find(p => p.name === n), out = [], s = n => sidSign(P(n)), moon = s('Moon');
  const kendraFrom = (a, b) => [0, 3, 6, 9].includes((a - b + 12) % 12);
  if (kendraFrom(s('Jupiter'), moon)) out.push(['Gajakesari yoga', 'Jupiter in a kendra from the Moon: respect, wisdom and resilience.']);
  if (s('Sun') === s('Mercury')) out.push(['Budhaditya yoga', 'Sun and Mercury together: sharp intellect and good communication.']);
  if (s('Moon') === s('Mars')) out.push(['Chandra-Mangala yoga', 'Moon with Mars: enterprising, good earning drive.']);
  const lag = chart.hasLagna ? E.signOf(E.norm(chart.opts.mode === 'vedic' ? chart.asc : chart.asc - chart.ayanamsa)) : null;
  if (lag !== null) {
    const names = { Mars: 'Ruchaka', Mercury: 'Bhadra', Jupiter: 'Hamsa', Venus: 'Malavya', Saturn: 'Shasha' }, OWN = { Mars: [0, 7, 9], Mercury: [2, 5], Jupiter: [8, 11, 3], Venus: [1, 6, 11], Saturn: [9, 10, 6] };
    Object.keys(names).forEach(n => { if (OWN[n].includes(s(n)) && kendraFrom(s(n), lag)) out.push([names[n] + ' yoga', `${n} strong in a kendra: one of the five Mahapurusha yogas.`]); });
  }
  const around = chart.planets.filter(p => !/Sun|Moon|Rahu|Ketu|Uranus|Neptune|Pluto/.test(p.name) && [1, 11].includes((sidSign(p) - moon + 12) % 12));
  if (!around.length && !chart.planets.some(p => !/Sun|Moon|Rahu|Ketu|Uranus|Neptune|Pluto/.test(p.name) && sidSign(p) === moon)) {
    const canc = chart.planets.filter(p => !/Moon|Rahu|Ketu|Uranus|Neptune|Pluto/.test(p.name) && kendraFrom(sidSign(p), moon)).map(p => p.name);
    out.push(['Kemadruma yoga', canc.length ? `formed but cancelled – ${canc.join(' and ')} sit${canc.length > 1 ? '' : 's'} in a kendra from the Moon.` : 'No planets beside the Moon: self-reliance is learned.']);
  }
  const m = chart.manglik;
  out.push(['Mangal dosha', (chart.hasLagna ? (m.fromLagna ? 'present from the ascendant' : 'not present from the ascendant') + '; ' : '') + (m.fromMoon ? 'present from the Moon' : 'not present from the Moon') + '. Many exceptions apply.']);
  const sat = E.transits(chart, new Date()).find(t => t.name === 'Saturn');
  out.push(['Sade Sati', [12, 1, 2].includes(sat.fromMoon) ? `running now – Saturn is ${ord(sat.fromMoon)} from your Moon (${['rising', 'peak', 'setting'][[12, 1, 2].indexOf(sat.fromMoon)]} phase).` : `not running – Saturn is ${ord(sat.fromMoon)} from your Moon.`]);
  return out;
}

/* ---------- the agent ---------- */
function houseReport(h) {
  const c = chart, sign = (E.signOf(c.asc) + h - 1) % 12, lord = E.SIGN_LORD[sign], lp = c.planets.find(p => p.name === lord);
  const inH = c.planets.filter(p => p.house === h).map(p => p.name);
  return `Your <b>${ord(h)} house</b> (${KB.house[h - 1]}) falls in <b>${E.SIGNS[sign]}</b> – ${KB.sign[sign]}. Its lord <b>${lord}</b> sits in the ${ord(lp.house)} house of ${KB.house[lp.house - 1]}${lp.dignity ? ` and is <b>${lp.dignity.toLowerCase()}</b>` : ''}, so these themes are tied together. ` +
    (inH.length ? `Planets here: ${inH.map(n => `<b>${n}</b> (${KB.planet[n]})`).join('; ')}.` : 'No planets occupy it, so read it through its lord.');
}
function dashaNote() {
  const cur = E.currentDasha(chart.dashas, new Date()); if (!cur) return '';
  const p = chart.planets.find(x => x.name === cur.md.lord);
  return `You are in <b>${cur.md.lord} mahadasha</b> / <b>${cur.ad.lord} antardasha</b> (until ${fmtDate(cur.ad.end)}): ${KB.dasha[cur.md.lord]}. ${cur.md.lord} sits in your ${ord(p.house)} house, so ${KB.house[p.house - 1]} are activated.`;
}
function today() {
  const tr = E.transits(chart, new Date()), m = tr.find(t => t.name === 'Moon');
  const tara = ((m.nak.index - chart.moonNak.index + 27) % 27) % 9;
  const good = tr.filter(t => t.favourable && !/Moon/.test(t.name)).map(t => t.name), hard = tr.filter(t => !t.favourable && /Saturn|Jupiter|Rahu|Mars/.test(t.name)).map(t => t.name);
  return `<b>Today (${fmtDate(new Date())})</b>: the Moon is in ${m.nak.name}, ${ord(m.fromMoon)} from your natal Moon – ${KB.fromMoon[m.fromMoon - 1]}. Tara bala: <b>${KB.tara[tara]}</b>.\nSupportive transits: ${good.join(', ') || 'few'}. Testing: ${hard.join(', ') || 'none of the slow planets'}.\n${dashaNote()}`;
}
const intents = [
  [/^\s*(hello|hi|hey|namaste)\b/, () => `Namaste${chart.input.name ? ' ' + esc(chart.input.name) : ''}! Ask me about your career, marriage, money, current dasha, today's energy, Sade Sati, nakshatra or yogas.`],
  [/today|daily|horoscope|tomorrow|this week|day/, today],
  [/career|job|work|profession|promotion|business|office/, () => houseReport(10) + '\n\n' + houseReport(6).replace('Your', 'For daily work, your') + '\n\n' + dashaNote()],
  [/when.*(marr|meet|wed|partner|husband|wife)|marriage timing|timeline|window/, () => {
    const cur = E.currentDasha(chart.dashas, new Date()), lord7 = E.SIGN_LORD[(E.signOf(chart.asc) + 6) % 12];
    const w = TL.windows.filter(x => /7th|5th/.test(x.label)).slice(0, 5).map(x => `• ${x.label.replace(/ \(.*\)/, '')}: <b>${fmtDate(x.start)} – ${x.end ? fmtDate(x.end) : 'beyond'}</b>`).join('\n');
    const ds = chart.dashas.flatMap(d => d.sub.map(s => ({ md: d.lord, ad: s.lord, start: s.start, end: s.end }))).filter(s => s.end > Date.now() && [lord7, 'Venus', 'Jupiter', 'Rahu'].includes(s.ad)).slice(0, 4).map(s => `• ${s.md}–${s.ad}: ${fmtDate(s.start)} – ${fmtDate(s.end)}`).join('\n');
    return `<b>Timing for love and marriage</b>\nYour 7th lord is <b>${lord7}</b>; you are in ${cur.md.lord}–${cur.ad.lord}.${[lord7, 'Venus'].includes(cur.md.lord) ? ` Your whole ${cur.md.lord} mahadasha (until ${fmtDate(cur.md.end)}) is itself a marriage-supporting period.` : ''}\n\nDouble-transit windows:\n${w || '• none in the next 8 years'}\n\nSupportive sub-periods (7th lord, Venus, Jupiter, Rahu):\n${ds}\n\nWhere a double transit falls inside one of these sub-periods, the timing is strongest.`; }],
  [/darakaraka|spouse planet|upapada|jaimini|atmakaraka/, () => { const dk = chart.karakas.find(k => k.karaka === 'Darakaraka'), u = chart.upapada; return `In Jaimini astrology your spouse is shown by the <b>Darakaraka</b>, the planet with the lowest degree: <b>${dk.planet}</b> (${dk.deg.toFixed(2)}°) – ${KB.planet[dk.planet]}.\nYour <b>Upapada</b> (marriage point) is <b>${E.SIGNS[u.sign]}</b>${u.occupants.length ? ', holding ' + u.occupants.join(', ') : ''}. ${u.occupants.some(n => /Venus|Jupiter/.test(n)) ? 'Venus or Jupiter here is a classic sign of a happy, respected marriage.' : ''}${u.occupants.includes('Rahu') ? ' Rahu here suggests an unconventional start or a partner from a different background.' : ''}`; }],
  [/marri|love|partner|spouse|relationship|wedding|husband|wife|boyfriend|girlfriend/, () => { const v = chart.planets.find(p => p.name === 'Venus'); return houseReport(7) + `\n\nVenus (love) is in ${E.SIGNS[v.sign]}, ${ord(v.house)} house – ${KB.sign[v.sign]} in matters of the heart.\nMangal dosha: ${chart.manglik.fromMoon || (chart.hasLagna && chart.manglik.fromLagna) ? 'indicated (check exceptions before worrying)' : 'not indicated'}.\n` + (() => { const j = E.transits(chart, new Date()).find(t => t.name === 'Jupiter'); return `Jupiter is transiting ${ord(j.fromMoon)} from your Moon – ${j.favourable ? 'a supportive window for commitments' : 'not the strongest window; patience helps'}.`; })(); }],
  [/money|wealth|finance|income|rich|salary|savings|invest/, () => houseReport(2) + '\n\n' + houseReport(11) + '\n\n(Astrology is no substitute for financial advice.)'],
  [/health|illness|disease|body|fitness/, () => houseReport(1) + '\n\n' + houseReport(6) + '\n\nPlease see a doctor for any health concern – this is only the traditional reading.'],
  [/educat|study|exam|college|learn/, () => houseReport(4) + '\n\n' + houseReport(5) + '\n\n' + houseReport(9)],
  [/child|kids|son|daughter|baby/, () => houseReport(5)],
  [/home|house|property|mother|land/, () => houseReport(4)],
  [/travel|abroad|foreign|visa|settle/, () => houseReport(9) + '\n\n' + houseReport(12)],
  [/dasha|period|mahadasha|antardasha|phase/, () => { const cur = E.currentDasha(chart.dashas, new Date()), idx = chart.dashas.indexOf(cur.md), nx = chart.dashas[idx + 1]; return dashaNote() + `\n\nUpcoming antardashas: ${cur.md.sub.filter(s => s.start > Date.now()).slice(0, 3).map(s => `${s.lord} from ${fmtDate(s.start)}`).join(', ') || '—'}.` + (nx ? `\nNext mahadasha: <b>${nx.lord}</b> from ${fmtDate(nx.start)} – ${KB.dasha[nx.lord]}.` : ''); }],
  [/sade|saturn|shani/, () => findYogas().find(y => y[0] === 'Sade Sati').join(': ') + '\n' + (() => { const s = chart.planets.find(p => p.name === 'Saturn'); return `Natal Saturn is in ${E.SIGNS[s.sign]}, ${ord(s.house)} house: ${KB.planet.Saturn} show up around ${KB.house[s.house - 1]}.`; })()],
  [/nakshatra|birth star|\bstar\b/, () => { const n = chart.moonNak, r = chart.moonRange; return `Your birth star is <b>${n.name}</b>, pada ${n.pada}, ruled by ${n.lord}: ${KB.nak[n.index]}.` + (r && r.start.index !== r.end.index ? `\nWithout a birth time it could also be ${r.start.index === n.index ? r.end.name : r.start.name} – add your time of birth to be sure.` : ''); }],
  [/manglik|mangal|kuja/, () => findYogas().find(y => y[0] === 'Mangal dosha').join(': ')],
  [/yoga|special|raj/, () => findYogas().filter(y => !/Mangal|Sade/.test(y[0])).map(y => `<b>${y[0]}</b>: ${y[1]}`).join('\n') || 'No classic yogas detected in this quick scan.'],
  [/lagna|ascendant|rising/, () => chart.hasLagna ? `Your ascendant is <b>${E.SIGNS[E.signOf(chart.asc)]}</b> – ${KB.sign[E.signOf(chart.asc)]}. ` + houseReport(1) : 'I need your time and place of birth to find the ascendant. Until then, I read houses from your Moon sign.'],
  [/moon sign|rashi|rasi/, () => `Your Moon sign is <b>${E.RASHI[chart.moonSign]} (${E.SIGNS[chart.moonSign]})</b> – emotionally ${KB.sign[chart.moonSign]}.`],
  [/sun sign|zodiac|western/, () => `Your Western (tropical) Sun sign is <b>${E.SIGNS[chart.sunSignTropical]}</b>; in the Vedic system the Sun is in <b>${E.SIGNS[sidSign(chart.planets.find(p => p.name === 'Sun'))]}</b>. The ~24° difference is the ayanamsa.`],
  [/lucky|colou?r|gem|stone|number/, () => { const lord = E.SIGN_LORD[E.signOf(chart.asc)], l = KB.lucky[lord]; return `By tradition, your ${lagnaLabel().toLowerCase()} lord is <b>${lord}</b>: day ${l[0]}, colours ${l[1]}, gemstone ${l[2]}. Please don't spend big on gems based on an app.`; }],
  [/aspect/, () => chart.aspects.slice(0, 8).map(a => `${a.a} ${a.type.toLowerCase()} ${a.b} (orb ${a.orb.toFixed(1)}°)`).join('\n')],
  [/summary|overview|about me|reading|everything|personality/, () => { const c = chart, s = E.signOf(c.asc); return `<b>${esc(c.input.name || 'Your')} chart in brief</b>\n${lagnaLabel()}: ${E.SIGNS[s]} – ${KB.sign[s]}.\nMoon: ${E.RASHI[c.moonSign]} in ${c.moonNak.name} – ${KB.nak[c.moonNak.index]}.\nStrong planets: ${c.planets.filter(p => /Exalted|Own/.test(p.dignity)).map(p => p.name + ' (' + p.dignity.toLowerCase() + ')').join(', ') || 'none exalted or in own sign'}.\nWeak planets: ${c.planets.filter(p => p.dignity === 'Debilitated').map(p => p.name).join(', ') || 'none debilitated'}.\n${dashaNote()}`; }]
];
function answer(q) {
  const t = q.toLowerCase();
  for (const [re, fn] of intents) if (re.test(t)) return fn();
  return 'I can read: <b>career, marriage, money, health, education, children, home, travel, dasha, today, Sade Sati, nakshatra, Mangal dosha, yogas, ascendant, Moon sign, lucky things</b> and a <b>summary</b>. For open-ended questions, use “Copy chart for ChatGPT / Claude” below.';
}
function say(html, who) { const d = document.createElement('div'); d.className = 'msg ' + who; d.innerHTML = html; $('log').appendChild(d); $('log').scrollTop = 1e9; }
function ask(q) { if (!q.trim()) return; say(esc(q), 'me'); try { say(answer(q), 'bot'); } catch (e) { say('Sorry, I could not read that part of the chart.', 'bot'); console.error(e); } }
$('askForm').addEventListener('submit', async e => { e.preventDefault(); const q = $('q').value; $('q').value = ''; try { await freshChart(); } catch (err) { say(esc(err.message), 'bot'); return; } ask(q); });
['Summary', 'Today', 'Career', 'Marriage', 'When will I marry?', 'Current dasha', 'Sade Sati', 'Nakshatra', 'Yogas'].forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = async () => { try { await freshChart(); } catch (err) { say(esc(err.message), 'bot'); return; } ask(t); }; $('chips').appendChild(b); });

function aiPrompt() {
  const c = chart, i = c.input, cur = E.currentDasha(c.dashas, new Date());
  return `You are an experienced ${c.opts.mode === 'vedic' ? 'Vedic (Jyotish)' : 'Western'} astrologer. Read this chart warmly and concretely, and say where the reading is uncertain.
Name: ${i.name}. Born ${i.y}-${String(i.mo).padStart(2, '0')}-${String(i.d).padStart(2, '0')}${i.noTime ? ' (time unknown, noon used)' : ` ${String(i.h).padStart(2, '0')}:${String(i.mi).padStart(2, '0')}`}${i.noPlace ? ', place unknown' : `, ${i.place || `${i.lat}, ${i.lon}`}`}.
Zodiac: ${c.opts.mode === 'vedic' ? 'sidereal, Lahiri ayanamsa ' + c.ayanamsa.toFixed(3) + '°' : 'tropical'}. ${lagnaLabel()}: ${E.SIGNS[E.signOf(c.asc)]}${c.hasLagna ? ' ' + E.fmtDeg(c.asc) : ''}.
Planets:\n${c.planets.map(p => `- ${p.name}: ${E.SIGNS[p.sign]} ${p.deg}, house ${p.house}, ${p.nak.name} pada ${p.nak.pada}${p.retro && !/Rahu|Ketu/.test(p.name) ? ', retrograde' : ''}${p.dignity ? ', ' + p.dignity : ''}`).join('\n')}
Jaimini: Darakaraka ${c.karakas.find(k => k.karaka === 'Darakaraka').planet}, Atmakaraka ${c.karakas[0].planet}, Upapada ${E.SIGNS[c.upapada.sign]}${c.upapada.occupants.length ? ' (' + c.upapada.occupants.join(', ') + ')' : ''}.
Upcoming windows: ${TL ? TL.windows.slice(0, 6).map(w => `${w.label} ${fmtDate(w.start)}–${w.end ? fmtDate(w.end) : 'beyond'}`).join('; ') : '—'}.
Moon nakshatra: ${c.moonNak.name} pada ${c.moonNak.pada}. Tithi: ${c.panchang.tithi}. Yoga: ${c.panchang.yoga}.
Current Vimshottari dasha: ${cur ? `${cur.md.lord} / ${cur.ad.lord} (until ${fmtDate(cur.ad.end)})` : '—'}.
Notes: ${findYogas().map(y => y[0] + ': ' + y[1]).join(' | ')}
Today's date: ${fmtDate(new Date())}.
My question: `;
}
$('copyAI').addEventListener('click', async () => {
  try { await freshChart(); } catch (e) { $('copied').textContent = e.message; return; }
  try { await navigator.clipboard.writeText(aiPrompt()); $('copied').textContent = 'Copied – paste it into your AI chat and add your question.'; }
  catch (e) { const ta = document.createElement('textarea'); ta.value = aiPrompt(); ta.style.cssText = 'width:100%;height:160px;margin-top:8px'; $('copied').textContent = 'Select and copy:'; $('copied').after(ta); }
});

/* ---------- profiles ---------- */
function refreshProfiles() { const ps = store.get('ja-profiles', []); $('profiles').innerHTML = '<option value="">—</option>' + ps.map((p, k) => `<option value="${k}">${esc(p.name)} (${p.y}-${String(p.mo).padStart(2, '0')}-${String(p.d).padStart(2, '0')})</option>`).join(''); }
$('save').addEventListener('click', () => { try { const p = readForm(), ps = store.get('ja-profiles', []).filter(x => x.name !== p.name); ps.push(p); store.set('ja-profiles', ps); refreshProfiles(); $('err').textContent = ''; } catch (e) { $('err').textContent = e.message; } });
$('profiles').addEventListener('change', () => { const p = store.get('ja-profiles', [])[$('profiles').value]; if (p) { fillForm(p); cast(p); } });

/* ---------- keep the chart in sync with the form ---------- */
let dirty = false;
function markDirty() {
  if (!$('name').value.trim() && !$('date').value) return;
  dirty = true; $('stale').hidden = false;
}
['name', 'date', 'time', 'place', 'lat', 'lon', 'tz', 'houses', 'node'].forEach(id => $(id).addEventListener('input', markDirty));
// Recast from the form if it changed since the last cast, so copies and answers never use an old chart.
async function freshChart() {
  if (!dirty) return;
  await ensurePlace(); isSample = false; cast(readForm());
}

/* ---------- main ---------- */
function cast(input) {
  chart = E.computeChart(input); dirty = false; $('stale').hidden = true; render();
  $('log').innerHTML = ''; say(answer('summary'), 'bot');
  store.set('ja-last', input);
}
$('form').addEventListener('submit', async e => { e.preventDefault(); try { $('err').textContent = ''; await ensurePlace(); isSample = false; cast(readForm()); } catch (err) { $('err').textContent = err.message; } });
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { view = b.dataset.view; document.querySelectorAll('[data-view]').forEach(x => x.setAttribute('aria-selected', x === b)); if (chart) drawChart(); }));
$('mode').addEventListener('change', () => { if (chart && !isSample) $('form').requestSubmit(); });

if (!window.Astronomy) { $('chart').innerHTML = '<p class="bad">Could not load the ephemeris library. Check your internet connection and reload.</p>'; }
else {
  refreshProfiles();
  const last = store.get('ja-last', null);
  const sample = { name: 'Sample', y: 2000, mo: 1, d: 1, h: 12, mi: 0, noTime: false, noPlace: false, hasLagna: true, place: 'New Delhi, India', tzRaw: 'Asia/Kolkata', tz: 'Asia/Kolkata', lat: 28.6139, lon: 77.209, opts: { mode: 'vedic', houses: 'whole', trueNode: true } };
  const start = last || sample; isSample = !last;
  if (!isSample) fillForm(start);
  try { cast(start); } catch (e) { isSample = true; cast(sample); }
}
}
