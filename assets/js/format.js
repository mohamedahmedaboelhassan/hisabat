/* حساباتي — تنسيق الأرقام والتواريخ (أرقام عربية + جنيه مصري) */
(function (global) {
  'use strict';

  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function arabize(str) {
    return String(str).replace(/\d/g, function (d) { return AR[+d]; });
  }

  function latinize(str) {
    return String(str == null ? '' : str)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  function parseNum(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    var s = latinize(value)
      .replace(/[٬,\s\u00a0]/g, '')
      .replace(/٫/g, '.')
      .replace(/[^\d.\-]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  function group(s) {
    return s.replace(/,/g, '٬').replace(/\./g, '٫');
  }

  function num(value, decimals) {
    var d = typeof decimals === 'number' ? decimals : 2;
    var n = typeof value === 'number' ? value : parseNum(value);
    if (!isFinite(n)) n = 0;
    var s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (n < 0 ? '-' : '') + arabize(group(s));
  }

  function int(value) { return num(value, 0); }

  function money(value, decimals) { return num(value, typeof decimals === 'number' ? decimals : 2) + ' ج.م'; }

  function moneyRound(value) { return num(Math.round(parseNum(value)), 0) + ' ج.م'; }

  function pct(value) { return num(value, value % 1 === 0 ? 0 : 1) + '٪'; }

  var UNITS = {
    invoice: ['فاتورة', 'فاتورتين', 'فواتير', 'فاتورة'],
    customer: ['عميل', 'عميلين', 'عملاء', 'عميل'],
    payment: ['دفعة', 'دفعتين', 'دفعات', 'دفعة'],
    expense: ['بند', 'بندين', 'بنود', 'بند'],
    day: ['يوم', 'يومين', 'أيام', 'يوم']
  };

  function count(value, unit) {
    var n = Math.abs(Math.round(parseNum(value)));
    var u = UNITS[unit] || ['', '', '', ''];
    var word = n === 1 ? u[0] : n === 2 ? u[1] : (n >= 3 && n <= 10 ? u[2] : u[3]);
    return arabize(String(n)) + ' ' + word;
  }

  function qty(value) {
    var n = parseNum(value);
    return num(n, n % 1 === 0 ? 0 : 2);
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseISO(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    var d = new Date(iso);
    return isNaN(d.getTime()) ? new Date() : d;
  }

  function ym(iso) { return String(iso || '').slice(0, 7); }

  function monthName(ymStr) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(ymStr));
    if (!m) return '';
    return MONTHS[+m[2] - 1] + ' ' + arabize(m[1]);
  }

  function monthShort(ymStr) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(ymStr));
    return m ? MONTHS[+m[2] - 1] : String(ymStr);
  }

  function dateLong(iso) {
    var d = parseISO(iso);
    return arabize(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + arabize(d.getFullYear());
  }

  function dateShort(iso) {
    var d = parseISO(iso);
    return arabize(pad2(d.getDate())) + '/' + arabize(pad2(d.getMonth() + 1)) + '/' + arabize(d.getFullYear());
  }

  function dateWithDay(iso) {
    var d = parseISO(iso);
    return DAYS[d.getDay()] + ' ' + dateLong(iso);
  }

  function shiftMonth(ymStr, delta) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(ymStr));
    if (!m) return ymStr;
    var d = new Date(+m[1], +m[2] - 1 + delta, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function nowStamp() {
    var d = new Date();
    return dateLong(todayISO()) + ' — ' + arabize(pad2(d.getHours()) + ':' + pad2(d.getMinutes()));
  }

  function arabizeField(input) {
    if (!input || input.value == null) return;
    var raw = input.value;
    var converted = arabize(latinize(raw));
    if (converted === raw) return;
    var start = input.selectionStart;
    var end = input.selectionEnd;
    input.value = converted;
    try {
      if (start != null) input.setSelectionRange(start, end);
    } catch (e) { /* type=date وغيرها */ }
  }

  global.Fmt = {
    arabize: arabize,
    latinize: latinize,
    parseNum: parseNum,
    num: num,
    int: int,
    money: money,
    moneyRound: moneyRound,
    pct: pct,
    qty: qty,
    count: count,
    todayISO: todayISO,
    parseISO: parseISO,
    ym: ym,
    monthName: monthName,
    monthShort: monthShort,
    dateLong: dateLong,
    dateShort: dateShort,
    dateWithDay: dateWithDay,
    shiftMonth: shiftMonth,
    nowStamp: nowStamp,
    arabizeField: arabizeField,
    MONTHS: MONTHS
  };
})(window);
