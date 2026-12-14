// RobPaasPoker — public Tournament Results page (view-only).
// Ported from the private HTML Files/RobPaasPoker_Results.html tool:
// all add/edit/delete/import controls are stripped since this is a static
// site with nowhere to save them. Data comes from data/results.json, a
// point-in-time export (see export_results.py / publish_results.bat).

var allResults = [];
var filtered   = [];
var sortKey    = 'date';
var sortDir    = -1;
var PAGE_SIZE  = 10;
var trnShowAll     = false;
var resultsShowAll = false;
var trnSortKey     = 'profit';
var trnSortDir     = -1;

// USD-denominated sites. CAD is "$", USD "US$". The Currency filter shows CAD
// rooms, USD rooms, or Combined (the default since 2026-11-18, by request):
// both together in CAD with USD at the Road to $100K's goal_rate, read from its
// 2026.json (GOAL_RATE until that loads). Combined converts copies of the USD
// rows (asCad); the results table and the CSV still show each row's own money.
var USD_SITES = { 'wpt gold': true, 'coinpoker': true, 'acr': true };
function curOf(r) { return USD_SITES[(r.site || '').toLowerCase()] ? 'USD' : 'CAD'; }
var SYM = '$';
var GOAL_RATE = 1.35;
function symOf(r) { return curOf(r) === 'USD' ? 'US$' : '$'; }
function asCad(r) {
  if (curOf(r) !== 'USD') return r;
  var c = {}, k;
  for (k in r) c[k] = r[k];
  ['buyin', 'totalInvested', 'winnings', 'profit'].forEach(function(f) {
    if (r[f] != null) c[f] = Math.round(r[f] * GOAL_RATE * 100) / 100;
  });
  c._orig = r;
  return c;
}
// Live events are logged with site "Live". They get their own Online vs Live
// table and filter rather than sitting among the online rooms.
function isLive(r) { return (r.site || '').toLowerCase() === 'live'; }


