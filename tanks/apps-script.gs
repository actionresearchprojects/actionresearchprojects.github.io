/**
 * ARC Tank Monitoring — Google Sheets receiver
 * ---------------------------------------------------
 * Deploy this as a Web App and paste the /exec URL into CFG.endpoint
 * in tanks/index.html. Full instructions in tanks/README.md.
 *
 * Two jobs:
 *   1. receive finished tank checks and append them to the Responses tab
 *   2. hand the responses to the results page (/results/tanks/), only for
 *      the right results code or a pass it was given for that code
 *
 * NOTHING SECRET LIVES IN THIS FILE. This repository is public.
 *   RESULTS_CODE — set it in Apps Script: Project Settings → Script properties.
 *                  Use the same code as the survey's results code, so one code
 *                  opens both results pages.
 *   PASS_SECRET  — created automatically the first time it is needed.
 */

// Must match CFG.token in tanks/index.html.
var SUBMIT_TOKEN = 'arc-tanks-2026';

// The sheet created for this: "ARC Tank Monitoring — Responses".
// Blank it out to write into whatever sheet the script is bound to instead.
var SPREADSHEET_ID = '1biYqJmrsa8e-__uqlZs5RkiR59LuyApss1YG82Dmj0c';

var SHEET_NAME = 'Responses';

