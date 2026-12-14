/* حساباتي — القفل والباسورد
   - أول تشغيل على أي جهاز: المستخدم بيحدد باسورد بنفسه.
   - الباسورد بيتخزن مُهشَّر (PBKDF2-SHA256 + salt عشوائي) في localStorage — مفيش نص صريح.
   - كل فتحة للبرنامج بتطلب الباسورد، وفيه زرار «قفل» جوه البرنامج بيقفل فورًا.
   - التصميم بيسمح لاحقًا بنظام أكواد دخول عن بعد: السجل فيه خانة codeId محجوزة،
     والتحقق بيقرا السجل من مكان واحد (read()) فالتبديل لملف access.json مايغيّرش باقي الكود.
*/
(function (global) {
  'use strict';

  var KEY = 'hisabat.lock.v1';
  var DATA_PREFIX = 'hisabat.';
  var ITER = 210000;
  var MIN_LEN = 4;
  var MAX_LEN = 128;

  var state = { unlocked: false, mode: 'unlock', fails: 0, busy: false };
  var waiters = [];
  var idleTimer = null;
  var hiddenAt = 0;
  var lastActivity = Date.now();

  /* ================= تشفير الباسورد ================= */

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

  function utf8(str) {
    if (global.TextEncoder) return new TextEncoder().encode(str);
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
        out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }

  var K256 = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256(bytes) {
    var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a,
      h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    var l = bytes.length;
    var total = Math.ceil((l + 9) / 64) * 64;
    var m = new Uint8Array(total);
    m.set(bytes);
    m[l] = 0x80;
    var dv = new DataView(m.buffer);
    dv.setUint32(total - 8, Math.floor(l / 536870912));
    dv.setUint32(total - 4, (l * 8) >>> 0);

    var w = new Int32Array(64);
    for (var b = 0; b < total; b += 64) {
      var i;
      for (i = 0; i < 16; i++) w[i] = dv.getUint32(b + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = h0, bb = h1, c = h2, d = h3, e = h4, f = h5, g = h6, hh = h7;
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K256[i] + w[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & bb) ^ (a & c) ^ (bb & c);
        var t2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + hh) | 0;
    }

    var out = new Uint8Array(32);
    var ov = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach(function (x, idx) { ov.setUint32(idx * 4, x >>> 0); });
    return out;
  }

  function hmac(keyBytes, msgBytes) {
    var k = keyBytes.length > 64 ? sha256(keyBytes) : keyBytes;
    var ipad = new Uint8Array(64 + msgBytes.length);
    var opad = new Uint8Array(64 + 32);
    for (var i = 0; i < 64; i++) {
      var kb = i < k.length ? k[i] : 0;
      ipad[i] = kb ^ 0x36;
      opad[i] = kb ^ 0x5c;
    }
    ipad.set(msgBytes, 64);
    opad.set(sha256(ipad), 64);
    return sha256(opad);
  }

  function pbkdf2js(pw, salt, iter) {
    var p = utf8(pw);
    var msg = new Uint8Array(salt.length + 4);
    msg.set(salt);
    msg[salt.length + 3] = 1;
    var u = hmac(p, msg);
    var t = new Uint8Array(u);
    for (var i = 1; i < iter; i++) {
      u = hmac(p, u);
      for (var j = 0; j < 32; j++) t[j] ^= u[j];
    }
    return t;
  }

  /* PBKDF2-SHA256 (256 بت) — Web Crypto لو متاحة، وإلا نسخة JS بنفس النتيجة */
  function pbkdf2(pw, salt, iter) {
    var subtle = global.crypto && global.crypto.subtle;
    if (subtle && global.TextEncoder) {
      return subtle.importKey('raw', new TextEncoder().encode(pw), { name: 'PBKDF2' }, false, ['deriveBits'])
        .then(function (k) {
          return subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, k, 256);
        })
        .then(function (bits) { return new Uint8Array(bits); })
        .catch(function () { return pbkdf2js(pw, salt, iter); });
    }
    return Promise.resolve(pbkdf2js(pw, salt, iter));
  }

  function randomSalt() {
    var s = new Uint8Array(16);
    if (global.crypto && global.crypto.getRandomValues) global.crypto.getRandomValues(s);
    else for (var i = 0; i < 16; i++) s[i] = Math.floor(Math.random() * 256);
    return s;
  }

  /* ================= السجل ================= */

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function save(rec) {
    try { localStorage.setItem(KEY, JSON.stringify(rec)); return true; } catch (e) { return false; }
  }

  function isSet() { return !!read(); }

  function verify(pw, rec) {
    return pbkdf2(pw, fromB64(rec.salt), rec.iter || ITER).then(function (out) {
      var a = toB64(out), b = String(rec.hash || '');
      if (a.length !== b.length) return false;
      var diff = 0;
      for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
      return diff === 0;
    });
  }

  function makeRecord(pw) {
    var salt = randomSalt();
    return pbkdf2(pw, salt, ITER).then(function (out) {
      var prev = read();
      return {
        v: 1,
        algo: 'pbkdf2-sha256',
        iter: ITER,
        salt: toB64(salt),
        hash: toB64(out),
        autoLock: prev ? prev.autoLock !== false : true,
        autoLockMin: prev ? (prev.autoLockMin || 10) : 10,
        codeId: prev ? (prev.codeId || null) : null,
        createdAt: prev ? prev.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    });
  }

  /* ================= واجهة شاشة القفل ================= */

  var ICON_LOCK = '<svg class="i"><use href="#i-lock"/></svg>';

  function pwField(id, label, autofocus, mode) {
    return '<div class="field"><label for="' + id + '">' + label + '</label>' +
      '<div class="lock-pw"><input class="inp" id="' + id + '" type="password" spellcheck="false" ' +
      'autocomplete="' + (mode === 'setup' ? 'new-password' : 'current-password') + '"' +
      (autofocus ? ' autofocus' : '') + '>' +
      '<button type="button" class="lock-eye" data-lock-toggle="' + id + '">إظهار</button></div></div>';
  }

  function setupHtml() {
    return '<p class="lock-lead">أول مرة تفتح البرنامج: اختار باسورد. أي حد يفتح البرنامج على الجهاز ده بعد كده هيحتاج الباسورد ده.</p>' +
      '<form id="lockSetupForm" novalidate>' +
      pwField('lockPw1', 'الباسورد', true, 'setup') +
      pwField('lockPw2', 'تأكيد الباسورد', false, 'setup') +
      '<p class="lock-hint">٤ حروف أو أرقام على الأقل.</p>' +
      '<div class="lock-warn">' + ICON_LOCK + '<span>احفظ الباسورد في مكان آمن. لو نسيته مفيش طريقة نرجّعه — الحل الوحيد إنك تمسح كل بيانات البرنامج من الجهاز.</span></div>' +
      '<p class="lock-err" hidden></p>' +
      '<button class="btn btn-primary btn-block" type="submit" id="lockSubmit">حفظ الباسورد وفتح البرنامج</button>' +
      '</form>';
  }

  function unlockHtml() {
    return '<p class="lock-lead">اكتب الباسورد عشان تفتح البرنامج.</p>' +
      '<form id="lockUnlockForm" novalidate>' +
      pwField('lockPw', 'الباسورد', true, 'unlock') +
      '<p class="lock-err" hidden></p>' +
      '<button class="btn btn-primary btn-block" type="submit" id="lockSubmit">فتح</button>' +
      '</form>' +
      '<button type="button" class="lock-link" data-lock-action="forgot">نسيت الباسورد؟</button>';
  }

  function forgotHtml() {
    return '<p class="lock-lead">الباسورد متخزن مُهشَّر، ومفيش طريقة نقراه أو نرجّعه.</p>' +
      '<div class="lock-warn danger"><strong>لو نسيته:</strong> الحل الوحيد إنك تمسح بيانات البرنامج من الجهاز ده وتعمل باسورد جديد. المسح هيمسح كل الفواتير والمصروفات والعملاء اللي على الجهاز ده.</div>' +
      '<p class="lock-hint">لو عندك نسخة احتياطية JSON اتعملت قبل كده، تقدر بعد المسح تستوردها من الإعدادات.</p>' +
      '<div class="lock-actions">' +
      '<button type="button" class="btn btn-danger btn-block" data-lock-action="wipe">مسح البيانات والبدء من جديد</button>' +
      '<button type="button" class="btn btn-ghost btn-block" data-lock-action="back">رجوع</button>' +
      '</div>';
  }

  function renderLock() {
    var body = document.getElementById('lockBody');
    if (!body) return;
    var html;
    if (state.mode === 'setup') html = setupHtml();
    else if (state.mode === 'forgot') html = forgotHtml();
    else if (state.mode === 'code') html = (global.Access ? global.Access.codeHtml() : setupHtml());
    else if (state.mode === 'blocked') html = (global.Access ? global.Access.blockedHtml(state.blockInfo || {}) : '');
    else html = unlockHtml();
    body.innerHTML = html;
    var sub = document.getElementById('lockSub');
    if (sub) {
      if (state.mode === 'setup') sub.textContent = 'أول تشغيل — حدد باسورد';
      else if (state.mode === 'forgot') sub.textContent = 'استعادة الباسورد';
      else if (state.mode === 'code') sub.textContent = 'كود الدخول';
      else if (state.mode === 'blocked') sub.textContent = 'البرنامج متوقف';
      else sub.textContent = 'البرنامج مقفول';
    }
    var inp = body.querySelector('input');
    if (inp) setTimeout(function () { try { inp.focus(); } catch (e) { } }, 80);
  }

  function applyLockedClass(on) {
    var el = document.documentElement;
    if (!el || !el.classList) return;
    if (on) el.classList.add('locked'); else el.classList.remove('locked');
  }

  function showErr(root, msg) {
    if (!root) return;
    var e = root.querySelector('.lock-err');
    if (e) { e.textContent = msg; e.hidden = false; }
  }

  function clearErr(root) {
    if (!root) return;
    var e = root.querySelector('.lock-err');
    if (e) { e.textContent = ''; e.hidden = true; }
  }

  function busy(on) {
    state.busy = on;
    var btn = document.getElementById('lockSubmit');
    if (btn) {
      btn.disabled = on;
      btn.textContent = on ? 'جاري التحقق…' : (state.mode === 'setup' ? 'حفظ الباسورد وفتح البرنامج' : 'فتح');
    }
  }

  /* ================= فتح / قفل ================= */

  function afterUnlockSuccess() {
    state.unlocked = true;
    state.fails = 0;
    state.mode = 'unlock';
    applyLockedClass(false);
    var body = document.getElementById('lockBody');
    if (body) body.innerHTML = '';
    lastActivity = Date.now();
    startIdleWatch();
    var list = waiters.slice();
    waiters = [];
    list.forEach(function (fn) { try { fn(); } catch (e) { } });
    verifyAccess(false);
  }

  function lockNow() {
    var rec = read();
    if (!rec) return;
    state.unlocked = false;
    state.mode = 'unlock';
    state.fails = 0;
    state.busy = false;
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    var view = document.getElementById('view');
    if (view) view.innerHTML = '';
    var mr = document.getElementById('modalRoot');
    if (mr) mr.innerHTML = '';
    applyLockedClass(true);
    renderLock();
    document.dispatchEvent(new CustomEvent('hisabat:locked'));
  }

  function startIdleWatch() {
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    var rec = read();
    if (!rec || rec.autoLock === false) return;
    var ms = Math.max(1, rec.autoLockMin || 10) * 60000;
    idleTimer = setTimeout(function () {
      if (!state.unlocked) return;
      lockNow();
    }, ms);
  }

  function touch() {
    if (!state.unlocked) return;
    lastActivity = Date.now();
    startIdleWatch();
  }

  /* ================= أحداث ================= */

  function onSubmit(e) {
    var form = e.target;
    if (!form || !form.id) return;

    if (form.id === 'lockSetupForm') {
      e.preventDefault();
      if (state.busy) return;
      var p1 = document.getElementById('lockPw1').value || '';
      var p2 = document.getElementById('lockPw2').value || '';
      clearErr(form);
      if (p1.length < MIN_LEN) { showErr(form, 'الباسورد قصير — لازم ' + MIN_LEN + ' حروف أو أرقام على الأقل.'); return; }
      if (p1.length > MAX_LEN) { showErr(form, 'الباسورد طويل جدًا.'); return; }
      if (p1 !== p2) { showErr(form, 'الباسورد والتأكيد مش زي بعض.'); return; }
      busy(true);
      makeRecord(p1).then(function (rec) {
        if (!save(rec)) { busy(false); showErr(form, 'تعذّر حفظ الباسورد — المساحة على الجهاز ممتلئة.'); return; }
        afterUnlockSuccess();
      }).catch(function () {
        busy(false);
        showErr(form, 'حصل خطأ غير متوقع، جرّب تاني.');
      });
      return;
    }

    if (form.id === 'accessCodeForm') {
      e.preventDefault();
      if (!global.Access) { showErr(form, 'تعذّر تحميل طبقة الأكواد. جرّب تحديث الصفحة.'); return; }
      var codeEl = document.getElementById('accessCode');
      var btn = document.getElementById('accessSubmit');
      clearErr(form);
      if (btn) { btn.disabled = true; btn.textContent = 'جاري التحقق…'; }
      global.Access.enroll(codeEl ? codeEl.value : '').then(function () {
        if (global.UI) global.UI.toast('تم تفعيل كود الدخول');
        state.mode = read() ? 'unlock' : 'setup';
        renderLock();
      }).catch(function (err) {
        if (btn) { btn.disabled = false; btn.textContent = 'تأكيد الكود'; }
        var m = err && err.message;
        if (m === 'wrong') showErr(form, 'الكود غلط. راجع الكود واكتبه تاني.');
        else if (m === 'locked') showErr(form, 'الكود ده متوقف. كلّم صاحب البرنامج.');
        else if (m === 'short') showErr(form, 'الكود ناقص — اكتب الكود كامل (١٦ حرف).');
        else showErr(form, 'تعذّر التحقق من الكود. اتأكد من النت وجرّب تاني.');
      });
      return;
    }

    if (form.id === 'accessBindForm') {
      e.preventDefault();
      var bindEl = document.getElementById('accessBindCode');
      clearErr(form);
      global.Access.enroll(bindEl ? bindEl.value : '').then(function (r) {
        if (global.UI) { global.UI.closeModal(); global.UI.toast('تم ربط الجهاز بالكود' + (r.label ? ' — ' + r.label : '')); }
        refreshSettings();
      }).catch(function (err) {
        var m = err && err.message;
        if (m === 'locked') showErr(form, 'الكود ده متوقف.');
        else if (m === 'short') showErr(form, 'الكود ناقص.');
        else showErr(form, 'الكود غلط أو تعذّر التحقق. اتأكد من النت والكود.');
      });
      return;
    }

    if (form.id === 'lockUnlockForm') {
      e.preventDefault();
      if (state.busy) return;
      var pw = document.getElementById('lockPw').value || '';
      var rec = read();
      clearErr(form);
      if (!rec) { state.mode = 'setup'; renderLock(); return; }
      if (!pw) { showErr(form, 'اكتب الباسورد.'); return; }
      var wait = state.fails >= 3 ? Math.min(state.fails - 2, 6) * 800 : 0;
      busy(true);
      var run = function () {
        verify(pw, rec).then(function (ok) {
          busy(false);
          if (ok) { afterUnlockSuccess(); return; }
          state.fails++;
          showErr(form, 'الباسورد غلط.' + (state.fails >= 3 ? ' جرّب تاني بعد لحظة.' : ''));
          var inp = document.getElementById('lockPw');
          if (inp) { inp.value = ''; inp.focus(); }
        }).catch(function () {
          busy(false);
          showErr(form, 'حصل خطأ غير متوقع، جرّب تاني.');
        });
      };
      if (wait) setTimeout(run, wait); else run();
      return;
    }

    if (form.id === 'lockChangeForm') {
      e.preventDefault();
      var oldPw = document.getElementById('lockOld').value || '';
      var n1 = document.getElementById('lockNew1').value || '';
      var n2 = document.getElementById('lockNew2').value || '';
      var r0 = read();
      clearErr(form);
      if (!r0) { showErr(form, 'مفيش باسورد متسجل.'); return; }
      if (!oldPw) { showErr(form, 'اكتب الباسورد الحالي.'); return; }
      if (n1.length < MIN_LEN) { showErr(form, 'الباسورد الجديد قصير — ' + MIN_LEN + ' حروف على الأقل.'); return; }
      if (n1 !== n2) { showErr(form, 'الباسورد الجديد والتأكيد مش زي بعض.'); return; }
      verify(oldPw, r0).then(function (ok) {
        if (!ok) { showErr(form, 'الباسورد الحالي غلط.'); return; }
        return makeRecord(n1).then(function (rec2) {
          if (!save(rec2)) { showErr(form, 'تعذّر الحفظ، جرّب تاني.'); return; }
          if (global.UI) { global.UI.closeModal(); global.UI.toast('تم تغيير الباسورد'); }
          refreshSettings();
        });
      }).catch(function () { showErr(form, 'حصل خطأ غير متوقع، جرّب تاني.'); });
      return;
    }

    if (form.id === 'lockRemoveForm') {
      e.preventDefault();
      var rpw = document.getElementById('lockRemovePw').value || '';
      var r1 = read();
      clearErr(form);
      if (!r1) { if (global.UI) global.UI.closeModal(); return; }
      verify(rpw, r1).then(function (ok) {
        if (!ok) { showErr(form, 'الباسورد غلط.'); return; }
        try { localStorage.removeItem(KEY); } catch (err) { }
        if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
        if (global.UI) { global.UI.closeModal(); global.UI.toast('تم إيقاف القفل'); }
        refreshSettings();
      }).catch(function () { showErr(form, 'حصل خطأ غير متوقع، جرّب تاني.'); });
      return;
    }
  }

  function refreshSettings() {
    document.dispatchEvent(new CustomEvent('hisabat:lock-changed'));
  }

  function changeModal() {
    if (!global.UI) return;
    global.UI.openModal(
      '<h3>تغيير الباسورد</h3>' +
      '<form id="lockChangeForm" novalidate>' +
      pwField('lockOld', 'الباسورد الحالي', true, 'unlock') +
      pwField('lockNew1', 'الباسورد الجديد', false, 'setup') +
      pwField('lockNew2', 'تأكيد الباسورد الجديد', false, 'setup') +
      '<p class="lock-err" hidden></p>' +
      '<div class="modal-actions"><button class="btn btn-primary" type="submit">حفظ الباسورد الجديد</button>' +
      '<button class="btn btn-ghost" type="button" data-action="modal-cancel">إلغاء</button></div>' +
      '</form>'
    );
  }

  function removeModal() {
    if (!global.UI) return;
    global.UI.openModal(
      '<h3>إيقاف القفل</h3>' +
      '<p>لو أوقفت القفل، أي حد يفتح البرنامج على الجهاز ده هيشوف الحسابات على طول من غير باسورد.</p>' +
      '<form id="lockRemoveForm" novalidate>' +
      pwField('lockRemovePw', 'الباسورد الحالي', true, 'unlock') +
      '<p class="lock-err" hidden></p>' +
      '<div class="modal-actions"><button class="btn btn-danger" type="submit">إيقاف القفل</button>' +
      '<button class="btn btn-ghost" type="button" data-action="modal-cancel">إلغاء</button></div>' +
      '</form>'
    );
  }

  function wipeAll() {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(DATA_PREFIX) === 0) keys.push(k);
      }
      keys.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) { }
    state.unlocked = false;
    state.mode = 'setup';
    state.fails = 0;
    applyLockedClass(true);
    renderLock();
  }

  function onClick(e) {
    var toggle = e.target.closest && e.target.closest('[data-lock-toggle]');
    if (toggle) {
      var id = toggle.getAttribute('data-lock-toggle');
      var inp = document.getElementById(id);
      if (inp) {
        var show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        toggle.textContent = show ? 'إخفاء' : 'إظهار';
        inp.focus();
      }
      return;
    }

    var accEl = e.target.closest && e.target.closest('[data-access-action]');
    if (accEl) {
      var accAction = accEl.getAttribute('data-access-action');
      if (accAction === 'retry') {
        state.mode = read() ? 'unlock' : 'setup';
        renderLock();
        verifyAccess(true);
        setTimeout(function () { if (state.mode !== 'blocked') verifyAccess(true); }, 200);
      }
      if (accAction === 'bind') {
        if (global.UI) {
          global.UI.openModal(
            '<h3>ربط الجهاز بكود</h3>' +
            '<p>لو معاك كود دخول، اربط الجهاز بيه عشان صاحب البرنامج يقدر يتابعه ويقفله من عنده.</p>' +
            '<form id="accessBindForm" novalidate>' +
            '<div class="field"><label for="accessBindCode">كود الدخول</label>' +
            '<input class="inp" id="accessBindCode" autocapitalize="characters" spellcheck="false" autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX"></div>' +
            '<p class="lock-err" hidden></p>' +
            '<div class="modal-actions"><button class="btn btn-primary" type="submit">ربط</button>' +
            '<button class="btn btn-ghost" type="button" data-action="modal-cancel">إلغاء</button></div>' +
            '</form>'
          );
        }
      }
      if (accAction === 'unbind') {
        if (global.Access) global.Access.unbind();
        if (global.UI) global.UI.toast('تم فك ربط الكود من الجهاز');
        refreshSettings();
      }
      return;
    }

    var el = e.target.closest && e.target.closest('[data-lock-action]');
    if (!el) return;
    var action = el.getAttribute('data-lock-action');

    if (action === 'lock-now') {
      e.preventDefault();
      if (!isSet()) { state.mode = 'setup'; applyLockedClass(true); renderLock(); return; }
      lockNow();
      return;
    }
    if (action === 'forgot') { state.mode = 'forgot'; renderLock(); return; }
    if (action === 'back') { state.mode = 'unlock'; renderLock(); return; }
    if (action === 'setup') { state.mode = 'setup'; applyLockedClass(true); renderLock(); return; }
    if (action === 'change') { changeModal(); return; }
    if (action === 'remove') { removeModal(); return; }
    if (action === 'autolock') {
      var rec = read();
      if (!rec) return;
      rec.autoLock = rec.autoLock === false;
      rec.updatedAt = new Date().toISOString();
      save(rec);
      if (rec.autoLock) startIdleWatch(); else if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      if (global.UI) global.UI.toast(rec.autoLock ? 'القفل التلقائي اتفعّل' : 'القفل التلقائي اتوقف');
      refreshSettings();
      return;
    }
    if (action === 'wipe') {
      var go2 = function () {
        if (!global.UI) { wipeAll(); return; }
        global.UI.confirm({
          title: 'مسح كل البيانات',
          message: 'هيتم مسح كل الفواتير والمصروفات والعملاء من الجهاز ده، وهتعمل باسورد جديد. مفيش رجوع بعد المسح.',
          confirmText: 'امسح كل حاجة',
          danger: true
        }).then(function (ok) { if (ok) wipeAll(); });
      };
      go2();
      return;
    }
  }

  /* ================= كارت الإعدادات ================= */

  function esc2(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function settingsCard() {
    var UI = global.UI, F = global.Fmt;
    var icon = UI ? UI.icon : function () { return ''; };
    var rec = read();
    var on = !!rec;
    var autoOn = on && rec.autoLock !== false;
    var rows = '';
    rows += '<div class="row row-static"><div class="row-main"><div class="row-title">حالة القفل</div>' +
      '<div class="row-meta">' + (on ? 'مفعّل — البرنامج بيسأل الباسورد كل مرة يتفتح' : 'مفيش باسورد — البرنامج بيفتح على طول') + '</div></div>' +
      '<span class="badge ' + (on ? 'badge-paid' : 'badge-unpaid') + '">' + (on ? 'مقفول' : 'مفتوح') + '</span><div></div><div></div></div>';
    if (on) {
      rows += '<div class="row row-static"><div class="row-main"><div class="row-title">القفل التلقائي</div>' +
        '<div class="row-meta">بيقفل لوحده بعد ' + (F ? F.int(rec.autoLockMin || 10) : (rec.autoLockMin || 10)) + ' دقايق من غير استخدام</div></div>' +
        '<span class="badge badge-soft">' + (autoOn ? 'مفعّل' : 'متوقف') + '</span><div></div><div></div></div>';
    }

    var accRow = '';
    if (global.Access) {
      var ai = global.Access.bound() ? global.Access.info() : null;
      accRow = '<div class="row row-static"><div class="row-main"><div class="row-title">كود الدخول</div>' +
        '<div class="row-meta">' + (ai ? ('الجهاز متقيد بكود' + (ai.label ? ' — ' + esc2(ai.label) : '') + ' · بيتأكد من الكود كل ما تفتح البرنامج') : 'الجهاز مش متقيد بكود — البرنامج بيشتغل بالباسورد المحلي بس') + '</div></div>' +
        '<span class="badge ' + (ai ? 'badge-paid' : 'badge-unpaid') + '">' + (ai ? 'متقيد' : 'بدون كود') + '</span><div></div><div></div></div>';
    }

    var actions = '';
    if (on) {
      actions = '<button type="button" class="btn btn-soft" data-lock-action="lock-now">' + icon('lock') + 'قفل البرنامج دلوقتي</button>' +
        '<button type="button" class="btn btn-ghost" data-lock-action="change">تغيير الباسورد</button>' +
        '<button type="button" class="btn btn-ghost" data-lock-action="autolock">' + (autoOn ? 'إيقاف القفل التلقائي' : 'تفعيل القفل التلقائي') + '</button>' +
        '<button type="button" class="btn btn-danger" data-lock-action="remove">إيقاف القفل</button>';
    } else {
      actions = '<button type="button" class="btn btn-primary" data-lock-action="setup">' + icon('lock') + 'تحديد باسورد</button>';
    }
    if (global.Access) {
      var boundNow = global.Access.bound();
      actions += '<button type="button" class="btn btn-ghost" data-access-action="' + (boundNow ? 'unbind' : 'bind') + '">' + (boundNow ? 'فك ربط الكود' : 'ربط الجهاز بكود') + '</button>';
    }

    return '<section class="card"><div class="card-head"><h2>القفل والباسورد</h2>' +
      '<div class="sub">البرنامج بيفتح بباسورد على الجهاز ده</div></div>' +
      '<div class="rows">' + rows + accRow + '</div>' +
      '<div class="form-actions" style="margin-top:14px">' + actions + '</div>' +
      '<p class="lock-hint" style="margin-top:10px">الباسورد متخزن مُهشَّر على الجهاز ده بس — مفيش سيرفر ومفيش نص صريح. لو نسيته مفيش استعادة: الحل الوحيد مسح بيانات البرنامج.</p>' +
      '</section>';
  }

  /* ================= التشغيل ================= */

  function initialMode() {
    var rec = read();
    var acc = global.Access;
    if (acc && !acc.bound()) {
      /* جهاز جديد من غير كود: لازم كود دخول الأول. جهاز قديم عليه باسورد بيكمل زي ما هو */
      return rec ? 'unlock' : 'code';
    }
    return rec ? 'unlock' : 'setup';
  }

  function verifyAccess(force) {
    var acc = global.Access;
    if (!acc || !acc.bound()) return;
    acc.check(force).then(function (res) {
      if (res && (res.state === 'locked' || res.state === 'removed' || res.state === 'stale')) {
        blockNow(res);
      }
    }).catch(function () { });
  }

  function blockNow(info) {
    state.blockInfo = info || {};
    state.mode = 'blocked';
    state.unlocked = false;
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    var view = document.getElementById('view');
    if (view) view.innerHTML = '';
    var mr = document.getElementById('modalRoot');
    if (mr) mr.innerHTML = '';
    applyLockedClass(true);
    renderLock();
    document.dispatchEvent(new CustomEvent('hisabat:locked'));
  }

  function init() {
    state.unlocked = false;
    state.mode = initialMode();
    applyLockedClass(true);
    renderLock();
    verifyAccess(true);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('click', onClick);
    document.addEventListener('pointerdown', touch, true);
    document.addEventListener('keydown', touch, true);
    document.addEventListener('visibilitychange', function () {
      var rec = read();
      if (!rec || rec.autoLock === false) return;
      var ms = Math.max(1, rec.autoLockMin || 10) * 60000;
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (!state.unlocked) return;
      if ((hiddenAt && Date.now() - hiddenAt >= ms) || (Date.now() - lastActivity >= ms)) lockNow();
      else verifyAccess(false);
    });
  }

  global.Lock = {
    isSet: isSet,
    isUnlocked: function () { return state.unlocked; },
    afterUnlock: function (fn) {
      if (state.unlocked) { fn(); return; }
      waiters.push(fn);
    },
    lock: lockNow,
    settingsCard: settingsCard,
    record: read,
    _internal: { pbkdf2js: pbkdf2js, sha256: sha256, pbkdf2: pbkdf2 }
  };

  init();
})(window);
