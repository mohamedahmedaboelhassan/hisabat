/* حساباتي — أدوات الواجهة: أيقونات، تنبيهات، نوافذ، رسوم بيانية */
(function (global) {
  'use strict';
  var F = global.Fmt;

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function icon(name, cls) {
    return '<svg class="i ' + (cls || '') + '"><use href="#i-' + name + '"/></svg>';
  }

  var toastTimer = null;
  function toast(message) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function closeModal() {
    var root = document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
  }

  function openModal(html) {
    var root = document.getElementById('modalRoot');
    root.innerHTML = '<div class="modal-backdrop" data-action="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    var first = root.querySelector('input, select, textarea, button');
    if (first) setTimeout(function () { first.focus(); }, 60);
  }

  function confirm(opts) {
    var o = opts || {};
    return new Promise(function (resolve) {
      openModal(
        '<h3>' + esc(o.title || 'تأكيد') + '</h3>' +
        '<p>' + esc(o.message || '') + '</p>' +
        '<div class="modal-actions">' +
        '<button class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-action="modal-confirm">' + esc(o.confirmText || 'تأكيد') + '</button>' +
        '<button class="btn btn-ghost" data-action="modal-cancel">إلغاء</button>' +
        '</div>'
      );
      global.__confirmResolve = resolve;
    });
  }

  function settleConfirm(value) {
    var fn = global.__confirmResolve;
    global.__confirmResolve = null;
    closeModal();
    if (typeof fn === 'function') fn(value);
  }

  /* ---------- رسوم بيانية (SVG محلي بدون مكتبات) ---------- */

  function niceMax(value) {
    if (value <= 0) return 1000;
    var pow = Math.pow(10, Math.floor(Math.log10(value)));
    var steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) {
      if (value <= steps[i] * pow) return steps[i] * pow;
    }
    return 10 * pow;
  }

  function compact(value) {
    var n = Math.abs(value);
    if (n >= 1000000) return F.num(value / 1000000, 1) + ' م';
    if (n >= 1000) return F.num(value / 1000, n >= 10000 ? 0 : 1) + ' ألف';
    return F.num(value, 0);
  }

  function isCompact() { return window.innerWidth < 900; }

  function chart(series, opts) {
    var o = opts || {};
    var small = o.compact == null ? isCompact() : !!o.compact;
    var W = small ? 400 : 620;
    var H = small ? 232 : 250;
    var padTop = 20, padBottom = 34;
    var padLeft = small ? 6 : 10;
    var padRight = small ? 56 : 66;
    var innerW = W - padLeft - padRight;
    var innerH = H - padTop - padBottom;
    var x0 = padLeft, x1 = W - padRight;
    var max = 0;
    series.forEach(function (s) { max = Math.max(max, s.revenue, s.expenses); });
    max = niceMax(max * 1.06);
    var groupW = innerW / Math.max(series.length, 1);
    var barW = Math.min(small ? 17 : 26, groupW * 0.3);
    var fs = small ? 11 : 12;
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="إيرادات ومصروفات آخر ' + series.length + ' شهور">');

    for (var g = 0; g <= 4; g++) {
      var y = padTop + innerH * g / 4;
      var val = max * (1 - g / 4);
      parts.push('<line x1="' + x0 + '" y1="' + y.toFixed(1) + '" x2="' + x1 + '" y2="' + y.toFixed(1) + '" stroke="#E8EFEC" stroke-width="1"/>');
      parts.push('<text x="' + (W - 6) + '" y="' + (y + 4).toFixed(1) + '" font-size="' + fs + '" fill="#8B9C95" text-anchor="start" direction="rtl">' + compact(val) + '</text>');
    }

    series.forEach(function (s, i) {
      var slot = series.length - 1 - i;
      var cx = x1 - groupW * (slot + 0.5);
      var hR = max ? (s.revenue / max) * innerH : 0;
      var hE = max ? (s.expenses / max) * innerH : 0;
      var xR = cx + barW * 0.58;
      var xE = cx - barW * 0.58 - barW;
      parts.push('<rect x="' + xR.toFixed(1) + '" y="' + (padTop + innerH - hR).toFixed(1) + '" width="' + barW + '" height="' + Math.max(hR, 1.5).toFixed(1) + '" rx="5" fill="url(#gradRev)"><title>' + esc(F.monthName(s.ym)) + ' — إيرادات: ' + esc(F.moneyRound(s.revenue)) + '</title></rect>');
      parts.push('<rect x="' + xE.toFixed(1) + '" y="' + (padTop + innerH - hE).toFixed(1) + '" width="' + barW + '" height="' + Math.max(hE, 1.5).toFixed(1) + '" rx="5" fill="#D8E3DF"><title>' + esc(F.monthName(s.ym)) + ' — مصروفات: ' + esc(F.moneyRound(s.expenses)) + '</title></rect>');
      parts.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" font-size="' + (fs + 0.5) + '" fill="#75887F" text-anchor="middle" direction="rtl">' + esc(F.monthShort(s.ym)) + '</text>');
    });

    parts.push('<line x1="' + x0 + '" y1="' + (padTop + innerH) + '" x2="' + x1 + '" y2="' + (padTop + innerH) + '" stroke="#DDE7E3" stroke-width="1"/>');
    parts.push('<defs><linearGradient id="gradRev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#17A375"/><stop offset="100%" stop-color="#0B6B4F"/></linearGradient></defs>');
    parts.push('</svg>');
    return parts.join('');
  }

  function legend() {
    return '<div class="legend"><span><i style="background:linear-gradient(180deg,#17A375,#0B6B4F)"></i> إيرادات</span><span><i style="background:#D8E3DF"></i> مصروفات</span></div>';
  }

  function bars(items, total) {
    if (!items.length) return '<div class="empty"><strong>لا مصروفات في هذا الشهر</strong><p>أضف مصروفًا ليظهر توزيعه هنا.</p></div>';
    var max = items[0].amount || 1;
    return '<div class="bars">' + items.map(function (it) {
      var pct = total ? Math.round(it.amount / total * 100) : 0;
      return '<div class="bar-item">' +
        '<div class="bar-top"><span class="t">' + esc(it.category) + '</span><span class="v">' + esc(F.money(it.amount, 0)) + ' <small style="color:#8B9C95;font-weight:500">' + F.pct(pct) + '</small></span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(3, Math.round(it.amount / max * 100)) + '%"></div></div>' +
        '</div>';
    }).join('') + '</div>';
  }

  function statusBadge(inv, calc) {
    var c = calc || global.Store.computeInvoice(inv);
    if (c.status === 'paid') return '<span class="badge badge-paid">' + icon('check') + 'مدفوعة</span>';
    if (c.overdueDays > 0) return '<span class="badge badge-overdue">متأخرة ' + F.int(c.overdueDays) + ' يوم</span>';
    if (c.status === 'partial') return '<span class="badge badge-partial">مدفوعة جزئيًا</span>';
    return '<span class="badge badge-unpaid">غير مدفوعة</span>';
  }

  function empty(title, text, actionHtml) {
    return '<div class="empty"><strong>' + esc(title) + '</strong><p>' + esc(text) + '</p>' + (actionHtml || '') + '</div>';
  }

  function dateField(id, iso, attrs) {
    return '<div class="date-wrap">' +
      '<input class="inp" type="text" readonly tabindex="-1" value="' + esc(F.dateShort(iso)) + '" data-date-display="' + esc(id) + '">' +
      '<input class="inp date-native" type="date" id="' + esc(id) + '" value="' + esc(iso) + '" data-date-native ' + (attrs || '') + '>' +
      '</div>';
  }

  function options(list, selected) {
    return list.map(function (v) {
      return '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '') + '>' + esc(v) + '</option>';
    }).join('');
  }

  function monthOptions(selected) {
    var set = {};
    global.Store.state.invoices.forEach(function (i) { set[F.ym(i.date)] = 1; });
    global.Store.state.expenses.forEach(function (e) { set[F.ym(e.date)] = 1; });
    var now = F.ym(F.todayISO());
    set[now] = 1;
    var list = Object.keys(set).sort().reverse();
    if (selected && list.indexOf(selected) === -1) list.unshift(selected);
    return list.map(function (m) {
      return '<option value="' + m + '"' + (m === selected ? ' selected' : '') + '>' + esc(F.monthName(m)) + '</option>';
    }).join('');
  }

  global.UI = {
    esc: esc,
    icon: icon,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    confirm: confirm,
    settleConfirm: settleConfirm,
    chart: chart,
    legend: legend,
    bars: bars,
    statusBadge: statusBadge,
    empty: empty,
    options: options,
    dateField: dateField,
    isCompact: isCompact,
    monthOptions: monthOptions,
    compact: compact
  };
})(window);