// Results access
var PASS_DAYS   = 30;
var MAX_FAILS   = 5;
var FAIL_WINDOW = 15 * 60e3;
var LOCK_FOR    = 15 * 60e3;

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); }
  catch (err) { return text('ERROR malformed payload'); }

  if (body && body.action === 'results') return json(resultsRequest(body));

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);

    if (body.token !== SUBMIT_TOKEN) return text('ERROR bad token');

    var fields = body.fields;
    var row    = body.row;
    if (!fields || !fields.length || !row) return text('ERROR malformed payload');

    var ss = SPREADSHEET_ID
      ? SpreadsheetApp.openById(SPREADSHEET_ID)
      : SpreadsheetApp.getActiveSpreadsheet();

    var sh = ss.getSheetByName(SHEET_NAME);
    if (!sh) {
      sh = ss.insertSheet(SHEET_NAME);
    }

    // Write the header once, and keep it as the authority on column order.
    if (sh.getLastRow() === 0) {
      sh.appendRow(fields);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, fields.length).setFontWeight('bold');
    }

    var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];

    // A new field in the app appends a new column rather than shifting old data.
    fields.forEach(function (f) {
      if (header.indexOf(f) === -1) {
        sh.getRange(1, header.length + 1).setValue(f).setFontWeight('bold');
        header.push(f);
      }
    });

    // A retry of a record that already landed (the reply was lost to a dropped
    // connection or a closed app) carries the same uid — or, from older app
    // versions, the same submitted_at. Accept it without writing it again, so
    // the phone stops retrying.
    var key = row.uid ? 'uid' : 'submitted_at';
    var idCol = header.indexOf(key);
    if (idCol > -1 && row[key] && sh.getLastRow() > 1) {
      var dup = sh.getRange(2, idCol + 1, sh.getLastRow() - 1, 1)
        .createTextFinder(String(row[key])).matchEntireCell(true).findNext();
      if (dup) return text('OK duplicate ignored');
    }

    // When it reached Google, by Google's clock: a phone's own clock can be wrong.
    row.received_at = new Date().toISOString();
    if (header.indexOf('received_at') === -1) {
      sh.getRange(1, header.length + 1).setValue('received_at').setFontWeight('bold');
      header.push('received_at');
    }

    // An untouched copy of every record, one JSON per line, in its own tab.
    // If rows in the main tab are ever edited, sorted or deleted, the
    // original is still here.
    var raw = ss.getSheetByName('Raw') || ss.insertSheet('Raw');
    if (raw.getLastRow() === 0) {
      raw.appendRow(['received_at', 'uid', 'submitted_at', 'json']);
      raw.setFrozenRows(1);
    }
    raw.appendRow([row.received_at, row.uid || '', row.submitted_at || '', JSON.stringify(row)]);


    sh.appendRow(header.map(function (h) {
      var v = row[h];
      return (v === undefined || v === null) ? '' : v;
    }));

    return text('OK');
  } catch (err) {
    return text('ERROR ' + err);
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function doGet() {
  return text('OK ARC tank endpoint is live. POST to submit.');
}

/* ============================================================
   results page
   ============================================================ */
function resultsRequest(body) {
  var code = String(PropertiesService.getScriptProperties().getProperty('RESULTS_CODE') || '').trim();
  return gated(body, code, 'RESULTS_FAILS', function () {
    var out = readResults(SHEET_NAME);
    out.ok = true; out.pass = makePass(code); out.days = PASS_DAYS;
    return out;
  });
}

function gated(body, code, failKey, onOK) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var props = PropertiesService.getScriptProperties();
    if (!code) return {ok: false, error: 'not configured'};

    var st = JSON.parse(props.getProperty(failKey) || '{"n":0,"first":0,"until":0}');
    var now = Date.now();
    if (st.until > now) return {ok: false, error: 'locked', retry_after_s: Math.ceil((st.until - now) / 1000)};

    if (body.code !== undefined && body.code !== null && String(body.code) !== '') {
      if (!same(String(body.code).trim(), code)) {
        if (now - st.first > FAIL_WINDOW) st = {n: 0, first: now, until: 0};
        st.n++;
        if (st.n >= MAX_FAILS) st.until = now + LOCK_FOR;
        props.setProperty(failKey, JSON.stringify(st));
        return st.until > now
          ? {ok: false, error: 'locked', retry_after_s: Math.ceil(LOCK_FOR / 1000)}
          : {ok: false, error: 'wrong code', tries_left: MAX_FAILS - st.n};
      }
      props.setProperty(failKey, JSON.stringify({n: 0, first: 0, until: 0}));
    } else if (body.pass) {
      // A forged pass cannot be guessed, so a bad one is not counted as an attempt;
      // it is most often an old pass from before the code was changed.
      if (!passOK(String(body.pass), code)) return {ok: false, error: 'expired'};
    } else {
      return {ok: false, error: 'no code'};
    }

    return onOK();
  } catch (err) {
    return {ok: false, error: 'server: ' + err};
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

/* Every response row, as text, without the name column (or device). Dates the
   sheet turned into date cells are written back out the way the app sent them. */
var NEVER_SEND = ['name', 'device'];
function readResults(tab) {
  var ss = book(), sh = ss.getSheetByName(tab);
  if (!sh || sh.getLastRow() < 2) return {fields: [], rows: []};
  var tz = ss.getSpreadsheetTimeZone();
  var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var h = v[0].map(function (x) { return String(x).trim(); });
  var rows = [];
  for (var i = 1; i < v.length; i++) {
    var o = {}, any = false;
    for (var j = 0; j < h.length; j++) {
      var k = h[j], x = v[i][j];
      if (!k || NEVER_SEND.indexOf(k) > -1 || x === '' || x === null) continue;
      if (Object.prototype.toString.call(x) === '[object Date]') {
        x = Utilities.formatDate(x, tz, k === 'time' ? 'HH:mm' : /last_raked/.test(k) ? 'yyyy-MM' : 'yyyy-MM-dd');
      }
      o[k] = String(x); any = true;
    }
    if (any) rows.push(o);
  }
  return {fields: h.filter(function (k) { return k && NEVER_SEND.indexOf(k) === -1; }), rows: rows};
}

function makePass(code) {
  var exp = Date.now() + PASS_DAYS * 864e5;
  return exp + '.' + sign(String(exp), code);
}
function passOK(pass, code) {
  var bits = pass.split('.');
  if (bits.length !== 2 || !/^\d+$/.test(bits[0])) return false;
  if (Number(bits[0]) < Date.now()) return false;
  return same(bits[1], sign(bits[0], code));
}
function sign(msg, code) {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('PASS_SECRET');
  if (!secret) { secret = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('PASS_SECRET', secret); }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(msg, secret + '|' + code));
}
// Compare without stopping at the first difference.
function same(a, b) {
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function book() {
  return SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}
function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function text(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT);
}