// Display money with thousands separators ("$111,079.35"). The CSV export keeps plain
// toFixed(2) so spreadsheets read the numbers as numbers.
function money(n) { return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
// Whole dollars for the summary tiles, where cents on a six-figure total are just noise.
function dollars(n) { return Math.round(n).toLocaleString('en-US'); }

function getInvested(r) { return r.totalInvested != null ? r.totalInvested : (r.buyin || 0); }
function fmtProfit(n, sym) {
  sym = sym || SYM;
  if (n > 0)  return '<span class="positive">+' + sym + money(n) + '</span>';
  if (n < 0)  return '<span class="negative">-' + sym + money(Math.abs(n)) + '</span>';
  return '<span class="neutral">' + sym + '0.00</span>';
}
function fmtRoi(roi) {
  if (roi > 0)  return '<span class="positive">+' + roi + '%</span>';
  if (roi < 0)  return '<span class="negative">'  + roi + '%</span>';
  return '<span class="neutral">0%</span>';
}
function escH(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escAttr(s) { return escH(s).replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }

function isItm(r) {
  if ((r.winnings || 0) <= 0) return false;
  if (r.onlyBounty) return false;
  return true;
}

function getBullets(r) { return 1 + (r.rebuys || 0); }

function calcStats(rows) {
  var inv = 0, baseInv = 0, win = 0, cashes = 0, best = 0, bullets = 0;
  rows.forEach(function(r) {
    var rWin = (r.winnings || 0);
    inv     += getInvested(r);
    baseInv += (r.buyin || 0);
    win     += rWin;
    bullets += getBullets(r);
    if (isItm(r)) { cashes++; if (rWin > best) best = rWin; }
  });
  inv     = Math.round(inv * 100) / 100;
  baseInv = Math.round(baseInv * 100) / 100;
  win     = Math.round(win * 100) / 100;
  var profit = Math.round((win - inv) * 100) / 100;
  var roi    = inv > 0 ? Math.round(profit / inv * 1000) / 10 : 0;
  var itm    = bullets > 0 ? Math.round(cashes / bullets * 1000) / 10 : 0;
  return { count: rows.length, invested: inv, baseInvested: baseInv, winnings: win, profit: profit, roi: roi, itm: itm, cashes: cashes, best: best, bullets: bullets };
}

function stakeTier(buyin) {
  if (!buyin || buyin <= 0) return 'No buy-in';
  if (buyin <= 25)  return '≤ $25';
  if (buyin <= 55)  return '$26 – $55';
  if (buyin <= 110) return '$56 – $110';
  return '$111+';
}
var STAKE_ORDER = ['≤ $25', '$26 – $55', '$56 – $110', '$111+', 'No buy-in'];

function monthLabel(dateStr) {
  if (!dateStr) return 'Unknown';
  var parts = dateStr.split('-');
  if (parts.length < 2) return dateStr;
  var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return months[parseInt(parts[1], 10) - 1] + ' ' + parts[0];
}

// ── Multi-day events ─────────────────────────────
// The log writes a multi-day tournament the way the money moved: each Day 1
// flight on its own date with its buy-in, then the Day 2 later at a $0 buy-in
// with the whole payout. Read row by row, a Day 2 looks like a free tournament
// that ran deep. So each Day 2 is folded together with the Day 1 flights
// behind it (same site and name, up to LINK_DAYS before, never past an earlier
// Day 2 of the same event) into one row dated on the Day 2. Busted flights
// count: another flight is another bullet, like a rebuy. Mirrors
// link_days() in StreamScripts\poker_results.py - change both together.
var DAY_PART  = /[\s\-–:\[(]*\b(?:day\s*(\d+)\s*[a-z]?|final\s+day)\b.*$/i;
var LINK_DAYS = 14;

function dayPart(name) {
  name = name || '';
  var m = DAY_PART.exec(name);
  if (!m) return { base: name, day: null };
  return { base: name.slice(0, m.index).trim(), day: m[1] ? parseInt(m[1], 10) : 2 };
}
function daysBetween(a, b) {
  return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
}
function shortDate(d) { return (d || '').slice(5); }

// A Day 1 is the first day of a real tournament, never a satellite, though
// some are logged as one - take its format from the name instead.
function dayOneType(r) {
  if (r.type !== 'Satellite') return r.type;
  var low = (r.name || '').toLowerCase();
  return low.indexOf('mystery') >= 0 ? 'Mystery'
       : (low.indexOf('bounty') >= 0 || low.indexOf('pko') >= 0) ? 'PKO' : 'Standard';
}

function linkDays(rows) {
  rows.forEach(function(r, i) {
    var p = dayPart(r.name);
    r._i = i; r._base = p.base; r._day = p.day; r._key = (r.site || '') + '|' + p.base.toLowerCase();
  });
  var taken = {}, lastDay2 = {}, events = [];
  rows.forEach(function(r) {
    if (!r._day || r._day < 2) return;
    var prev = lastDay2[r._key];
    var flights = rows.filter(function(f) {
      if (f._day !== 1 || taken[f._i] || f._key !== r._key) return false;
      var gap = daysBetween(f.date, r.date);
      if (gap < 0 || gap > LINK_DAYS) return false;
      if (prev && f.date <= prev) return false;
      return f.date < r.date || f._i < r._i;
    });
    lastDay2[r._key] = r.date;
    if (!flights.length) return;  // no Day 1 logged: leave the Day 2 as it is
    flights.forEach(function(f) { taken[f._i] = true; });
    taken[r._i] = true;
    var parts = flights.concat([r]);
    var bullets = 0, inv = 0, win = 0;
    parts.forEach(function(p) {
      if (p._day === 1 || (p.buyin || 0) > 0) bullets += getBullets(p);
      inv += getInvested(p); win += p.winnings || 0;
    });
    var type = r.type === 'Satellite' ? dayOneType(flights[0]) : r.type;
    events.push({
      date: r.date, name: r._base, site: r.site, type: type,
      buyin: Math.max.apply(null, flights.map(function(f) { return f.buyin || 0; })),
      rebuys: Math.max(bullets - 1, 0),
      totalInvested: Math.round(inv * 100) / 100,
      winnings: Math.round(win * 100) / 100,
      profit: Math.round((win - inv) * 100) / 100,
      onlyBounty: r.onlyBounty,
      days: 'Day 1 ' + flights.map(function(f) { return shortDate(f.date); }).join(', ') +
            ' · Day 2 ' + shortDate(r.date)
    });
  });
  var out = rows.filter(function(r) { return !taken[r._i]; }).map(function(r) {
    // A Day 1 nothing claimed: a bust, or a Day 2 not played yet. It keeps
    // its own row but groups under the event's name.
    if (r._day === 1) { r.days = 'Day 1 ' + shortDate(r.date); r.name = r._base; r.type = dayOneType(r); }
    return r;
  });
  return out.concat(events).sort(function(a, b) {
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  });
}

// ── Load ─────────────────────────────────────────
function load() {
  fetch('data/results.json', { cache: 'no-store' })
    .then(function(r) { if (!r.ok) throw r.status; return r.json(); })
    .then(function(data) {
      allResults = linkDays(data || []).map(function(r, i) {
        r._n = i;  // file order, the tie-break within a day for the profit chart
        if (r.profit == null) r.profit = Math.round(((r.winnings || 0) - getInvested(r)) * 100) / 100;
        return r;
      });
      populateSiteFilter();
      applyFilters();
      // The goal's rate, so Combined matches the Road to $100K page.
      fetch('../Roadto$100k/data/2026.json')
        .then(function(r) { return r.ok ? r.json() : null; })
        .then(function(d) {
          if (d && d.goal_rate && d.goal_rate !== GOAL_RATE) { GOAL_RATE = d.goal_rate; applyFilters(); }
        })
        .catch(function() {});
    })
    .catch(function(err) {
      allResults = [];
      var msg = typeof err === 'number' ? 'HTTP ' + err : (err && err.message ? err.message : 'network error');
      document.getElementById('results-body').innerHTML =
        '<tr><td colspan="9" class="load-err">Could not load results: ' + msg + '</td></tr>';
      renderAll([]);
    });
}

function populateSiteFilter() {
  var sites = {};
  var fCur = document.getElementById('f-cur').value || 'ALL';
  allResults.forEach(function(r) { if (r.site && !isLive(r) && (fCur === 'ALL' || curOf(r) === fCur)) sites[r.site] = true; });
  var sel = document.getElementById('f-site');
  var prev = sel.value;
  while (sel.options.length > 1) sel.remove(1);
  Object.keys(sites).sort().forEach(function(s) {
    var o = document.createElement('option'); o.value = s; o.textContent = s; sel.appendChild(o);
  });
  if (prev) sel.value = prev;
}

// ── Filters ───────────────────────────────────────
function applyFilters() {
  var fName   = (document.getElementById('f-name').value || '').toLowerCase();
  var fSite   = document.getElementById('f-site').value;
  var fVenue  = document.getElementById('f-venue').value;
  var fType   = document.getElementById('f-type').value;
  var fFrom   = document.getElementById('f-date-from').value;
  var fTo     = document.getElementById('f-date-to').value;
  var fBuyMin = parseFloat(document.getElementById('f-buyin-min').value) || 0;
  var fBuyMax = parseFloat(document.getElementById('f-buyin-max').value) || Infinity;
  var fResult  = document.getElementById('f-result').value;
  var fEntries = document.getElementById('f-entries').value;
  var fCur     = document.getElementById('f-cur').value || 'ALL';
  SYM = fCur === 'USD' ? 'US$' : '$';

  var inCur = fCur === 'ALL'
    ? allResults.map(asCad)
    : allResults.filter(function(r) { return curOf(r) === fCur; });
  filtered = inCur.filter(function(r) {
    if (fName && (r.name || '').toLowerCase().indexOf(fName) === -1) return false;
    if (fSite && r.site !== fSite) return false;
    if (fVenue === 'live'   && !isLive(r)) return false;
    if (fVenue === 'online' &&  isLive(r)) return false;
    if (fType && r.type !== fType) return false;
    if (fFrom && r.date < fFrom) return false;
    if (fTo   && r.date > fTo)   return false;
    if ((r.buyin || 0) < fBuyMin || (r.buyin || 0) > fBuyMax) return false;
    if (fResult === 'cash'   && !((r.winnings || 0) > 0))                 return false;
    if (fResult === 'bust'   && (r.winnings || 0) > 0)                    return false;
    if (fResult === 'profit' && !((r.winnings || 0) > getInvested(r)))    return false;
    if (fEntries === 'original' && (r.rebuys || 0) > 0)  return false;
    if (fEntries === 'rebuy'    && !((r.rebuys || 0) > 0)) return false;
    return true;
  });

  var hasFilter = fName || fSite || fVenue || fType || fFrom || fTo || fBuyMin || fBuyMax < Infinity || fResult || fEntries;
  document.getElementById('result-count').textContent = filtered.length + ' of ' + inCur.length + (fCur === 'ALL' ? '' : ' ' + fCur) + ' entries';
  document.getElementById('summary-scope').textContent = (hasFilter ? '(filtered' : '(since June 30, 2026') +
    (fCur === 'ALL' ? ', USD at ' + GOAL_RATE + ')' : ')');

  sortFiltered();
  renderAll(filtered);
}

function resetFilters() {
  ['f-name','f-date-from','f-date-to','f-buyin-min','f-buyin-max'].forEach(function(id) { document.getElementById(id).value = ''; });
  document.getElementById('f-site').value    = '';
  document.getElementById('f-venue').value   = '';
  document.getElementById('f-type').value    = '';
  document.getElementById('f-result').value  = '';
  document.getElementById('f-entries').value = '';
  applyFilters();
}

function filterByName(name) {
  document.getElementById('f-name').value = name;
  applyFilters();
  document.getElementById('f-name').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ── Render All ────────────────────────────────────
function renderAll(rows) {
  renderSummary(rows);
  renderProfitChart(rows);
  renderTop5Bottom5(rows);
  renderEntryTypeBreakdown(rows);
  renderStakeBreakdown(rows);
  renderVenueBreakdown(rows);
  renderSiteBreakdown(rows);
  renderTournamentBreakdown(rows);
  renderMonthlyTrend(rows);
  renderDayOfWeek(rows);
  renderResultsTable(rows);
}

// ── Summary ───────────────────────────────────────
function renderSummary(rows) {
  var s = calcStats(rows);
  document.getElementById('s-count').textContent    = s.count;
  document.getElementById('s-bullets').textContent  = s.bullets;
  document.getElementById('s-invested').textContent = SYM + dollars(s.invested);
  document.getElementById('s-winnings').textContent = SYM + dollars(s.winnings);
  document.getElementById('s-avg-buyin').textContent    = s.count > 0 ? SYM + money((s.baseInvested / s.count)) : '—';
  document.getElementById('s-avg-bullets').textContent  = s.count > 0 ? (s.bullets / s.count).toFixed(2) : '—';

  var profEl = document.getElementById('s-profit');
  profEl.textContent = (s.profit >= 0 ? '+' : '-') + SYM + dollars(Math.abs(s.profit));
  profEl.className = 'stat-value ' + (s.profit > 0 ? 'positive' : s.profit < 0 ? 'negative' : 'neutral');

  var roiEl = document.getElementById('s-roi');
  roiEl.textContent = (s.roi >= 0 ? '+' : '') + s.roi + '%';
  roiEl.className = 'stat-value ' + (s.roi > 0 ? 'positive' : s.roi < 0 ? 'negative' : 'neutral');

  document.getElementById('s-itm').textContent = s.itm + '%';
}

// ── Profit by tournament ─────────────────────────
// A hand-drawn SVG like the home page's hero (no chart library): x is the
// number of tournaments played, y the running profit after each one. Drawn at
// the box's pixel width, so it redraws on resize; hover or touch shows the
// tournament under the pointer.
//
// Three views (2026-12-14, by request), switched top right of the card:
// Total (the default: each tournament's whole profit, x = every buy-in,
// originals plus rebuys, the Summary's Total Buy-ins),
// Original buy-ins (x = original buy-ins, one per tournament) and Rebuys
// (x = rebuys, only tournaments that had any). The money is split the way the
// "Original Buy-in $ vs Rebuy $" table splits it, so Original + Rebuys = Total:
// a cash with rebuys behind it counts toward the rebuys, the original buy-in
// toward the originals.
var chartRows = [];
var chartMode = 'total';
var PC_MODES = {
  total:    { title: 'Profit by Buy-in',          unit: 'buy-ins',            empty: 'No tournaments match these filters' },
  original: { title: 'Profit by Original Buy-in', unit: 'original buy-ins',   empty: 'No tournaments match these filters' },
  rebuy:    { title: 'Profit by Rebuy',           unit: 'rebuys',             empty: 'No rebuys in these tournaments' }
};
function chartSteps(rows, mode) {
  var out = [];
  rows.forEach(function(r) {
    var buyin = r.buyin || 0, rebuyInv = Math.max(0, getInvested(r) - buyin), win = r.winnings || 0;
    var p, w = 1, rb = r.rebuys || 0;
    if (mode === 'original')   p = (rebuyInv > 0 ? 0 : win) - buyin;
    else if (mode === 'rebuy') {
      // A rebuy logged with no rebuy money (4 of them on 12-14) still counts on
      // the axis, at $0, so Original + Rebuys = the Summary's Total Buy-ins.
      if (!(rebuyInv > 0) && !(rb > 0)) return;
      p = rebuyInv > 0 ? win - rebuyInv : 0; w = Math.max(1, rb);
    }
    else                       { p = r.profit || 0; w = getBullets(r); }
    out.push({ r: r, w: w, p: Math.round(p * 100) / 100, cashElsewhere: mode === 'original' && rebuyInv > 0 && win > 0 });
  });
  return out;
}
function setChartMode(mode) {
  if (!PC_MODES[mode] || mode === chartMode) return;
  chartMode = mode;
  document.querySelectorAll('#pc-toggle .pc-pill').forEach(function(b) {
    var on = b.dataset.mode === mode;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  drawProfitChart();
}
document.addEventListener('click', function(e) {
  var b = e.target.closest && e.target.closest('#pc-toggle .pc-pill');
  if (b) setChartMode(b.dataset.mode);
});
function shortMoney(v) {
  var a = Math.abs(v), s = v < 0 ? '-' : '';
  if (a >= 1000) return s + SYM + (Math.round(a / 100) / 10).toString().replace(/\.0$/, '') + 'K';
  return s + SYM + Math.round(a);
}
function signedMoney(v) {
  return (v > 0 ? '+' : v < 0 ? '-' : '') + SYM + money(Math.abs(v));
}
function niceStep(range, ticks) {
  var raw = range / ticks, mag = Math.pow(10, Math.floor(Math.log10(raw))), steps = [1, 2, 2.5, 5, 10];
  for (var i = 0; i < steps.length; i++) if (steps[i] * mag >= raw) return steps[i] * mag;
  return 10 * mag;
}
function renderProfitChart(rows) {
  var box = document.getElementById('profit-chart');
  if (!box) return;
  chartRows = rows.slice().sort(function(a, b) {
    return a.date < b.date ? -1 : a.date > b.date ? 1 : (a._n || 0) - (b._n || 0);
  });
  drawProfitChart();
}
function drawProfitChart() {
  var box = document.getElementById('profit-chart');
  var mode = PC_MODES[chartMode];
  document.getElementById('pc-title').textContent = mode.title;
  box.setAttribute('aria-label', 'Running profit by number of ' + mode.unit);
  var steps = chartSteps(chartRows, chartMode), m = steps.length;
  box.innerHTML = '';
  box.dataset.w = '';
  if (!m) { box.innerHTML = '<div class="empty-msg">' + (chartRows.length ? mode.empty : PC_MODES.total.empty) + '</div>'; return; }

  var W = box.clientWidth, H = W < 560 ? 240 : 300;
  var L = 52, R = 12, T = 12, B = 28, pw = W - L - R, ph = H - T - B;
  // run[j] is the running profit after step j, cum[j] its place on the x axis
  // (buy-ins so far: a tournament with three rebuys is three wide in Rebuys).
  var run = [0], cum = [0], tot = 0, c = 0;
  steps.forEach(function(s) { tot = Math.round((tot + s.p) * 100) / 100; c += s.w; run.push(tot); cum.push(c); });
  var n = c;
  var lo = Math.min(0, Math.min.apply(null, run)), hi = Math.max(0, Math.max.apply(null, run));
  if (hi === lo) hi = lo + 100;
  var ys = niceStep(hi - lo, 5);
  lo = Math.floor(lo / ys) * ys; hi = Math.ceil(hi / ys) * ys;
  var xs = Math.max(1, Math.round(niceStep(n, W < 560 ? 4 : 7)));
  function X(u) { return L + pw * u / n; }
  function Y(v) { return T + ph * (hi - v) / (hi - lo); }

  var NS = 'http://www.w3.org/2000/svg', out = [];
  out.push('<svg xmlns="' + NS + '" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">');
  for (var v = lo; v <= hi + ys / 2; v += ys) {
    var y = Y(v).toFixed(1);
    out.push('<line class="pc-grid' + (Math.abs(v) < ys / 2 ? ' pc-zero' : '') + '" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/>');
    out.push('<text class="pc-axis" x="' + (L - 8) + '" y="' + y + '" dy="0.32em" text-anchor="end">' + (Math.abs(v) < ys / 2 ? SYM + '0' : shortMoney(v)) + '</text>');
  }
  for (var t = 0; t <= n; t += xs) {
    if (t > 0 && X(n) - X(t) < 56) continue;  // too close to the end label
    out.push('<text class="pc-axis" x="' + X(t).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + t.toLocaleString('en-US') + '</text>');
  }
  out.push('<text class="pc-axis" x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end">' + n.toLocaleString('en-US') + '</text>');

  var d = '', i;
  for (i = 0; i <= m; i++) d += (i ? 'L' : 'M') + X(cum[i]).toFixed(1) + ' ' + Y(run[i]).toFixed(1);
  var y0 = Y(0).toFixed(1);
  out.push('<path class="pc-fill" d="' + d + 'L' + X(n).toFixed(1) + ' ' + y0 + 'L' + X(0).toFixed(1) + ' ' + y0 + 'Z"/>');
  out.push('<path class="pc-line" d="' + d + '"/>');
  out.push('<circle class="pc-end" cx="' + X(n).toFixed(1) + '" cy="' + Y(run[m]).toFixed(1) + '" r="3.5"/>');
  out.push('<line class="pc-cross" id="pc-cross" y1="' + T + '" y2="' + (T + ph) + '" style="display:none"/>');
  out.push('<circle class="pc-dot" id="pc-dot" r="4" style="display:none"/>');
  out.push('</svg><div class="pc-tip" id="pc-tip" hidden></div>');
  box.innerHTML = out.join('');
  box.dataset.w = W;

  var cross = document.getElementById('pc-cross'), dot = document.getElementById('pc-dot'), tip = document.getElementById('pc-tip');
  function show(e) {
    var rect = box.getBoundingClientRect(), px = e.clientX - rect.left;
    // The step whose end on the x axis is nearest the pointer.
    var u = (px - L) / pw * n, a = 1, b = m;
    while (a < b) { var mid = (a + b) >> 1; if (cum[mid] < u) a = mid + 1; else b = mid; }
    var k = a > 1 && u - cum[a - 1] < cum[a] - u ? a - 1 : a;
    var s = steps[k - 1], r = s.r, cx = X(cum[k]), cy = Y(run[k]);
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.style.display = '';
    dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.style.display = '';
    var p = s.p, first = cum[k] - s.w + 1;
    var noun = chartMode === 'rebuy' ? 'Rebuy' : 'Buy-in';
    var head = s.w > 1
      ? noun + 's #' + first.toLocaleString('en-US') + '&ndash;' + cum[k].toLocaleString('en-US')
      : noun + ' #' + cum[k].toLocaleString('en-US');
    var label = chartMode === 'rebuy' ? (s.w > 1 ? 'These rebuys' : 'This rebuy')
              : chartMode === 'original' ? 'This buy-in' : 'This tournament';
    tip.innerHTML = '<div class="pc-tip-head">' + head + ' &middot; ' + escH(r.date) + '</div>' +
      '<div class="pc-tip-name">' + escH(r.name) + '</div>' +
      '<div class="pc-tip-row"><span>' + label + '</span><b class="' + (p > 0 ? 'positive' : p < 0 ? 'negative' : 'neutral') + '">' + signedMoney(p) + '</b></div>' +
      '<div class="pc-tip-row"><span>Running</span><b class="' + (run[k] > 0 ? 'positive' : run[k] < 0 ? 'negative' : 'neutral') + '">' + signedMoney(run[k]) + '</b></div>' +
      (s.cashElsewhere ? '<div class="pc-tip-note">Cashed after rebuying: counted in Rebuys</div>' : '');
    tip.hidden = false;
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var tx = cx + 14 + tw > W ? cx - 14 - tw : cx + 14;
    var ty = Math.max(0, Math.min(H - th, cy - th / 2));
    tip.style.left = Math.max(0, tx) + 'px'; tip.style.top = ty + 'px';
  }
  function hide() { cross.style.display = 'none'; dot.style.display = 'none'; tip.hidden = true; }
  box.onpointermove = show;
  box.onpointerdown = show;
  box.onpointerleave = hide;
}
(function() {
  var t;
  window.addEventListener('resize', function() {
    clearTimeout(t);
    t = setTimeout(function() {
      var box = document.getElementById('profit-chart');
      if (box && chartRows.length && +box.dataset.w !== box.clientWidth) drawProfitChart();
    }, 150);
  });
})();

// ── Top 5 / Bottom 5 ─────────────────────────────
function renderTop5Bottom5(rows) {
  var groups = groupByName(rows);
  var sorted = groups.slice().sort(function(a, b) { return b.profit - a.profit; });
  document.getElementById('top5-body').innerHTML    = renderRankList(sorted.slice(0, 5), true);
  document.getElementById('bottom5-body').innerHTML = renderRankList(sorted.slice(-5).reverse(), false);
}

function groupByName(rows) {
  var map = {};
  rows.forEach(function(r) {
    var k = r.name || 'Unknown';
    if (!map[k]) map[k] = { name: k, site: r.site || '', type: r.type || '', rows: [] };
    map[k].rows.push(r);
    if (!map[k].site && r.site) map[k].site = r.site;
    if (!map[k].type && r.type) map[k].type = r.type;
  });
  return Object.keys(map).map(function(k) {
    var s = calcStats(map[k].rows);
    var avgBullets = s.count > 0 ? Math.round(s.bullets / s.count * 100) / 100 : 0;
    return { name: k, site: map[k].site, type: map[k].type, played: s.count, rebuys: s.bullets - s.count, itm: s.itm, avgBullets: avgBullets, invested: s.invested, winnings: s.winnings, profit: s.profit, roi: s.roi };
  });
}

function renderRankList(items) {
  if (!items.length) return '<div class="empty-msg">No data</div>';
  return '<table class="top5-table">' + items.map(function(item, i) {
    return '<tr><td style="width:28px;"><span class="rank-num">' + (i+1) + '</span></td>' +
      '<td><div class="top5-name" onclick="filterByName(' + escAttr(JSON.stringify(item.name)) + ')">' + escH(item.name) + '</div>' +
      '<div class="top5-meta">' + (item.site ? escH(item.site) + ' · ' : '') + item.played + ' played' + (item.rebuys > 0 ? ' + ' + item.rebuys + ' rebuy' + (item.rebuys === 1 ? '' : 's') : '') + ' · ' + item.itm + '% ITM</div></td>' +
      '<td style="text-align:right; white-space:nowrap;">' + fmtProfit(item.profit) + '<br><span style="font-size:11px;color:var(--text-muted);">' + (item.roi >= 0 ? '+' : '') + item.roi + '% ROI</span></td>' +
      '</tr>';
  }).join('') + '</table>';
}

// ── Original vs Rebuy Breakdown ───────────────────
// If a rebuy happened, the original stack already busted, so any winnings
// can only have come from the rebuy stack — attribute the whole win there,
// not split proportionally by dollars invested.
function renderEntryTypeBreakdown(rows) {
  var orig   = { count: 0, cashes: 0, invested: 0, winnings: 0 };
  var rebuy  = { count: 0, cashes: 0, invested: 0, winnings: 0 };
  rows.forEach(function(r) {
    var buyin    = (r.buyin || 0);
    var totalInv = getInvested(r);
    var rebuyInv = Math.max(0, totalInv - buyin);
    var win      = (r.winnings || 0);
    var cashed   = isItm(r) ? 1 : 0;
    var hasRebuy = rebuyInv > 0;

    orig.count++;
    orig.invested += buyin;
    if (!hasRebuy) { orig.cashes += cashed; orig.winnings += win; }

    if (hasRebuy) {
      rebuy.count += r.rebuys || 0;
      rebuy.cashes += cashed;
      rebuy.invested += rebuyInv;
      rebuy.winnings += win;
    }
  });

  function toRow(g) {
    var invested = Math.round(g.invested * 100) / 100;
    var winnings = Math.round(g.winnings * 100) / 100;
    var profit   = Math.round((winnings - invested) * 100) / 100;
    var roi      = invested > 0 ? Math.round(profit / invested * 1000) / 10 : 0;
    var itm      = g.count > 0 ? Math.round(g.cashes / g.count * 1000) / 10 : 0;
    return { count: g.count, itm: itm, invested: invested, winnings: winnings, profit: profit, roi: roi };
  }

  var groups = { 'Original buy-in': toRow(orig), 'Rebuy $ only': toRow(rebuy) };
  var tbody = document.getElementById('entrytype-body');
  var keys = ['Original buy-in', 'Rebuy $ only'].filter(function(k) { return groups[k].count; });
  if (!keys.length) { tbody.innerHTML = '<tr><td colspan="7" class="empty-msg">No data</td></tr>'; return; }
  tbody.innerHTML = keys.map(function(k) {
    var s = groups[k];
    return '<tr>' +
      '<td><b>' + k + '</b></td>' +
      '<td>' + s.count + '</td>' +
      '<td>' + s.itm + '%</td>' +
      '<td>' + SYM + money(s.invested) + '</td>' +
      '<td>' + (s.winnings > 0 ? SYM + money(s.winnings) : '—') + '</td>' +
      '<td>' + fmtProfit(s.profit) + '</td>' +
      '<td>' + fmtRoi(s.roi) + '</td>' +
      '</tr>';
  }).join('');
}

// ── Stake Breakdown ───────────────────────────────
function renderStakeBreakdown(rows) {
  var map = {};
  rows.forEach(function(r) {
    var k = stakeTier(r.buyin);
    if (!map[k]) map[k] = [];
    map[k].push(r);
  });
  var tbody = document.getElementById('stake-body');
  var tiers = STAKE_ORDER.filter(function(k) { return map[k]; });
  if (!tiers.length) { tbody.innerHTML = '<tr><td colspan="7" class="empty-msg">No data</td></tr>'; return; }
  tbody.innerHTML = tiers.map(function(tier) {
    var s = calcStats(map[tier]);
    return '<tr>' +
      '<td><b>' + tier + '</b></td>' +
      '<td>' + s.count + '</td>' +
      '<td>' + s.itm + '%</td>' +
      '<td>' + SYM + money(s.invested) + '</td>' +
      '<td>' + (s.winnings > 0 ? SYM + money(s.winnings) : '—') + '</td>' +
      '<td>' + fmtProfit(s.profit) + '</td>' +
      '<td>' + fmtRoi(s.roi) + '</td>' +
      '</tr>';
  }).join('');
}

// ── Online vs Live ────────────────────────────────
function renderVenueBreakdown(rows) {
  var groups = [
    { label: 'Online', rows: rows.filter(function(r) { return !isLive(r); }) },
    { label: 'Live',   rows: rows.filter(isLive) }
  ].filter(function(g) { return g.rows.length; });
  // A comparison of one: with the filters down to online-only or live-only,
  // the table would just repeat the summary tiles, so it goes.
  document.getElementById('venue-card').style.display = groups.length < 2 ? 'none' : '';
  var tbody = document.getElementById('venue-body');
  if (!groups.length) { tbody.innerHTML = '<tr><td colspan="7" class="empty-msg">No data</td></tr>'; return; }
  tbody.innerHTML = groups.map(function(g) {
    var s = calcStats(g.rows);
    return '<tr>' +
      '<td><b>' + g.label + '</b></td>' +
      '<td>' + s.count + '</td>' +
      '<td>' + s.itm + '%</td>' +
      '<td>' + SYM + money(s.invested) + '</td>' +
      '<td>' + (s.winnings > 0 ? SYM + money(s.winnings) : '—') + '</td>' +
      '<td>' + fmtProfit(s.profit) + '</td>' +
      '<td>' + fmtRoi(s.roi) + '</td>' +
      '</tr>';
  }).join('');
}

// ── Site Breakdown ────────────────────────────────
function renderSiteBreakdown(rows) {
  var map = {};
  rows.forEach(function(r) {
    if (isLive(r)) return;
    var k = r.site || '(no site)';
    if (!map[k]) map[k] = [];
    map[k].push(r);
  });
  var tbody = document.getElementById('site-body');
  var sites = Object.keys(map).sort(function(a, b) {
    return calcStats(map[b]).profit - calcStats(map[a]).profit;
  });
  if (!sites.length) { tbody.innerHTML = '<tr><td colspan="7" class="empty-msg">No data</td></tr>'; return; }
  tbody.innerHTML = sites.map(function(site) {
    var s = calcStats(map[site]);
    return '<tr>' +
      '<td><b>' + escH(site) + '</b></td>' +
      '<td>' + s.count + '</td>' +
      '<td>' + s.itm + '%</td>' +
      '<td>' + SYM + money(s.invested) + '</td>' +
      '<td>' + (s.winnings > 0 ? SYM + money(s.winnings) : '—') + '</td>' +
      '<td>' + fmtProfit(s.profit) + '</td>' +
      '<td>' + fmtRoi(s.roi) + '</td>' +
      '</tr>';
  }).join('');
}

// ── Tournament Breakdown ──────────────────────────
function sortTrnGroups(groups) {
  groups.sort(function(a, b) {
    var av = a[trnSortKey], bv = b[trnSortKey];
    if (typeof av === 'string') av = av.toLowerCase();
    if (typeof bv === 'string') bv = bv.toLowerCase();
    if (av == null) av = -Infinity;
    if (bv == null) bv = -Infinity;
    return av < bv ? -trnSortDir : av > bv ? trnSortDir : 0;
  });
  return groups;
}

function sortTrnBy(key) {
  trnSortDir = trnSortKey === key ? -trnSortDir : -1;
  trnSortKey = key;
  var ths = document.querySelectorAll('#trn-breakdown-table th');
  ths.forEach(function(th) { th.classList.remove('sorted-asc','sorted-desc'); });
  var cols = ['name','type','site','played','itm','avgBullets','invested','winnings','profit','roi'];
  var idx  = cols.indexOf(key);
  if (idx >= 0) ths[idx].classList.add(trnSortDir === 1 ? 'sorted-asc' : 'sorted-desc');
  renderTournamentBreakdown(filtered);
}

function renderTournamentBreakdown(rows) {
  var groups = sortTrnGroups(groupByName(rows));
  var tbody = document.getElementById('trn-breakdown-body');
  if (!groups.length) { tbody.innerHTML = '<tr><td colspan="10" class="empty-msg">No data</td></tr>'; return; }
  var shown = trnShowAll ? groups : groups.slice(0, PAGE_SIZE);
  var html = shown.map(function(g) {
    return '<tr>' +
      '<td><span class="name-link" onclick="filterByName(' + escAttr(JSON.stringify(g.name)) + ')">' + escH(g.name) + '</span></td>' +
      '<td style="font-size:12px; color:#8c867b;">' + escH(g.type || '—') + '</td>' +
      '<td style="font-size:11px; color:var(--gold-dim);">' + escH(g.site || '—') + '</td>' +
      '<td>' + g.played + '</td>' +
      '<td>' + g.itm + '%</td>' +
      '<td>' + g.avgBullets.toFixed(2) + '</td>' +
      '<td>' + SYM + money(g.invested) + '</td>' +
      '<td>' + (g.winnings > 0 ? SYM + money(g.winnings) : '—') + '</td>' +
      '<td>' + fmtProfit(g.profit) + '</td>' +
      '<td>' + fmtRoi(g.roi) + '</td>' +
      '</tr>';
  }).join('');
  if (groups.length > PAGE_SIZE) {
    html += '<tr><td colspan="10" style="text-align:center; padding:12px;">' +
      (trnShowAll
        ? '<button class="btn-sm btn-showmore" onclick="trnShowAll=false; renderTournamentBreakdown(filtered);">Show Less</button>'
        : '<button class="btn-sm btn-showmore" onclick="trnShowAll=true; renderTournamentBreakdown(filtered);">Show More (' + (groups.length - PAGE_SIZE) + ' more)</button>') +
      '</td></tr>';
  }
  tbody.innerHTML = html;
}

// ── Monthly Trend ─────────────────────────────────
function renderMonthlyTrend(rows) {
  var map = {};
  var order = [];
  rows.forEach(function(r) {
    var k = (r.date || 'unknown').slice(0, 7);
    if (!map[k]) { map[k] = []; order.push(k); }
    map[k].push(r);
  });
  order.sort();
  var tbody = document.getElementById('monthly-body');
  if (!order.length) { tbody.innerHTML = '<tr><td colspan="7" class="empty-msg">No data</td></tr>'; return; }
  var running = 0;
  tbody.innerHTML = order.map(function(mo) {
    var s = calcStats(map[mo]);
    running = Math.round((running + s.profit) * 100) / 100;
    var runCls = running > 0 ? 'running-total-pos' : running < 0 ? 'running-total-neg' : '';
    return '<tr>' +
      '<td><b>' + monthLabel(mo + '-01') + '</b></td>' +
      '<td>' + s.count + '</td>' +
      '<td>' + s.itm + '%</td>' +
      '<td>' + SYM + money(s.invested) + '</td>' +
      '<td>' + (s.winnings > 0 ? SYM + money(s.winnings) : '—') + '</td>' +
      '<td>' + fmtProfit(s.profit) + '</td>' +
      '<td class="' + runCls + '">' + (running >= 0 ? '+' : '-') + SYM + money(Math.abs(running)) + '</td>' +
      '</tr>';
  }).join('');
}

// ── Day of Week ───────────────────────────────────
var DOW_ORDER = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

function getDow(dateStr) {
  if (!dateStr) return null;
  var d = new Date(dateStr + 'T12:00:00');
  return DOW_ORDER[((d.getDay() + 6) % 7)]; // shift so Mon=0
}

function renderDayOfWeek(rows) {
  var map = {};
  rows.forEach(function(r) {
    var k = getDow(r.date);
    if (!k) return;
    if (!map[k]) map[k] = [];
    map[k].push(r);
  });
  var tbody = document.getElementById('dow-body');
  var days = DOW_ORDER.filter(function(d) { return map[d]; });
  if (!days.length) { tbody.innerHTML = '<tr><td colspan="7" class="empty-msg">No data</td></tr>'; return; }
  tbody.innerHTML = DOW_ORDER.map(function(day) {
    if (!map[day]) return '<tr style="opacity:0.3;"><td>' + day + '</td><td colspan="6" style="color:var(--text-muted);font-size:12px;">no data</td></tr>';
    var s = calcStats(map[day]);
    return '<tr>' +
      '<td><b>' + day + '</b></td>' +
      '<td>' + s.count + '</td>' +
      '<td>' + s.itm + '%</td>' +
      '<td>' + SYM + money(s.invested) + '</td>' +
      '<td>' + (s.winnings > 0 ? SYM + money(s.winnings) : '—') + '</td>' +
      '<td>' + fmtProfit(s.profit) + '</td>' +
      '<td>' + fmtRoi(s.roi) + '</td>' +
      '</tr>';
  }).join('');
}

// ── Individual Results Table ──────────────────────
function sortFiltered() {
  filtered.sort(function(a, b) {
    var av = a[sortKey], bv = b[sortKey];
    if (sortKey === 'totalInvested') { av = getInvested(a); bv = getInvested(b); }
    if (typeof av === 'string') av = av.toLowerCase();
    if (typeof bv === 'string') bv = bv.toLowerCase();
    if (av == null) av = -Infinity;
    if (bv == null) bv = -Infinity;
    return av < bv ? -sortDir : av > bv ? sortDir : 0;
  });
}

function sortBy(key) {
  sortDir = sortKey === key ? -sortDir : -1;
  sortKey = key;
  document.querySelectorAll('table.results th').forEach(function(th) { th.classList.remove('sorted-asc','sorted-desc'); });
  var cols = ['date','name','type','site','buyin','rebuys','totalInvested','winnings','profit'];
  var idx  = cols.indexOf(key);
  if (idx >= 0) document.querySelectorAll('table.results th')[idx].classList.add(sortDir === 1 ? 'sorted-asc' : 'sorted-desc');
  sortFiltered();
  renderResultsTable(filtered);
}

function renderResultsTable(rows) {
  var tbody = document.getElementById('results-body');
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="9" class="empty-msg">No results match the current filters.</td></tr>'; return; }
  var shown = resultsShowAll ? rows : rows.slice(0, PAGE_SIZE);
  var html = shown.map(function(row) {
    // Each row in the money it was played in, even under Combined.
    var r        = row._orig || row;
    var sym      = symOf(r);
    var win      = r.winnings || 0;
    var inv      = getInvested(r);
    var prof     = r.profit != null ? r.profit : Math.round((win - inv) * 100) / 100;
    var invCell  = '-' + sym + money(inv);
    var entriesCell = r.rebuys > 0
      ? '<span class="rebuy-badge">+' + r.rebuys + ' rebuy' + (r.rebuys > 1 ? 's' : '') + '</span>'
      : '<span style="color:var(--text-muted);">Original</span>';
    return '<tr>' +
      '<td class="col-date">' + (r.date || '—') + '</td>' +
      '<td><span class="name-link" onclick="filterByName(' + escAttr(JSON.stringify(r.name || '')) + ')">' + escH(r.name) + '</span>' +
        (r.days ? '<div class="days-note">' + escH(r.days) + '</div>' : '') + '</td>' +
      '<td style="font-size:12px;color:#8c867b;white-space:nowrap;">' + escH(r.type || '—') + '</td>' +
      '<td class="col-site">' + escH(r.site || '—') + '</td>' +
      '<td class="col-num" style="color:var(--negative);">-' + sym + money((r.buyin || 0)) + '</td>' +
      '<td class="col-num">' + entriesCell + '</td>' +
      '<td class="col-num">' + invCell + '</td>' +
      '<td class="col-num">' + (win > 0 ? '<span style="color:var(--positive);">+' + sym + money(win) + '</span>' : '<span style="color:var(--text-muted);">—</span>') + '</td>' +
      '<td class="col-num">' + fmtProfit(prof, sym) + '</td>' +
      '</tr>';
  }).join('');
  if (rows.length > PAGE_SIZE) {
    html += '<tr><td colspan="9" style="text-align:center; padding:12px;">' +
      (resultsShowAll
        ? '<button class="btn-sm btn-showmore" onclick="resultsShowAll=false; renderResultsTable(filtered);">Show Less</button>'
        : '<button class="btn-sm btn-showmore" onclick="resultsShowAll=true; renderResultsTable(filtered);">Show More (' + (rows.length - PAGE_SIZE) + ' more)</button>') +
      '</td></tr>';
  }
  tbody.innerHTML = html;
}

// ── Export CSV ─────────────────────────────────────
function exportCSV() {
  var rows = [['Date','Tournament','Site','Currency','Buy-in','Rebuys','Total Invested','Winnings','Profit']];
  filtered.forEach(function(row) {
    var r    = row._orig || row;
    var win  = r.winnings || 0;
    var inv  = getInvested(r);
    var prof = r.profit != null ? r.profit : Math.round((win - inv) * 100) / 100;
    rows.push([r.date || '', '"' + (r.name || '').replace(/"/g,'""') + '"', r.site || '', curOf(r),
      (r.buyin || 0).toFixed(2), (r.rebuys || 0), inv.toFixed(2), win.toFixed(2), prof.toFixed(2)]);
  });
  var csv = rows.map(function(r) { return r.join(','); }).join('\n');
  var a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = 'robpaaspoker-tournament-results-' + new Date().toISOString().slice(0,10) + '.csv';
  a.click();
}

// ── Init ──────────────────────────────────────────
document.querySelectorAll('table.results th')[0].classList.add('sorted-desc');
load();
