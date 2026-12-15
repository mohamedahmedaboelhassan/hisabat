/* حساباتي — طبقة أكواد الدخول والقفل عن بعد
   - access.json في نفس الريبو فيه الأكواد (hash لكل كود) وحالة locked.
   - كل جهاز بيتقيد بـ codeId بعد أول كود صح، ومش بنخزن الكود نفسه.
   - عند كل فتحة وكل رجوع للتطبيق: بنقرا access.json من غير كاش.
     لو الكود locked أو اتشال → قفل فوري.
   - أوفلاين: فترة سماح ٢٤ ساعة من آخر قراءة ناجحة، وبعدها قفل لحد ما النت يرجع.
*/
(function (global) {
  'use strict';

  var ACCESS_URL = 'access.json';
  var KEY = 'hisabat.access.v1';
  var GRACE_MS = 24 * 3600 * 1000;
  var MIN_CODE_LEN = 8;

  var state = { checkedAt: 0, status: 'unknown', label: '' };

  function readState() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }

  function writeState(st) {
    try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; }
  }

  function bound() {
    var st = readState();
    return !!(st && st.codeId);
  }

  function boundInfo() {
    var st = readState() || {};
    return { codeId: st.codeId || null, label: st.label || '', lastOk: st.lastOk || 0 };
  }

  function unbind() {
    var st = readState();
    if (!st) return;
    delete st.codeId;
    delete st.label;
    writeState(st);
  }

  /* ---------- أدوات ---------- */

  function normalize(code) {
    return String(code == null ? '' : code).replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  }

  function hex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += ('0' + bytes[i].toString(16)).slice(-2);
    return s;
  }

  function sha256hex(str) {
    var c = global.Lock && global.Lock._internal;
    if (!c) throw new Error('crypto-unavailable');
    return hex(c.sha256(c.sha256 ? utf8(str) : utf8(str)));
  }

  function utf8(str) {
    if (global.TextEncoder) return new TextEncoder().encode(str);
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      if (ch < 0x80) out.push(ch);
      else if (ch < 0x800) out.push(0xC0 | (ch >> 6), 0x80 | (ch & 63));
      else out.push(0xE0 | (ch >> 12), 0x80 | ((ch >> 6) & 63), 0x80 | (ch & 63));
    }
    return new Uint8Array(out);
  }

  function toB64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  function fromB64(str) {
    var s = atob(str || '');
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  /* ---------- قراءة access.json ---------- */

  function fetchAccess() {
    if (typeof fetch !== 'function') return Promise.reject(new Error('no-fetch'));
    return fetch(ACCESS_URL + '?t=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) throw new Error('http-' + r.status);
        return r.json();
      });
  }

  /* ---------- تسجيل الجهاز بكود ---------- */

  function enroll(code) {
    var norm = normalize(code);
    if (norm.length < MIN_CODE_LEN) return Promise.reject(new Error('short'));
    var key = sha256hex(norm);
    return fetchAccess().then(function (data) {
      var entry = data && data.codes && data.codes[key];
      if (!entry) throw new Error('wrong');
      if (entry.locked) throw new Error('locked');
      var c = global.Lock && global.Lock._internal;
      if (!c) throw new Error('crypto-unavailable');
      return c.pbkdf2(norm, fromB64(entry.salt), entry.iter || 210000).then(function (out) {
        if (toB64(out) !== String(entry.hash || '')) throw new Error('wrong');
        var st = readState() || {};
        st.codeId = key;
        st.label = entry.label || '';
        st.lastOk = Date.now();
        writeState(st);
        state.status = 'ok';
        state.label = entry.label || '';
        return { codeId: key, label: entry.label || '' };
      });
    });
  }

  /* ---------- التحقق الدوري ---------- */

  function check(force) {
    var info = boundInfo();
    if (!info.codeId) return Promise.resolve({ state: 'unbound' });
    if (!force && state.checkedAt && Date.now() - state.checkedAt < 60000) {
      return Promise.resolve({ state: state.status, label: state.label });
    }
    state.checkedAt = Date.now();
    return fetchAccess().then(function (data) {
      var entry = data && data.codes && data.codes[info.codeId];
      if (!entry) {
        state.status = 'removed';
        state.label = info.label;
        return { state: 'removed', label: info.label };
      }
      if (entry.locked) {
        state.status = 'locked';
        state.label = entry.label || info.label;
        return { state: 'locked', label: state.label };
      }
      var st = readState() || {};
      st.lastOk = Date.now();
      st.label = entry.label || st.label || '';
      writeState(st);
      state.status = 'ok';
      state.label = st.label;
      return { state: 'ok', label: st.label };
    }).catch(function () {
      var age = Date.now() - (info.lastOk || 0);
      var hours = Math.floor(age / 3600000);
      if (age > GRACE_MS) {
        state.status = 'stale';
        return { state: 'stale', hours: hours };
      }
      state.status = 'offline';
      return { state: 'offline', hours: hours };
    });
  }

  /* ---------- واجهة: شاشة الكود ---------- */

  function codeHtml() {
    return '<div style="background:#eaf4ee;border:1px solid #c3ddcf;border-radius:10px;padding:10px 12px;margin:0 0 12px;text-align:center;font-size:13px;color:#0f3d2e">للعرض التجريبي استخدم الكود:<br><b dir="ltr" style="font-size:17px;letter-spacing:1.5px">HISA-DEMO-2026</b></div>' +
      '<p class="lock-lead">البرنامج محتاج كود دخول. خد الكود من صاحب البرنامج واكتبه هنا — مرة واحدة بس على الجهاز ده.</p>' +
      '<form id="accessCodeForm" novalidate>' +
      '<div class="field"><label for="accessCode">كود الدخول</label>' +
      '<input class="inp code" id="accessCode" inputmode="text" autocapitalize="characters" spellcheck="false" autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX"></div>' +
      '<p class="lock-hint">١٦ حرف/رقم، تقدر تكتبهم من غير الشرطات.</p>' +
      '<p class="lock-err" hidden></p>' +
      '<button class="btn btn-primary btn-block" type="submit" id="accessSubmit">تأكيد الكود</button>' +
      '</form>' +
      '<p class="lock-hint" style="margin-top:10px">محتاج نت أول مرة عشان نتأكد من الكود. بعد كده البرنامج بيشتغل أوفلاين عادي.</p>';
  }

  function blockedHtml(info) {
    var msg = '';
    if (info.state === 'locked') msg = 'الكود بتاع الجهاز ده اتوقف. كلّم صاحب البرنامج لو محتاج ترجع تستخدمه.';
    else if (info.state === 'removed') msg = 'الكود بتاع الجهاز ده مش موجود في القائمة. كلّم صاحب البرنامج.';
    else if (info.state === 'stale') msg = 'محتاج نت عشان نتأكد من الكود. آخر مرة اتأكدنا كان قبل ' + (info.hours || 0) + ' ساعة، والمسموح ٢٤ ساعة بدون نت.';
    else msg = 'تعذّر التأكد من الكود. اتأكد من النت وجرّب تاني.';
    return '<p class="lock-lead">' + msg + '</p>' +
      '<div class="lock-warn danger"><strong>البيانات لسه موجودة على الجهاز.</strong> مفيش حاجة اتمسحت — بس البرنامج مش هيفتح لحد ما الكود يرجع شغال.</div>' +
      '<div class="lock-actions"><button type="button" class="btn btn-primary btn-block" data-access-action="retry">إعادة المحاولة</button></div>';
  }

  global.Access = {
    bound: bound,
    info: boundInfo,
    unbind: unbind,
    enroll: enroll,
    check: check,
    codeHtml: codeHtml,
    blockedHtml: blockedHtml,
    normalize: normalize,
    sha256hex: sha256hex,
    _internal: { fetchAccess: fetchAccess, toB64: toB64, fromB64: fromB64, utf8: utf8, GRACE_MS: GRACE_MS }
  };
})(window);
