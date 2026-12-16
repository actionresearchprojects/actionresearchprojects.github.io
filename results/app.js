/* ARC field results — /results/comfort/ and /results/tanks/
 *
 * No responses live in this repository (it is public). The page asks the
 * survey's / tank sheet's own Apps Script for them, with a results code.
 * A right code returns the rows (never names) plus a 30-day pass, which is
 * kept in this browser so the code is not asked for again.
 *
 * Everything on screen is worked out here from the rows, for whichever
 * rounds are ticked in the picker. A "round" is all responses on one date.
 */
(function () {
'use strict';

var KIND = document.body.getAttribute('data-kind');           // 'comfort' | 'tanks'
var EP = window.ARC_RESULTS_ENDPOINTS || {};
var PASS_KEY = function (k) { return 'arc-results-pass-' + k; };
var SEL_KEY = 'arc-results-sel-' + KIND;
var $ = function (s, r) { return (r || document).querySelector(s); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };

/* ---------------------------------------------------------------- data in */
function call(kind, body) {
  return fetch(EP[kind], {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'},
    body: JSON.stringify(Object.assign({action: 'results'}, body))}).then(function (r) { return r.json(); });
}
function load(kind, code) {
  var pass = localStorage.getItem(PASS_KEY(kind));
  var body = code ? {code: code} : pass ? {pass: pass} : null;
  if (!body) return Promise.resolve({ok: false, error: 'no code'});
  return call(kind, body).then(function (r) {
    if (r && r.ok && r.pass) localStorage.setItem(PASS_KEY(kind), r.pass);
    if (r && !r.ok && r.error === 'expired') localStorage.removeItem(PASS_KEY(kind));
    return r;
  });
}

var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var DAY = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
var LMON = {Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
function isoDate(o) {
  var d = String(o.date || '').trim(), m;
  if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  if ((m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  if ((m = String(o.local_time || '').match(/^\w{3} (\w{3}) (\d{2}) (\d{4})/))) return m[3] + '-' + ('0' + (LMON[m[1]] + 1)).slice(-2) + '-' + m[2];
  return String(o.submitted_at || '').slice(0, 10) || 'unknown';
}
function nice(iso, withYear) {
  var p = iso.split('-'); if (p.length < 3) return iso;
  var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  return DAY[dt.getUTCDay()] + ' ' + (+p[2]) + ' ' + MON[+p[1] - 1] + (withYear ? ' ' + p[0] : '');
}
function localHM(o) { var m = String(o.local_time || '').match(/ (\d{2}:\d{2}):\d{2} /); return m ? m[1] : ''; }
function list(v) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
function has(v, x) { return list(v).indexOf(String(x)) > -1; }
function count(rows, key, multi) {
  var c = {};
  rows.forEach(function (o) { (multi ? list(o[key]) : (o[key] != null && o[key] !== '' ? [String(o[key])] : [])).forEach(function (v) { c[v] = (c[v] || 0) + 1; }); });
  return c;
}
function answered(rows, key) { return rows.filter(function (o) { return o[key] != null && o[key] !== ''; }).length; }

/* ------------------------------------------------------------ labels */
var YN = {'1': 'Yes', '0': 'No'};
var SENS = {'-3': 'Cold', '-2': 'Cool', '-1': 'A bit cool', '0': 'OK', '1': 'A bit warm', '2': 'Warm', '3': 'Hot'};
var PREF = {'-3': 'A lot colder', '-2': 'Colder', '-1': 'A bit colder', '0': 'No change', '1': 'A bit warmer', '2': 'Warmer', '3': 'A lot warmer'};
var SCALE = ['-3', '-2', '-1', '0', '1', '2', '3'];
var SCOL = {'-3': 'var(--s-3)', '-2': 'var(--s-2)', '-1': 'var(--s-1)', '0': 'var(--s0)', '1': 'var(--s1)', '2': 'var(--s2)', '3': 'var(--s3)'};
var C = {
  a_room: {living: 'Living room', bedroom: 'Bedroom', other: 'Other'},
  b_bedroom: {'1': 'Bed 1 (Mothers)', '2': 'Bed 2', '3': 'Bed 3', '4': 'Bed 4'},
  b10_covering: {'1': 'All night', '2': 'Part of night', '0': 'None'},
  b12_woke_hot_cold: {'1': 'Too hot', '2': 'Too cold', '0': 'No'},
  b12b_cover_change: {'1': 'Added a cover', '2': 'Removed a cover', '0': 'No change'},
  c18_clothing: {'1': 'Headscarf', '2': 'Light dress/kanga', '3': 'Short sleeves', '4': 'Long sleeves', '5': 'Sweater', '6': 'Long skirt/trousers', '7': 'Socks/shoes', '8': 'Bare feet'},
  c18s: {'1': 'Scarf', '2': 'Dress', '3': 'Short sl.', '4': 'Long sl.', '5': 'Sweater', '6': 'Long skirt', '7': 'Shoes', '8': 'Bare ft'},
  c19_activity: {'1': 'Sitting/schoolwork', '2': 'Walking indoors', '3': 'Chores', '4': 'Eating', '5': 'Resting/lying', '6': 'Just woken'},
  c20_outside_activity: {'1': 'Sitting/standing', '2': 'Walking slowly', '3': 'Chores/carrying', '4': 'Playing/running'},
  d21_mosquito_bother: {'0': 'Not at all', '1': 'A little', '2': 'A lot'},
  d22_where_house: {'1': 'My bedroom', '2': 'Living room', '3': 'Kitchen', '4': 'Washrooms', '5': 'Corridor', '6': 'Only outside'},
  d23_where_room: {'1': 'Near windows', '2': 'Near doors', '3': 'Near bed', '7': 'Food/bins', '4': 'Floor/corners', '6': 'Clothes/bags', '5': 'Everywhere', '0': "Don't know"},
  d24_time_of_day: {'1': 'Early morning', '2': 'Day', '3': 'Evening', '4': 'Night'},
  a5_used_in_room: {'1': 'Stove', '2': 'Iron', '3': 'TV', '4': 'Other', '0': 'None'},
  // tanks
  b15_standing_water: {'0': 'None', '1': 'Small puddles', '2': 'Surface covered'},
  b16_smell_inside: {'0': 'No smell', '1': 'Slight sewage smell', '2': 'Strong sewage smell'},
  b17_creatures: {'1': 'Flying mosquitoes', '2': 'Mosquito larvae', '3': 'Flies', '4': 'Cockroaches', '5': 'Lizards', '6': 'Earthworms', '7': 'Millipedes', '8': 'Ants', '0': 'None'},
  c20_compost_look: {'1': 'Not decomposing', '2': 'Decomposing well, not ready', '3': 'Odourless, well composted'},
  d24_metal_sheet: {'1': 'Good, little rust', '2': 'Rusty, still whole', '3': 'Rusted through'},
  a13_jar_looks: {'1': 'Clear', '2': 'Cloudy', '3': 'Brown'},
  a13_jar_smell: {'0': 'No smell', '1': 'Slight', '2': 'Strong'}
};
function lab(key, v, map) { map = map || C[key]; return v == null || v === '' ? '' : map ? (map[String(v)] || String(v)) : String(v); }
function labs(key, v, map) { return list(v).map(function (x) { return lab(key, x, map); }).join(', '); }
function who(o) {
  if (o.person_id) return o.person_id;
  if (String(o.is_custom).toLowerCase() === 'true') return 'No ID (typed name)';
  return 'No ID' + (o.app_version ? ' (app v' + o.app_version + ')' : '');
}

/* ------------------------------------------------------------ chart bits */
function divbar(c, n, labels) {
  var out = '';
  SCALE.forEach(function (k) {
    var v = c[k] || 0; if (!v) return;
    var w = 100 * v / n, ink = (k === '-1' || k === '0' || k === '1') ? '#0b0b0b' : '#fff';
    out += '<div class="seg" style="width:' + w + '%;background:' + SCOL[k] + ';color:' + ink + '" data-tip="' + esc(labels[k] + ': ' + v + ' of ' + n) + '">' + (w > 6 ? v : '') + '</div>';
  });
  return '<div class="dbar">' + out + '</div>';
}
function mean(c) { var s = 0, n = 0; Object.keys(c).forEach(function (k) { s += (+k) * c[k]; n += c[k]; }); return n ? s / n : 0; }
function legend(labels) { return '<div class="legend">' + SCALE.map(function (k) { return '<span><i style="background:' + SCOL[k] + '"></i>' + labels[k] + '</span>'; }).join('') + '</div>'; }
function hbars(pairs, n, tipUnit) {
  if (!pairs.length) return '<p class="note">No answers.</p>';
  return pairs.map(function (p) {
    return '<div class="hb"><div class="hl">' + esc(p[0]) + '</div><div class="ht"><div class="hf" style="width:' + (n ? 100 * p[1] / n : 0) + '%' + (p[1] ? '' : ';min-width:0') + '" data-tip="' + esc(p[0] + ': ' + p[1] + ' of ' + n + (tipUnit || '')) + '"></div></div><div class="hv">' + (p[2] || p[1]) + '</div></div>';
  }).join('');
}
function cntPairs(rows, key, map, multi) {
  var c = count(rows, key, multi !== false);
  return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).map(function (k) { return [lab(key, k, map), c[k]]; });
}
function stat(n, l) { return '<div class="card stat"><div class="n">' + n + '</div><div class="l">' + l + '</div></div>'; }
function flag(level, tag, html) { return '<div class="flag ' + level + '"><span class="tag ' + level + '">' + tag + '</span>' + html + '</div>'; }
function pct(a, b) { return b ? Math.round(100 * a / b) + '%' : '—'; }

/* ------------------------------------------------------------ state */
var S = {rows: [], rounds: [], sel: [], tr: {}};

function scopeInfo() {
  var sel = S.sel.slice().sort(), all = S.rounds.length, rows = selectedRows();
  var latest = S.rounds[S.rounds.length - 1];
  var label, chip;
  if (sel.length === 1) {
    label = nice(sel[0], true);
    chip = sel[0] === latest ? '<span class="chip">latest round</span>' : '<span class="chip">one round</span>';
  } else if (sel.length === all) {
    label = 'All ' + all + ' rounds · ' + nice(sel[0], true) + ' – ' + nice(sel[sel.length - 1], true);
    chip = '<span class="chip all">whole record</span>';
  } else {
    label = sel.length + ' rounds · ' + sel.map(function (d) { return nice(d); }).join(', ');
    chip = '<span class="chip all">' + sel.length + ' of ' + all + ' rounds</span>';
  }
  return {label: label, chip: chip, n: rows.length, short: sel.length === 1 ? nice(sel[0]) : (sel.length === all ? 'all rounds' : sel.length + ' rounds')};
}
function selectedRows() { return S.rows.filter(function (o) { return S.sel.indexOf(o._d) > -1; }); }
function byRound(rows) { var g = {}; rows.forEach(function (o) { (g[o._d] = g[o._d] || []).push(o); }); return g; }

/* ------------------------------------------------------------ picker */
function buildPicker() {
  var g = byRound(S.rows), noun = KIND === 'tanks' ? 'checks' : 'responses';
  var menu = $('#menu');
  menu.innerHTML = '<div class="quick"><button class="btn" data-q="latest">Latest only</button><button class="btn" data-q="all">All rounds</button></div>' +
    S.rounds.slice().reverse().map(function (d) {
      return '<label><input type="checkbox" value="' + d + '"' + (S.sel.indexOf(d) > -1 ? ' checked' : '') + '> ' + nice(d, true) + '<small>' + g[d].length + ' ' + noun + '</small></label>';
    }).join('');
  var si = scopeInfo();
  $('#pick').innerHTML = '<span>' + esc(si.short === 'all rounds' ? 'All rounds' : si.short) + ' · ' + si.n + ' ' + noun + '</span>';
}
function setSel(sel) {
  S.sel = sel.length ? sel : [S.rounds[S.rounds.length - 1]];
  try { localStorage.setItem(SEL_KEY, JSON.stringify(S.sel)); } catch (e) {}
  buildPicker(); render();
}
function wirePicker() {
  $('#pick').addEventListener('click', function (e) { e.stopPropagation(); $('#menu').classList.toggle('open'); });
  document.addEventListener('click', function (e) { if (!$('#menu').contains(e.target)) $('#menu').classList.remove('open'); });
  $('#menu').addEventListener('click', function (e) {
    var q = e.target.getAttribute && e.target.getAttribute('data-q');
    if (q === 'latest') setSel([S.rounds[S.rounds.length - 1]]);
    if (q === 'all') setSel(S.rounds.slice());
    if (q) e.stopPropagation();
  });
  $('#menu').addEventListener('change', function () {
    setSel([].slice.call(document.querySelectorAll('#menu input:checked')).map(function (i) { return i.value; }));
    $('#menu').classList.add('open');
  });
}

/* ------------------------------------------------------------ tooltip */
function wireTips() {
  var t = $('#tip');
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) { t.style.display = 'none'; return; }
    t.textContent = el.getAttribute('data-tip'); t.style.display = 'block';
  });
  document.addEventListener('mousemove', function (e) {
    if (t.style.display === 'block') { t.style.left = Math.min(e.clientX + 12, innerWidth - 270) + 'px'; t.style.top = (e.clientY + 14) + 'px'; }
  });
}

/* ================================================================ COMFORT */
// Automatic reading of the Swahili free text. Rough on purpose, and labelled
// as such on the page: the words themselves are always shown alongside.
function says(txt) {
  // drop negated temperature words first: "hakuna joto sana" = not too hot
  var t = String(txt || '').toLowerCase().replace(/\b(hakuna|hakina|haina|haikua|halikua|hakukua|sio|si|wala)\s+(\S+\s+)?(joto|baridi)/g, ' ')
    .replace(/\b(joto|baridi)\s+(\S+\s+){0,2}(haikua|halikua|hakukua)\b/g, ' ')    // "joto lilikua halikua kali" = it wasn't hot
    .replace(/\b(joto|baridi)\s+(la|ya)\s+wastani\b/g, ' ');   // "joto la wastani" = moderate warmth
  return {cold: /baridi/.test(t), warm: /joto/.test(t), wind: /upepo/.test(t), very: /\bsana\b/.test(t),
          health: /kohoa|kifua|afya|kiafya|ugua|mgonjwa|homa/.test(t)};
}
function wordsGroup(o) {
  var s = says((o.c13_feel_words || '') + ' ' + (o.c14_more_detail || ''));
  if (s.cold && s.wind) return 'Cool/cold, from the wind';
  if (s.cold) return 'Cool/cold, other reason';
  if (s.warm) return 'Warm/hot';
  if (s.wind) return 'Breezy, no temperature word';
  return 'Neither (e.g. “fine”, “normal”)';
}
function fanReason(o) {
  var s = says(o.b8_why_no_fan);
  if (s.health) return 'Health (coughing, chest, unwell)';
  if (s.cold) return 'It was cold';
  if (!String(o.b8_why_no_fan || '').trim()) return 'No reason given';
  return 'Weather fine / not hot';
}
function mismatch(o) {
  var a = says(o.c13_feel_words), b = says(o.c14_more_detail), v = +o.c15_sensation_now;
  if (o.c15_sensation_now == null || o.c15_sensation_now === '') return '';
  if (a.cold && !a.warm && v >= 0) return 'wrote “' + o.c13_feel_words.trim() + '” but picked “' + SENS[o.c15_sensation_now] + '”';
  if (a.warm && !a.cold && v <= 0) return 'wrote “' + o.c13_feel_words.trim() + '” but picked “' + SENS[o.c15_sensation_now] + '”';
  if (b.very && b.warm && v <= 0) return 'wrote “' + o.c14_more_detail.trim() + '” but picked “' + SENS[o.c15_sensation_now] + '”';
  if (b.very && b.cold && v >= 0) return 'wrote “' + o.c14_more_detail.trim() + '” but picked “' + SENS[o.c15_sensation_now] + '”';
  return '';
}
function trWord(o, key) {
  var t = S.tr[o.uid] || {}, en = t[key + '_en'];
  var sw = String(o[key] || '').trim();
  if (!sw) return '<span class="nil">—</span>';
  return '<span class="sw">' + esc(sw) + '</span>' + (en ? '<span class="en">' + esc(en) + '</span>' : '');
}

function comfortListing(rows, si) {
  var cols = [
    ['#', function (o, i) { return i + 1; }], ['Who', function (o) { return esc(who(o)); }],
    ['Mode', function (o) { return o.mode === 'self' ? 'Self' : 'Asked by ' + esc(String(o.asked_by || '').trim() || '?'); }],
    ['Sent', function (o) { return localHM(o); }], ['Room now', function (o) { return lab('a_room', o.a_room); }],
    ['Sleeps in', function (o) { return lab('b_bedroom', o.b_bedroom); }],
    ['Bedroom last night', function (o) { return lab('', o.b6_bedroom_last_night, SENS); }],
    ['Fan', function (o) { return lab('', o.b7_used_fan, YN); }], ['Net', function (o) { return lab('', o.b9_bed_net, YN); }],
    ['Covered', function (o) { return lab('b10_covering', o.b10_covering); }],
    ['Slept well', function (o) { return lab('', o.b11_slept_well, YN); }],
    ['Woke hot/cold', function (o) { var w = lab('b12_woke_hot_cold', o.b12_woke_hot_cold); return o.b12b_cover_change ? w + ' (' + lab('b12b_cover_change', o.b12b_cover_change).toLowerCase() + ')' : w; }],
    ['Feels now', function (o) { return lab('', o.c15_sensation_now, SENS); }],
    ['Would like', function (o) { return lab('', o.c16_preference, PREF); }],
    ['Comfy', function (o) { return lab('', o.c17_comfortable, YN); }],
    ['Wearing', function (o) { return labs('', o.c18_clothing, C.c18s); }, 'wrap'],
    ['Layers', function (o) { return o.c18_layers || ''; }],
    ['Last 30 min', function (o) { return lab('c19_activity', o.c19_activity); }],
    ['Outside before', function (o) { return o.c20_went_outside === '0' ? 'No' : o.c20_went_outside === '1' ? 'Yes – ' + lab('c20_outside_activity', o.c20_outside_activity) : ''; }],
    ['Mosquitoes bother', function (o) { return lab('d21_mosquito_bother', o.d21_mosquito_bother); }],
    ['Mosquitoes where', function (o) { return labs('d22_where_house', o.d22_where_house); }],
    ['Where in room', function (o) { return labs('d23_where_room', o.d23_where_room); }],
    ['When', function (o) { return labs('d24_time_of_day', o.d24_time_of_day); }],
    ['Mins', function (o) { var m = Math.round((+o.duration_seconds || 0) / 60); return m > 30 ? '<span class="bad">' + m + '</span>' : m; }]
  ];
  var g = byRound(rows), days = Object.keys(g).sort(), multi = days.length > 1, idx = 0, body = '', words = '', obs = [];
  days.forEach(function (d) {
    var head = '<tr class="round"><th colspan="' + cols.length + '">' + nice(d, true) + ' · ' + g[d].length + ' responses</th></tr>';
    var whead = '<tr class="round"><th colspan="7">' + nice(d, true) + '</th></tr>';
    if (multi) { body += head; words += whead; }
    g[d].sort(function (a, b) { return String(a.submitted_at).localeCompare(String(b.submitted_at)); }).forEach(function (o) {
      body += '<tr>' + cols.map(function (c) { return '<td' + (c[2] ? ' class="wrap"' : '') + '>' + (c[1](o, idx) === '' ? '<span class="nil">—</span>' : c[1](o, idx)) + '</td>'; }).join('') + '</tr>';
      words += '<tr><td>' + (idx + 1) + '</td><td>' + esc(who(o)) + '</td><td>' + trWord(o, 'b8_why_no_fan') + '</td><td>' + trWord(o, 'c13_feel_words') +
        '</td><td>' + trWord(o, 'c14_more_detail') + '</td><td>' + trWord(o, 'd25_seasonal') + '</td><td>' + trWord(o, 'e_notes') + '</td></tr>';
      if (o.a1_doors_open || o.a2_people) obs.push(nice(d) + ', ' + who(o) + ': ' + (o.a1_doors_open || '?') + ' doors open, ' + (o.a2_people || '?') + ' people, ' + (o.a3_fans_on || '0') + ' fans on, ' + (o.a4_curtains_closed || '0') + ' curtains closed' + (o.a5_used_in_room ? ', used: ' + labs('a5_used_in_room', o.a5_used_in_room) : ''));
      idx++;
    });
  });
  var anyTr = rows.some(function (o) { return S.tr[o.uid]; });
  return '<section class="part"><div class="kicker">Part 1 · The responses as they are · ' + si.chip + '</div>' +
    '<h1>House 5 comfort survey: ' + esc(si.label) + '</h1>' +
    '<p class="sub">' + rows.length + ' responses' + (multi ? ', grouped by round' : '') + '. Names are never sent to this page; people appear by roster ID. ▲ = form open for more than half an hour.</p>' +
    '<div class="scroll"><table class="list nw"><thead><tr>' + cols.map(function (c) { return '<th>' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
    (obs.length ? '<p class="note"><b>Room observations (only on forms Glory asked, not self-filled):</b> ' + esc(obs.join(' · ')) + '</p>' : '') +
    '<h2 class="newpage">Their own words</h2><p class="sub">Exactly as typed' + (anyTr ? ', with the English translation underneath in grey where one has been added to the sheet’s Translations tab' : '. English translations appear here once they are added to the survey sheet’s Translations tab') + '. Row numbers match the table above.</p>' +
    '<div class="scroll"><table class="list"><thead><tr><th>#</th><th>Who</th><th>Why no fan</th><th>How do you feel in this room? (before any options)</th><th>Say more: how hot or cold, and why</th><th>When are mosquitoes worse?</th><th>Anything else</th></tr></thead><tbody>' + words + '</tbody></table></div></section>';
}

function comfortMeaning(rows, si) {
  var n = rows.length, g = byRound(S.rows), allDays = S.rounds;
  var one = S.sel.length === 1;
  var cnt = function (k, v) { return rows.filter(function (o) { return String(o[k]) === String(v); }).length; };
  var comfy = cnt('c17_comfortable', 1), slept = cnt('b11_slept_well', 1), net = cnt('b9_bed_net', 1), fan = cnt('b7_used_fan', 1);
  var okNow = cnt('c15_sensation_now', 0), aNow = answered(rows, 'c15_sensation_now');
  var groups = {}; rows.forEach(function (o) { var k = wordsGroup(o); groups[k] = (groups[k] || 0) + 1; });
  var coldWords = (groups['Cool/cold, from the wind'] || 0) + (groups['Cool/cold, other reason'] || 0);
  var noFan = rows.filter(function (o) { return o.b7_used_fan === '0'; });
  var reasons = {}; noFan.forEach(function (o) { var r = fanReason(o); reasons[r] = (reasons[r] || 0) + 1; });
  var health = noFan.filter(function (o) { return fanReason(o).indexOf('Health') === 0; });

  // trend rows: the ticked rounds; with one ticked, every round for context, the ticked one highlighted
  function trend(key, labels) {
    var days = one ? allDays : S.sel.slice().sort();
    return days.map(function (d) {
      var L = g[d], c = count(L, key), m = Object.keys(c).reduce(function (s, k) { return s + c[k]; }, 0);
      if (!m) return '';
      return '<div class="trow' + (one && d !== S.sel[0] ? ' dim' : '') + '"><div class="tl">' + nice(d) + '<small>' + m + ' answers</small></div>' + divbar(c, m, labels) + '<div class="tm" data-tip="average, −3 cold … +3 hot">' + (mean(c) >= 0 ? '+' : '') + mean(c).toFixed(1) + '</div></div>';
    }).join('');
  }
  var trendNote = one ? 'Every round is shown for context; rounds outside your selection are faded.' : 'One bar per selected round.';
  var fanRate = (one ? allDays : S.sel.slice().sort()).map(function (d) {
    var L = g[d], u = L.filter(function (o) { return o.b7_used_fan === '1'; }).length;
    return '<div class="hb' + (one && d !== S.sel[0] ? '" style="opacity:.45' : '') + '"><div class="hl">' + nice(d) + '</div><div class="ht"><div class="hf" style="width:' + (100 * u / L.length) + '%' + (u ? '' : ';min-width:0') + '" data-tip="' + u + ' of ' + L.length + ' used a fan"></div></div><div class="hv">' + u + ' of ' + L.length + '</div></div>';
  }).join('');

  // bedrooms
  var beds = ['1', '2', '3', '4'].map(function (b) {
    var L = rows.filter(function (o) { return o.b_bedroom === b && o.b6_bedroom_last_night !== undefined; }).sort(function (x, y) { return x.b6_bedroom_last_night - y.b6_bedroom_last_night; });
    return '<div class="bedrow"><div class="hl">' + C.b_bedroom[b] + '</div><div class="dots">' + L.map(function (o) {
      return '<span class="dot" style="background:' + SCOL[o.b6_bedroom_last_night] + '" data-tip="' + esc(who(o) + ' · ' + nice(o._d) + ': ' + SENS[o.b6_bedroom_last_night]) + '"></span>'; }).join('') + '</div><div class="hv">' + L.length + '</div></div>';
  }).join('');

  var mm = rows.map(function (o) { var m = mismatch(o); return m ? '<li><b>' + esc(who(o)) + '</b>' + (one ? '' : ' (' + nice(o._d) + ')') + ' ' + esc(m) + '</li>' : ''; }).join('');
  var bothered = rows.filter(function (o) { return +o.d21_mosquito_bother > 0; });
  var wokeCold = cnt('b12_woke_hot_cold', 2), wokeHot = cnt('b12_woke_hot_cold', 1);
  var outside = cnt('c20_went_outside', 1), playing = rows.filter(function (o) { return o.c20_outside_activity === '4'; }).length;
  var sc = '<span class="chip' + (one ? '' : ' all') + '">' + esc(si.short) + ' · ' + n + '</span>';

  var html = '<section class="part"><div class="kicker">Part 2 · What the responses mean · ' + si.chip + '</div>' +
    '<h1>Comfort: ' + esc(si.label) + '</h1>' +
    '<p class="sub">Everything below is worked out from the ' + n + ' responses in your selection, unless a chart says it shows every round.</p>' +
    '<div class="grid g4">' +
      stat(comfy + ' / ' + n, 'said they were comfortable right now') +
      stat(okNow + ' / ' + aNow, 'picked “OK” on the 7-point scale for how the room feels') +
      stat(fan + ' / ' + n, 'used a fan last night' + (health.length ? '. ' + health.length + ' of those without one gave a health reason' : '')) +
      stat(coldWords + ' / ' + n, 'used a cold/cool word (baridi) in their own description') +
    '</div>' +
    '<div class="grid g2" style="margin-top:12px"><div class="card">' +
      '<h3 style="margin-top:0">How the room feels right now ' + (one ? '<span class="chip all">every round</span>' : sc) + '</h3>' + legend(SENS) + trend('c15_sensation_now', SENS) +
      '<p class="note">' + trendNote + ' The number on the right is the average (−3 cold … +3 hot).</p>' +
      '<h3>How their bedroom felt last night ' + (one ? '<span class="chip all">every round</span>' : sc) + '</h3>' + trend('b6_bedroom_last_night', SENS) +
      '<h3>Fan use last night ' + (one ? '<span class="chip all">every round</span>' : sc) + '</h3>' + fanRate +
    '</div><div class="card">' +
      '<h3 style="margin-top:0">What they said in their own words ' + sc + '</h3>' +
      hbars(Object.keys(groups).sort(function (a, b) { return groups[b] - groups[a]; }).map(function (k) { return [k, groups[k]]; }), n) +
      '<p class="note">Sorted automatically by keyword in the Swahili: baridi = cold/cool, joto = warm, upepo = wind. Rough, so check the words in Part 1 before quoting.</p>' +
      (mm ? '<h3>Words and scale don’t match</h3><ul class="note">' + mm + '</ul>' : '') +
      '<h3>Why no fan last night ' + sc + '</h3>' +
      hbars(Object.keys(reasons).sort(function (a, b) { return reasons[b] - reasons[a]; }).map(function (k) { return [k, reasons[k]]; }), noFan.length) +
      '<p class="note">Out of the ' + noFan.length + ' who didn’t use a fan. Sorted by keyword like the chart above.' +
      (health.length ? ' Health reasons: ' + esc(health.map(who).join(', ')) + '. If fans are thought to cause chest illness, they won’t be used in hot spells either.' : '') + '</p>' +
    '</div></div>' +
    '<h2 class="newpage">Bedrooms, sleep, clothing and mosquitoes ' + sc + '</h2>' +
    '<div class="grid g3"><div class="card">' +
      '<h3 style="margin-top:0">Last night, by bedroom (one dot per response)</h3>' + legend(SENS) + beds +
      '<p class="note">Hover a dot for who and when.' + (one ? '' : ' Across several rounds the same girl appears once per round.') + '</p>' +
      '<h3>Sleep</h3>' + hbars([['Slept well', slept], ['Used a bed net', net], ['Covered all night', cnt('b10_covering', 1)], ['Covered part of night', cnt('b10_covering', 2)], ['Woke too cold', wokeCold], ['Woke too hot', wokeHot]], n) +
    '</div><div class="card">' +
      '<h3 style="margin-top:0">What they were wearing</h3>' + hbars(cntPairs(rows, 'c18_clothing', C.c18_clothing), n) +
      '<h3>Last 30 minutes</h3>' + hbars(cntPairs(rows, 'c19_activity', null, false), n) +
      '<p class="note">' + outside + ' of ' + n + ' had been outside in the half hour before (' + playing + ' playing or running), which can make a room feel cooler on coming in.</p>' +
    '</div><div class="card">' +
      '<h3 style="margin-top:0">Mosquitoes last night</h3>' + hbars([['Not at all', cnt('d21_mosquito_bother', 0)], ['A little', cnt('d21_mosquito_bother', 1)], ['A lot', cnt('d21_mosquito_bother', 2)]], n) +
      (bothered.length ? '<p class="note">Bothered: ' + esc(bothered.map(function (o) { return who(o) + (one ? '' : ' (' + nice(o._d) + ')'); }).join(', ')) + '.</p>' : '') +
      '<h3>Where in the house they notice them</h3>' + hbars(cntPairs(rows, 'd22_where_house'), answered(rows, 'd22_where_house')) +
      '<h3>Where in a room</h3>' + hbars(cntPairs(rows, 'd23_where_room'), answered(rows, 'd23_where_room')) +
      '<h3>When</h3>' + hbars(cntPairs(rows, 'd24_time_of_day'), answered(rows, 'd24_time_of_day')) +
    '</div></div>' + quickRead(comfortTakeaways(rows)) + comfortChecks(rows, one) + '</section>';
  return html;
}

function comfortChecks(rows, one) {
  var out = '', g = byRound(rows);
  Object.keys(g).sort().forEach(function (d) {
    var seen = {};
    g[d].forEach(function (o) { if (o.person_id) (seen[o.person_id] = seen[o.person_id] || []).push(o); });
    Object.keys(seen).forEach(function (id) {
      if (seen[id].length > 1) out += flag('ser', 'Duplicate', '<b>' + esc(id) + ' appears ' + seen[id].length + ' times on ' + nice(d) + '</b> (sent ' + seen[id].map(localHM).join(', ') + '). Keep one before averaging; the counts above include all of them.');
    });
  });
  var noid = rows.filter(function (o) { return !o.person_id; });
  if (noid.length) out += flag('warn', 'No ID', '<b>' + noid.length + ' response' + (noid.length > 1 ? 's have' : ' has') + ' no roster ID:</b> ' + esc(noid.map(function (o) { return who(o) + ', ' + nice(o._d); }).join(' · ')) + '. A typed name means someone not on the Roster tab (add her if she’s new). An app version below 2.7 means a phone or offline copy is out of date.');
  var vers = rows.map(function (o) { return o.app_version; }).filter(Boolean).sort(function (a, b) { return parseFloat(b) - parseFloat(a); });
  var newest = vers[0], old = rows.filter(function (o) { return o.app_version && o.app_version !== newest && o._d >= '2026-11-08'; });
  if (old.length) out += flag('warn', 'Old app', '<b>' + old.length + ' response' + (old.length > 1 ? 's' : '') + ' since 8 Nov came from an older app version</b> (' + esc(old.map(function (o) { return 'v' + o.app_version + ', ' + nice(o._d); }).join(' · ')) + ').');
  var long = rows.filter(function (o) { return +o.duration_seconds > 1800; });
  if (long.length) out += flag('warn', 'Long form', '<b>' + long.length + ' form' + (long.length > 1 ? 's were' : ' was') + ' open over half an hour</b> (' + esc(long.map(function (o) { return who(o) + ' ' + Math.round(o.duration_seconds / 60) + ' min'; }).join(', ')) + '). Probably left open, but the answers may not all be about the same moment.');
  var self = rows.filter(function (o) { return o.mode === 'self'; }).length;
  if (self) out += flag('warn', 'Mode', '<b>' + self + ' of ' + rows.length + ' were self-filled.</b> Self-filled forms skip the room observations (doors, people, fans, curtains), and answers may bunch at “OK” more than when Glory asks.');
  if (!out) out = flag('good', 'Clean', 'No duplicates, missing IDs, old app versions or long-open forms in this selection.');
  return '<div class="keep"><h2>Data checks before quoting these numbers</h2>' + out + '</div>';
}

/* ------------------------------------------------ quick read (automatic) */
// Light conclusions from simple rules. Kept folded away at the foot of Part 2:
// prompts to look closer, not findings.
function quickRead(items) {
  if (!items.length) return '';
  return '<details class="quick card"><summary><b>Quick read</b> <span class="note">· ' + items.length + ' light conclusions, worked out automatically · click to open</span></summary><ul>' +
    items.map(function (t) { return '<li>' + t + '</li>'; }).join('') +
    '</ul><p class="note">Made by simple rules from the responses in your selection. Treat them as pointers to look closer at, not findings, and check them against Part 1.</p></details>';
}
function frac(a, b) { return b ? a / b : 0; }
function ids(L) { var u = []; L.map(who).forEach(function (w) { if (u.indexOf(w) < 0) u.push(w); }); return esc(u.join(', ')); }

function comfortTakeaways(rows) {
  var out = [], n = rows.length; if (!n) return out;
  var is = function (k, v) { return rows.filter(function (o) { return String(o[k]) === String(v); }); };
  var aNow = answered(rows, 'c15_sensation_now'), okNow = is('c15_sensation_now', 0).length;
  var cold = 0, warm = 0, wind = 0;
  rows.forEach(function (o) { var g = wordsGroup(o); if (/^Cool/.test(g)) cold++; if (/^Warm/.test(g)) warm++; if (/wind/.test(g)) wind++; });

  var notComfy = is('c17_comfortable', 0);
  out.push(notComfy.length ? notComfy.length + ' of ' + n + ' said they weren’t comfortable (' + ids(notComfy) + ').' : 'Everyone (' + n + ') said they were comfortable.');

  var c = count(rows, 'c15_sensation_now'), m = mean(c);
  if (frac(okNow, aNow) >= 0.7 && frac(cold + warm, n) >= 0.5) {
    var parts = [];
    if (cold) parts.push(cold + ' called it cool or cold' + (wind >= cold / 2 ? ' (mostly because of the wind)' : ''));
    if (warm) parts.push(warm + ' called it warm or hot');
    out.push('Most picked “OK” on the scale (' + okNow + ' of ' + aNow + '), but in their own words ' + parts.join(' and ') + '. The 7-point scale may be flattening real differences.');
  } else if (aNow) {
    out.push('On the scale the room felt ' + (m <= -0.7 ? 'on the cool side' : m >= 0.7 ? 'on the warm side' : 'about neutral') + ' on average (' + (m >= 0 ? '+' : '') + m.toFixed(1) + ' from −3 cold to +3 hot).');
  }
  var wantC = rows.filter(function (o) { return +o.c16_preference < 0; }).length, wantW = rows.filter(function (o) { return +o.c16_preference > 0; }).length;
  if (frac(wantC + wantW, answered(rows, 'c16_preference')) >= 0.3) out.push((wantC >= wantW ? wantC + ' would like it colder' : wantW + ' would like it warmer') + ' (' + wantC + ' colder, ' + wantW + ' warmer, the rest no change).');

  // change against the round before (one round ticked) or across the ticked rounds
  var days = S.sel.slice().sort(), g = byRound(S.rows), a, b;
  if (days.length === 1) { var i = S.rounds.indexOf(days[0]); if (i > 0) { a = S.rounds[i - 1]; b = days[0]; } }
  else { a = days[0]; b = days[days.length - 1]; }
  if (a && b) {
    var A = g[a], B = g[b], ch = [];
    var ma = mean(count(A, 'c15_sensation_now')), mb = mean(count(B, 'c15_sensation_now'));
    if (Math.abs(mb - ma) >= 0.5) ch.push('the room felt ' + (mb > ma ? 'warmer' : 'cooler') + ' on the scale (' + (ma >= 0 ? '+' : '') + ma.toFixed(1) + ' → ' + (mb >= 0 ? '+' : '') + mb.toFixed(1) + ')');
    var fa = frac(A.filter(function (o) { return o.b7_used_fan === '1'; }).length, A.length), fb = frac(B.filter(function (o) { return o.b7_used_fan === '1'; }).length, B.length);
    if (Math.abs(fb - fa) >= 0.3) ch.push('fan use went ' + (fb > fa ? 'up' : 'down') + ' (' + pct(fa * A.length, A.length) + ' → ' + pct(fb * B.length, B.length) + ')');
    var ba = frac(A.filter(function (o) { return +o.d21_mosquito_bother > 0; }).length, A.length), bb = frac(B.filter(function (o) { return +o.d21_mosquito_bother > 0; }).length, B.length);
    if (Math.abs(bb - ba) >= 0.1) ch.push('more were bothered by mosquitoes'.replace('more', bb > ba ? 'more' : 'fewer') + ' (' + pct(ba * A.length, A.length) + ' → ' + pct(bb * B.length, B.length) + ')');
    out.push(ch.length ? (days.length === 1 ? 'Compared with the round before (' + nice(a) + '): ' : 'From ' + nice(a) + ' to ' + nice(b) + ': ') + ch.join('; ') + '.' : 'Not much change from ' + nice(a) + ' to ' + nice(b) + ' in how the room felt, fan use or mosquitoes.');
  }

  var multiRounds = Object.keys(byRound(rows)).length > 1;
  var noFan = is('b7_used_fan', 0), health = noFan.filter(function (o) { return fanReason(o).indexOf('Health') === 0; });
  if (frac(noFan.length, n) >= 0.8 && health.length) out.push('Hardly anyone used a fan, and ' + health.length + (multiRounds ? ' answers gave' : ' gave') + ' a health worry as the reason (' + ids(health) + '). Worth a conversation before the hot season, or fans may go unused when they’re needed.');
  else if (frac(n - noFan.length, n) >= 0.6) out.push('Most used a fan last night (' + (n - noFan.length) + ' of ' + n + ').');

  var wc = is('b12_woke_hot_cold', 2).length, wh = is('b12_woke_hot_cold', 1).length;
  if (wc + wh >= 2 || frac(wc + wh, n) >= 0.15) out.push((wc + wh) + ' woke in the night because of temperature (' + wc + ' too cold, ' + wh + ' too hot).');

  // same room, same night, very different answers
  var spread = [], gr = byRound(rows), multiR = Object.keys(gr).length > 1;
  Object.keys(gr).sort().forEach(function (d) {
    ['1', '2', '3', '4'].forEach(function (bd) {
      var L = gr[d].filter(function (o) { return o.b_bedroom === bd && o.b6_bedroom_last_night !== undefined && o.b6_bedroom_last_night !== ''; });
      if (L.length < 3) return;
      var v = L.map(function (o) { return +o.b6_bedroom_last_night; }), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
      if (hi - lo >= 3) spread.push(C.b_bedroom[bd] + (multiR ? ' (' + nice(d) + ')' : '') + ': ' + SENS[lo].toLowerCase() + ' to ' + SENS[hi].toLowerCase());
    });
  });
  if (spread.length) out.push('Girls in the same bedroom on the same night answered very differently: ' + esc(spread.join('; ')) + '. Where each bed sits (window, door, fan) may matter more than the room as a whole.');

  var bothered = rows.filter(function (o) { return +o.d21_mosquito_bother > 0; }).length;
  var wh2 = count(rows, 'd22_where_house', true), tod = count(rows, 'd24_time_of_day', true), nw = answered(rows, 'd22_where_house'), nt = answered(rows, 'd24_time_of_day');
  var topW = Object.keys(wh2).sort(function (x, y) { return wh2[y] - wh2[x]; })[0], topT = Object.keys(tod).sort(function (x, y) { return tod[y] - tod[x]; })[0];
  if (topW && frac(wh2[topW], nw) >= 0.4) out.push('Mosquitoes: ' + (bothered ? bothered + ' of ' + n + ' were bothered ' + (multiRounds ? 'on the night before their survey' : 'last night') + '. They’re' : 'nobody was bothered ' + (multiRounds ? 'on the night before their survey' : 'last night') + ', but they’re') + ' noticed most in the ' + C.d22_where_house[topW].toLowerCase() + (topT && frac(tod[topT], nt) >= 0.5 ? ', ' + (topT === '4' ? 'at night' : 'in the ' + C.d24_time_of_day[topT].toLowerCase()) : '') + '. That’s where screens or checks would help most.');

  var self = is('mode', 'self').length;
  if (frac(self, n) >= 0.5) out.push('Caveat: ' + self + ' of ' + n + ' filled the form in themselves, which can make answers bunch in the middle of the scale.');
  return out;
}

function tankTakeaways(rows, latest, tanks, idsT) {
  var out = [], N = latest.length; if (!N) return out;
  var worst = latest.map(function (o) { var f = tankIssues(o); return {o: o, crit: f.filter(function (x) { return x[0] === 'crit'; }).length, all: f.length}; })
    .sort(function (a, b) { return b.crit - a.crit || b.all - a.all; })[0];
  if (worst && worst.all) out.push('Tank ' + esc(worst.o.tank) + ' needs attention first: ' + worst.all + ' issue' + (worst.all > 1 ? 's' : '') + (worst.crit ? ', ' + worst.crit + ' urgent' : '') + ' at its latest check.');
  var dry = latest.filter(function (o) { return o.b15_standing_water === '2' && o.rain_2days === '0'; });
  if (dry.length) out.push('Tank ' + dry.map(function (o) { return esc(o.tank); }).join(', ') + ' had water covering the surface with no heavy rain in the two days before, which points to a drainage problem rather than a rain surge.');
  var alien = latest.filter(function (o) { return o.b18_alien_objects; });
  if (N >= 2 && alien.length === N) out.push('Every tank had rubbish in it. That points to a habit (what gets flushed or dropped in) rather than a fault in one tank, so it’s a conversation with the house rather than a repair.');
  else if (alien.length) out.push(alien.length + ' of ' + N + ' tanks had things in them that shouldn’t be there.');
  var outOK = latest.filter(outsideOK), inside = latest.filter(function (o) { return tankIssues(o).some(function (f) { return f[0] !== 'warn' || /smell|Compost/.test(f[1]); }); });
  if (outOK.length === N && inside.length) out.push('The outsides all look healthy while the problems are inside, so a lid-on look alone would miss them. Lifting the lid matters.');
  var comp = latest.filter(function (o) { return o.c20_compost_look === '1'; });
  if (comp.length) out.push('Compost isn’t breaking down in ' + comp.length + ' of ' + N + ' tanks. Worth checking it’s being raked behind the divider.');
  // over time, per tank
  var multi = idsT.filter(function (t) { return tanks[t].length > 1; });
  if (multi.length) {
    multi.forEach(function (t) {
      var L = tanks[t].slice().sort(function (a, b) { return a._d.localeCompare(b._d); }), f = L[0], l = L[L.length - 1];
      var fw = +f.b15_standing_water || 0, lw = +l.b15_standing_water || 0;
      if (lw < fw) out.push('Tank ' + esc(t) + ': standing water has improved (' + lab('b15_standing_water', f.b15_standing_water).toLowerCase() + ' on ' + nice(f._d) + ' → ' + lab('b15_standing_water', l.b15_standing_water).toLowerCase() + ' on ' + nice(l._d) + ').');
      else if (lw > fw) out.push('Tank ' + esc(t) + ': standing water has got worse (' + lab('b15_standing_water', f.b15_standing_water).toLowerCase() + ' → ' + lab('b15_standing_water', l.b15_standing_water).toLowerCase() + ').');
      else if (lw === 2) out.push('Tank ' + esc(t) + ' has had water covering the surface at every check since ' + nice(f._d) + '. It isn’t clearing on its own.');
    });
  } else {
    out.push('Only one check per tank so far, so no trends yet. The next round will show whether ' + (dry.length ? 'the standing water in Tank ' + dry.map(function (o) { return esc(o.tank); }).join(', ') + ' persists' : 'these problems persist') + '.');
  }
  return out;
}

/* ================================================================ TANKS */
var TQ = [
  ['Checked by', 'checked_by'], ['Date / time', '_when'], ['Heavy rain in last 2 days', 'rain_2days', YN],
  ['A1 Coir lid damaged', 'a1_lid_damaged', YN], ['A2 Coir lid missing', 'a2_lid_missing', YN],
  ['A3 Coir in lid topped up', 'a3_coir_topped_up', YN], ['A4 Unusually full (rain only)', 'a4_unusually_full', YN],
  ['A5 Block walls leaking', 'a5_walls_leaking', YN], ['A5 Where', 'a5_leak_where'],
  ['A6 Plants healthy', 'a6_plants_healthy', YN], ['A7 Smell outside', 'a7_smell_outside', YN],
  ['A8 Animal damage', 'a8_animal_damage', YN], ['A9 Insect signs outside', 'a9_insect_signs', YN],
  ['A10 Mosquitoes outside', 'a10_mosquitoes_outside', YN], ['A11 Flies outside', 'a11_flies_outside', YN],
  ['A12 Plant growth (0 normal – 5 exceptional)', 'a12_plant_growth'], ['A13 Water in trench', 'a13_trench_water', YN],
  ['A13 Jar test: looks', 'a13_jar_looks', 'M'], ['A13 Jar test: smell', 'a13_jar_smell'],
  ['A14 Oily film', 'a14_oily_film', YN], ['A14 Film starts', 'a14_film_where'],
  ['B15 Standing water', 'b15_standing_water'], ['B15 Depth', 'b15_depth_cm'], ['B16 Smell inside', 'b16_smell_inside'],
  ['B17 Creatures inside', 'b17_creatures', 'M'], ['B17 Other', 'b17_other'], ['B18 Alien objects', 'b18_alien_objects'],
  ['C19 Last raked behind divider', 'c19_last_raked'], ['C20 Compost looks', 'c20_compost_look'],
  ['D Yearly re-set today', 'd_yearly_reset', YN], ['D21 Last year’s compost removed', 'd21_compost_removed', YN],
  ['D22 This year’s raked behind divider', 'd22_raked', YN], ['D23 Sand + coir layers replaced', 'd23_layers_replaced', YN],
  ['D24 Metal sheet', 'd24_metal_sheet'], ['E Anything else', 'e_notes'], ['Time taken', 'duration_seconds']
];
var BAD1 = {a1_lid_damaged: '1', a2_lid_missing: '1', a3_coir_topped_up: '0', a4_unusually_full: '1', a5_walls_leaking: '1', a6_plants_healthy: '0',
  a7_smell_outside: '1', a8_animal_damage: '1', a9_insect_signs: '1', a10_mosquitoes_outside: '1', a11_flies_outside: '1', a14_oily_film: '1'};
function isBad(k, v) {
  return BAD1[k] === v || (k === 'b15_standing_water' && v !== '0') || (k === 'b16_smell_inside' && v !== '0') ||
    (k === 'b17_creatures' && (has(v, 1) || has(v, 2))) || (k === 'c20_compost_look' && v === '1') || k === 'b18_alien_objects' ||
    (k === 'a13_jar_looks' && has(v, 3)) || (k === 'a13_jar_smell' && v === '2') || (k === 'd24_metal_sheet' && v === '3');
}
function tcell(o, q) {
  var k = q[1], v = o[k];
  if (k === '_when') return nice(o._d) + ' · ' + (o.time || localHM(o));
  if (v == null || v === '') return '<span class="nil">—</span>';
  var t = q[2] === 'M' ? labs(k, v) : q[2] ? lab(k, v, q[2]) : k === 'duration_seconds' ? Math.round(v / 60) + ' min' : k === 'b15_depth_cm' ? v + ' cm' :
    k === 'c19_last_raked' && /^\d{4}-\d{2}/.test(v) ? MON[+v.slice(5, 7) - 1] + ' ' + v.slice(0, 4) : lab(k, v);
  return isBad(k, v) ? '<span class="bad">' + esc(t) + '</span>' : esc(t);
}
function tankListing(rows, si) {
  rows = rows.slice().sort(function (a, b) { return a._d.localeCompare(b._d) || String(a.tank).localeCompare(String(b.tank), undefined, {numeric: true}); });
  var multi = S.sel.length > 1;
  var head = '<tr><th></th>' + rows.map(function (o) { return '<th>Tank ' + esc(o.tank) + (multi ? '<br><span style="font-weight:400">' + nice(o._d) + '</span>' : '') + '</th>'; }).join('') + '</tr>';
  var body = TQ.map(function (q) { return '<tr><th scope="row">' + q[0] + '</th>' + rows.map(function (o) { return '<td>' + tcell(o, q) + '</td>'; }).join('') + '</tr>'; }).join('');
  var sites = {}; rows.forEach(function (o) { if (o.site) sites[o.site] = 1; });
  var by = {}; rows.forEach(function (o) { if (o.checked_by) by[o.checked_by] = 1; });
  return '<section class="part"><div class="kicker">Part 1 · The responses as they are · ' + si.chip + '</div>' +
    '<h1>Tank monitoring: ' + esc(si.label) + '</h1>' +
    '<p class="sub">' + rows.length + ' tank checks · ' + esc(Object.keys(sites).join(', ')) + ' · checked by ' + esc(Object.keys(by).join(', ')) + '. One column per check. ▲ = an answer the form itself treats as a problem.</p>' +
    '<div class="scroll"><table class="list tall"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div></section>';
}

function tankIssues(o) {
  var f = [];
  var cre = list(o.b17_creatures);
  if (o.b15_standing_water === '2') f.push(['crit', 'Not draining: water covering the surface' + (o.b15_depth_cm ? ', about ' + o.b15_depth_cm + ' cm deep' : '')]);
  if (has(o.b17_creatures, 1) || has(o.b17_creatures, 2)) f.push(['crit', 'Mosquitoes breeding inside (' + labs('b17_creatures', cre.filter(function (x) { return x === '1' || x === '2'; }).join(',')).toLowerCase() + ')']);
  if (o.b16_smell_inside === '2') f.push(['crit', 'Strong sewage smell inside']);
  if (o.a14_oily_film === '1') f.push(['crit', 'Oily film on trench water' + (o.a14_film_where ? ' (starts ' + o.a14_film_where + ')' : '')]);
  if (o.a5_walls_leaking === '1') f.push(['ser', 'Block walls leaking' + (o.a5_leak_where ? ': ' + o.a5_leak_where : '')]);
  if (o.b15_standing_water === '1') f.push(['ser', 'Small puddles inside' + (o.b15_depth_cm ? ', about ' + o.b15_depth_cm + ' cm' : '')]);
  if (o.b18_alien_objects) f.push(['ser', 'Alien objects: ' + o.b18_alien_objects]);
  if (o.a1_lid_damaged === '1') f.push(['ser', 'Coir lid damaged']);
  if (o.a2_lid_missing === '1') f.push(['ser', 'Coir lid missing']);
  if (o.a13_trench_water === '1' && (has(o.a13_jar_looks, 3) || o.a13_jar_smell === '2')) f.push(['ser', 'Trench water brown or smelly']);
  if (o.d24_metal_sheet === '3') f.push(['ser', 'Metal sheet rusted through']);
  if (o.b16_smell_inside === '1') f.push(['warn', 'Slight sewage smell inside']);
  if (o.c20_compost_look === '1') f.push(['warn', 'Compost not decomposing' + (o.c19_last_raked ? '' : ' (no last-raked date)')]);
  if (o.d_yearly_reset === '1' && o.d21_compost_removed === '0' && o.d22_raked === '0' && o.d23_layers_replaced === '0') f.push(['warn', 'Yearly re-set marked “yes” but none of its steps done: probably a mis-tap']);
  if (o.a4_unusually_full === '1') f.push(['warn', 'Unusually full after rain']);
  ['a7_smell_outside', 'a8_animal_damage', 'a9_insect_signs', 'a10_mosquitoes_outside', 'a11_flies_outside'].forEach(function (k) { if (o[k] === '1') f.push(['warn', TQ.filter(function (q) { return q[1] === k; })[0][0].replace(/^A\d+ /, '')]); });
  if (o.a6_plants_healthy === '0') f.push(['warn', 'Plants not healthy']);
  if (o.a3_coir_topped_up === '0') f.push(['warn', 'Coir in lid needs topping up']);
  return f;
}
function outsideOK(o) {
  return ['a1_lid_damaged', 'a2_lid_missing', 'a7_smell_outside', 'a8_animal_damage', 'a9_insect_signs', 'a10_mosquitoes_outside', 'a11_flies_outside', 'a14_oily_film']
    .every(function (k) { return o[k] !== '1'; }) && o.a3_coir_topped_up !== '0' && o.a6_plants_healthy !== '0';
}
function tankMeaning(rows, si) {
  var one = S.sel.length === 1;
  var tanks = {}; rows.forEach(function (o) { (tanks[o.tank] = tanks[o.tank] || []).push(o); });
  var ids = Object.keys(tanks).sort(function (a, b) { return a.localeCompare(b, undefined, {numeric: true}); });
  var latest = ids.map(function (t) { return tanks[t].slice().sort(function (a, b) { return a._d.localeCompare(b._d); }).pop(); });
  var N = latest.length;
  var draining = latest.filter(function (o) { return o.b15_standing_water === '2'; });
  var alien = latest.filter(function (o) { return o.b18_alien_objects; });
  var leak = latest.filter(function (o) { return o.a5_walls_leaking === '1'; });
  var outOK = latest.filter(outsideOK);
  var lnote = one ? '' : ' (each tank’s latest check in your selection)';

  function cell(cls, t) { return '<div class="' + cls + '">' + esc(t) + '</div>'; }
  function row(label, fn) { return '<div class="h">' + label + '</div>' + latest.map(function (o) { var r = fn(o); return cell(r[0], r[1]); }).join(''); }
  var map = '<div class="tankmap" style="grid-template-columns:170px repeat(' + N + ',minmax(0,1fr))"><div class="h"></div>' +
    latest.map(function (o) { return '<div class="h">Tank ' + esc(o.tank) + '<small>' + nice(o._d) + '</small></div>'; }).join('') +
    row('Outside (lid, coir, plants, smell)', function (o) { return outsideOK(o) ? ['ok', 'All fine'] : ['meh', 'Something flagged']; }) +
    row('Block walls', function (o) { return o.a5_walls_leaking === '1' ? ['no', 'Leaking' + (o.a5_leak_where ? ': ' + o.a5_leak_where : '')] : ['ok', 'No leak']; }) +
    row('Standing water inside', function (o) { return o.b15_standing_water === '2' ? ['no', 'Surface covered' + (o.b15_depth_cm ? ', ~' + o.b15_depth_cm + ' cm' : '')] : o.b15_standing_water === '1' ? ['meh', 'Small puddles' + (o.b15_depth_cm ? ', ~' + o.b15_depth_cm + ' cm' : '')] : ['ok', 'None']; }) +
    row('Smell inside', function (o) { return o.b16_smell_inside === '2' ? ['no', 'Strong sewage'] : o.b16_smell_inside === '1' ? ['meh', 'Slight sewage'] : ['ok', 'None']; }) +
    row('Mosquitoes inside', function (o) { return has(o.b17_creatures, 1) || has(o.b17_creatures, 2) ? ['no', labs('b17_creatures', list(o.b17_creatures).filter(function (x) { return x < 3 && x > 0; }).join(','))] : ['ok', 'None']; }) +
    row('Other creatures', function (o) { var c = list(o.b17_creatures).filter(function (x) { return +x > 2; }); var t = labs('b17_creatures', c.join(',')) + (o.b17_other ? (c.length ? '; ' : '') + o.b17_other : ''); return t ? ['meh', t] : ['ok', 'None']; }) +
    row('Alien objects', function (o) { return o.b18_alien_objects ? ['no', o.b18_alien_objects] : ['ok', 'None']; }) +
    row('Compost behind divider', function (o) { return o.c20_compost_look === '1' ? ['meh', 'Not decomposing' + (o.c19_last_raked ? ' (raked ' + o.c19_last_raked + ')' : '')] : o.c20_compost_look ? ['ok', lab('c20_compost_look', o.c20_compost_look)] : ['na', '—']; }) +
    row('Yearly re-set', function (o) { return o.d_yearly_reset === '1' ? (o.d21_compost_removed === '0' && o.d22_raked === '0' && o.d23_layers_replaced === '0' ? ['meh', '“Yes”, but no steps done'] : ['ok', 'Done']) : ['na', 'Not today']; }) +
    '</div>';

  // all issues, most serious first, across every check in the selection
  var order = {crit: 0, ser: 1, warn: 2}, all = [];
  rows.forEach(function (o) { tankIssues(o).forEach(function (f) { all.push({lvl: f[0], t: f[1], o: o}); }); });
  all.sort(function (a, b) { return order[a.lvl] - order[b.lvl] || a.o._d.localeCompare(b.o._d) || String(a.o.tank).localeCompare(String(b.o.tank), undefined, {numeric: true}); });
  var TAG = {crit: 'Act now', ser: 'Soon', warn: 'Check'};
  var flags = all.map(function (f) { return flag(f.lvl, TAG[f.lvl], '<b>Tank ' + esc(f.o.tank) + (one ? '' : ', ' + nice(f.o._d)) + ':</b> ' + esc(f.t)); }).join('');
  if (outOK.length === N && N) flags += flag('good', 'Good', '<b>Outside, every tank is fine</b>' + lnote + ': lids, coir, plants, no smell, flies or mosquitoes outside.');

  // over time, if there is more than one date for any tank
  var hist = '';
  var dates = S.sel.slice().sort();
  if (dates.length > 1) {
    var SW = {'0': ['ok', 'None'], '1': ['meh', 'Puddles'], '2': ['no', 'Covered']};
    hist = '<div class="keep"><h2>Standing water, check by check <span class="chip all">' + esc(si.short) + '</span></h2><div class="card"><div class="tankmap" style="grid-template-columns:110px repeat(' + ids.length + ',minmax(0,1fr))"><div class="h"></div>' +
      ids.map(function (t) { return '<div class="h">Tank ' + esc(t) + '</div>'; }).join('') +
      dates.map(function (d) { return '<div class="h">' + nice(d) + '</div>' + ids.map(function (t) {
        var o = tanks[t].filter(function (x) { return x._d === d; })[0]; if (!o) return cell('na', 'not checked');
        var s = SW[o.b15_standing_water] || ['na', '—']; return cell(s[0], s[1] + (o.b15_depth_cm ? ' ~' + o.b15_depth_cm + ' cm' : ''));
      }).join(''); }).join('') + '</div></div></div>';
  }

  var first = S.rounds[0] === S.sel.slice().sort()[0] && S.rounds.length === 1;
  return '<section class="part"><div class="kicker">Part 2 · What the responses mean · ' + si.chip + '</div>' +
    '<h1>Tanks: ' + esc(si.label) + '</h1>' +
    '<p class="sub">' + rows.length + ' checks of ' + N + ' tank' + (N > 1 ? 's' : '') + '.' + (first ? ' This is the only round so far, so there is nothing to compare against yet.' : '') + ' The tiles and table use each tank’s latest check in your selection; the list of issues covers every check.</p>' +
    '<div class="grid g4">' +
      stat(alien.length + ' / ' + N, 'tanks with things that shouldn’t be in them' + lnote) +
      stat(draining.length + ' / ' + N, 'tanks not draining (water covering the surface)' + (draining.length ? ': Tank ' + draining.map(function (o) { return o.tank; }).join(', ') : '')) +
      stat(leak.length + ' / ' + N, 'tanks with leaking block walls' + (leak.length ? ': Tank ' + leak.map(function (o) { return o.tank; }).join(', ') : '')) +
      stat(outOK.length + ' / ' + N, 'tanks fine on the outside (lid, coir, plants, smell)') +
    '</div>' +
    '<div class="grid g2" style="margin-top:12px"><div class="card"><h3 style="margin-top:0">Tank by tank' + esc(lnote) + '</h3>' + map +
      '<p class="note">Green = fine · amber = watch · red = act. Every colour has a written label beside it.</p></div>' +
    '<div><h3 style="margin-top:0">What needs doing, most urgent first</h3>' + (flags || flag('good', 'Good', 'Nothing flagged in this selection.')) + '</div></div>' +
    hist + quickRead(tankTakeaways(rows, latest, tanks, ids)) + '</section>';
}

/* ------------------------------------------------------------ CSV export */
// The raw rows for the rounds ticked in the picker, one line per response,
// every column the sheet sends (names never come from the server), plus the
// English from the Translations tab where there is some. Opens in Excel.
function csvCell(v) {
  var t = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (/^[=+@\t\r]/.test(t) || /^-[^\d.]/.test(t)) t = "'" + t;   // stop Excel reading text as a formula
  return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
function exportCSV() {
  var rows = selectedRows().slice().sort(function (a, b) {
    return a._d.localeCompare(b._d) || String(a.tank || a.submitted_at || '').localeCompare(String(b.tank || b.submitted_at || ''), undefined, {numeric: true});
  });
  if (!rows.length) return;
  var cols = ['round'], seen = {round: 1, _d: 1};
  rows.forEach(function (o) { Object.keys(o).forEach(function (k) { if (!seen[k]) { seen[k] = 1; cols.push(k); } }); });
  var trCols = [];
  rows.forEach(function (o) { Object.keys(S.tr[o.uid] || {}).forEach(function (k) { if (k !== 'uid' && !seen[k]) { seen[k] = 1; trCols.push(k); } }); });
  var lines = [cols.concat(trCols).map(csvCell).join(',')];
  rows.forEach(function (o) {
    var t = S.tr[o.uid] || {};
    lines.push(cols.map(function (k) { return csvCell(k === 'round' ? o._d : o[k]); })
      .concat(trCols.map(function (k) { return csvCell(t[k]); })).join(','));
  });
  var sel = S.sel.slice().sort(), span = sel.length === 1 ? sel[0] : sel[0] + '_to_' + sel[sel.length - 1];
  var name = 'ARC-' + (KIND === 'tanks' ? 'tank-checks' : 'comfort-survey') + '_' + span + '.csv';
  var blob = new Blob(['\ufeff' + lines.join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'});
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
}

/* ------------------------------------------------------------ render */
function render() {
  var rows = selectedRows(), si = scopeInfo(), noun = KIND === 'tanks' ? 'tank checks' : 'responses';
  $('#scope').innerHTML = '<b>Showing: ' + esc(si.label) + '</b>' + si.chip + '<span class="what">' + si.n + ' ' + noun + ' · ' +
    (si.short === 'all rounds' ? 'the whole record so far' : S.sel.length === 1 ? 'one round only<span class="noprint">; pick more from the dates menu</span>' : 'the rounds ticked in the dates menu') + '</span>' +
    '<span class="printonly">Printed ' + new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}) + ' from actionresearchprojects.net/results · ' + (KIND === 'tanks' ? 'tank monitoring' : 'House 5 comfort survey') + '</span>';
  $('#out').innerHTML = KIND === 'tanks' ? tankListing(rows, si) + tankMeaning(rows, si) : comfortListing(rows, si) + comfortMeaning(rows, si);
  document.title = (KIND === 'tanks' ? 'Tank monitoring results' : 'Comfort survey results') + ' · ' + si.short + ' · ARC';
}

function start(r) {
  S.rows = (r.rows || []).map(function (o) { o._d = isoDate(o); return o; });
  S.tr = r.translations || {};
  var set = {}; S.rows.forEach(function (o) { set[o._d] = 1; });
  S.rounds = Object.keys(set).sort();
  document.body.classList.remove('gated');
  $('#gate').style.display = 'none'; $('#app').style.display = '';
  if (!S.rounds.length) { $('#scope').innerHTML = '<b>No responses yet.</b>'; $('#out').innerHTML = ''; return; }
  var saved = []; try { saved = JSON.parse(localStorage.getItem(SEL_KEY) || '[]'); } catch (e) {}
  saved = saved.filter(function (d) { return set[d]; });
  S.sel = saved.length ? saved : [S.rounds[S.rounds.length - 1]];
  buildPicker(); render();
  $('#updated').textContent = 'Loaded ' + new Date().toLocaleString('en-GB', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
}

function showGate(msg) {
  document.body.classList.add('gated');
  $('#loading').style.display = 'none'; $('#gate').style.display = ''; $('#app').style.display = 'none';
  $('#gerr').textContent = msg || '';
  setTimeout(function () { $('#code').focus(); }, 50);
}
var ERR = {'wrong code': 'That code isn’t right.', 'locked': 'Too many wrong codes. Try again in 15 minutes.', 'not configured': 'The results code hasn’t been set up in the Apps Script yet.', 'expired': 'Your access has expired. Enter the code again.'};
function errText(r) {
  if (!r) return 'No answer from the server.';
  if (r.error === 'wrong code' && r.tries_left != null) return 'That code isn’t right (' + r.tries_left + ' tries left).';
  return ERR[r.error] || (r.error === 'no code' ? '' : 'Something went wrong: ' + r.error);
}

function boot() {
  wirePicker(); wireTips();
  $('#gform').addEventListener('submit', function (e) {
    e.preventDefault();
    var code = $('#code').value.trim(); if (!code) return;
    $('#gerr').textContent = 'Checking…';
    load(KIND, code).then(function (r) {
      if (r.ok) {
        start(r);
        // same code for the other page, so switching tabs doesn't ask again
        var other = KIND === 'tanks' ? 'comfort' : 'tanks';
        if (EP[other]) load(other, code).catch(function () {});
      } else $('#gerr').textContent = errText(r);
    }).catch(function () { $('#gerr').textContent = 'Couldn’t reach the server. Check the connection, or the Apps Script hasn’t been updated with the results part yet.'; });
  });
  $('#refresh').addEventListener('click', function () { $('#out').style.opacity = .4; load(KIND).then(function (r) { $('#out').style.opacity = 1; r.ok ? start(r) : showGate(errText(r)); }); });
  $('#print').addEventListener('click', function () { window.print(); });
  $('#csv').addEventListener('click', exportCSV);
  $('#signout').addEventListener('click', function () { localStorage.removeItem(PASS_KEY('comfort')); localStorage.removeItem(PASS_KEY('tanks')); showGate(''); });
  if (!EP[KIND]) { showGate('This page has no endpoint configured.'); return; }
  load(KIND).then(function (r) { $('#loading').style.display = 'none'; r.ok ? start(r) : showGate(errText(r)); })
    .catch(function () { showGate('Couldn’t reach the server.'); });
}
boot();
})();
