/* حساباتي — طبقة البيانات (localStorage فقط، بدون أي سيرفر) */
(function (global) {
  'use strict';

  var KEY = 'hisabat.data.v1';
  var F = global.Fmt;
  var state = null;

  var PAY_METHODS = ['نقدي', 'تحويل بنكي', 'محفظة إلكترونية', 'بطاقة بنكية', 'شيك', 'آجل'];
  var EXPENSE_CATEGORIES = ['إيجار', 'اتصالات', 'مواصلات', 'مكتبية', 'فواتير مرافق', 'تدريب', 'صيانة', 'ضرائب', 'تسويق', 'أخرى'];

  /* ---------- أدوات ---------- */

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function round2(n) { return Math.round(n * 100) / 100; }

  function sortByDateDesc(list) {
    return list.slice().sort(function (a, b) {
      if (a.date === b.date) return String(b.number || b.createdAt || b.id).localeCompare(String(a.number || a.createdAt || a.id));
      return a.date < b.date ? 1 : -1;
    });
  }

  function isoFor(monthsBack, day) {
    var base = F.parseISO(F.todayISO());
    var d = new Date(base.getFullYear(), base.getMonth() - monthsBack, 1);
    var lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    var dd = Math.min(day, lastDay);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + dd).slice(-2);
  }

  function addDays(iso, days) {
    var d = F.parseISO(iso);
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function daysBetween(fromISO, toISO) {
    var a = F.parseISO(fromISO), b = F.parseISO(toISO);
    return Math.round((b - a) / 86400000);
  }

  function yearOf(iso) { return String(iso).slice(0, 4); }

  /* ---------- بيانات تجريبية ---------- */

  function demoData() {
    var customers = [
      { id: 'cust-nour', name: 'شركة النور للتوريدات', phone: '01001234567', taxNumber: '542-118-903', note: 'مراجعة حسابات شهرية', createdAt: isoFor(5, 2) },
      { id: 'cust-amal', name: 'مؤسسة الأمل للمقاولات', phone: '01122334455', taxNumber: '218-774-051', note: 'إقرارات ضريبية ودراسات جدوى', createdAt: isoFor(4, 9) },
      { id: 'cust-ikhlas', name: 'أحمد مصطفى — محل الإخلاص', phone: '01234567890', taxNumber: '', note: 'تنظيم دفاتر ومستندات', createdAt: isoFor(3, 14) },
      { id: 'cust-shifa', name: 'مركز الشفاء الطبي', phone: '01098765432', taxNumber: '603-442-118', note: 'مسك دفاتر شهري', createdAt: isoFor(2, 6) }
    ];

    function pay(date, amount, method, note) {
      return { id: uid('pay'), date: date, amount: amount, method: method || 'نقدي', note: note || '' };
    }

    function inv(seq, cust, monthsBack, day, items, opts) {
      var o = opts || {};
      var date = isoFor(monthsBack, day);
      var draft = {
        id: 'inv-' + seq,
        number: 'INV-' + yearOf(date) + '-' + ('000' + seq).slice(-4),
        customerId: cust.id,
        customerName: cust.name,
        customerPhone: cust.phone,
        customerTaxNumber: cust.taxNumber,
        date: date,
        dueDate: addDays(date, o.terms || 14),
        items: items,
        discountType: o.discountType || 'amount',
        discountValue: o.discountValue || 0,
        taxRate: o.taxRate == null ? 14 : o.taxRate,
        payments: [],
        paymentMethod: o.paymentMethod || 'آجل',
        notes: o.notes || '',
        createdAt: date
      };
      var total = computeInvoice(draft).total;
      if (o.paidFull) {
        draft.payments.push(pay(addDays(date, 3), total, o.paymentMethod || 'نقدي', 'سداد كامل'));
      } else if (o.partial) {
        draft.payments.push(pay(addDays(date, 1), o.partial, o.paymentMethod || 'تحويل بنكي', 'دفعة مقدمة'));
      }
      return draft;
    }

    var invoices = [
      inv(12, customers[0], 0, 10, [{ desc: 'مراجعة حسابات — نوفمبر', qty: 1, price: 6000 }],
        { paidFull: true, paymentMethod: 'تحويل بنكي', notes: 'تم السداد بتحويل بنكي على حساب المؤسسة.' }),
      inv(13, customers[1], 0, 8, [
        { desc: 'إعداد إقرار ضريبة القيمة المضافة', qty: 1, price: 4500 },
        { desc: 'استشارات محاسبية (بالساعة)', qty: 6, price: 350 }
      ], { discountType: 'percent', discountValue: 10, partial: 3000, paymentMethod: 'تحويل بنكي', terms: 14, notes: 'دفعة مقدمة، والباقي عند التسليم.' }),
      inv(14, customers[2], 0, 5, [{ desc: 'تنظيم دفاتر ومستندات المحل', qty: 1, price: 2800 }],
        { paymentMethod: 'آجل', terms: 14 }),
      inv(11, customers[3], 1, 27, [{ desc: 'مسك دفاتر شهر نوفمبر', qty: 1, price: 3500 }],
        { paidFull: true, paymentMethod: 'نقدي' }),
      inv(10, customers[1], 1, 15, [{ desc: 'دراسة جدوى مصغّرة لمشروع', qty: 1, price: 7500 }],
        { discountType: 'amount', discountValue: 500, paidFull: true, paymentMethod: 'شيك', notes: 'شيك رقم ٤٥٢١ — بنك مصر.' }),
      inv(9, customers[0], 2, 20, [{ desc: 'مراجعة حسابات سبتمبر', qty: 1, price: 6000 }],
        { paidFull: true, paymentMethod: 'تحويل بنكي' }),
      inv(8, customers[2], 2, 2, [{ desc: 'إقرار ضريبة القيمة المضافة — الربع الثالث', qty: 1, price: 1800 }],
        { paymentMethod: 'آجل', terms: 40 }),
      inv(6, customers[0], 1, 20, [{ desc: 'تسوية حسابات شهر أكتوبر', qty: 1, price: 1900 }],
        { paymentMethod: 'آجل', terms: 14 }),
      inv(7, customers[3], 3, 6, [{ desc: 'أعمال محاسبية متأخرة — أغسطس وسبتمبر', qty: 1, price: 2200 }],
        { paymentMethod: 'آجل', terms: 14 })
    ];

    var expenses = [
      { id: uid('exp'), date: isoFor(0, 12), title: 'إيجار المكتب', amount: 2500, category: 'إيجار', method: 'تحويل بنكي', notes: 'إيجار شهر ديسمبر', customerId: '' },
      { id: uid('exp'), date: isoFor(0, 11), title: 'إنترنت المنزل والمكتب', amount: 350, category: 'اتصالات', method: 'محفظة إلكترونية', notes: '', customerId: '' },
      { id: uid('exp'), date: isoFor(0, 9), title: 'مواصلات زيارات عملاء', amount: 480, category: 'مواصلات', method: 'نقدي', notes: 'زيارات النور والأمل', customerId: 'cust-nour' },
      { id: uid('exp'), date: isoFor(0, 3), title: 'أدوات مكتبية وطباعة', amount: 265, category: 'مكتبية', method: 'نقدي', notes: '', customerId: '' },
      { id: uid('exp'), date: isoFor(1, 28), title: 'كهرباء ومياه', amount: 610, category: 'فواتير مرافق', method: 'محفظة إلكترونية', notes: '', customerId: '' },
      { id: uid('exp'), date: isoFor(1, 20), title: 'اشتراك منصة تعلم ERP', amount: 900, category: 'تدريب', method: 'بطاقة بنكية', notes: 'دورة أودو المجانية + شهادة', customerId: '' },
      { id: uid('exp'), date: isoFor(1, 5), title: 'إيجار المكتب', amount: 2500, category: 'إيجار', method: 'تحويل بنكي', notes: '', customerId: '' },
      { id: uid('exp'), date: isoFor(2, 15), title: 'صيانة لابتوب', amount: 750, category: 'صيانة', method: 'نقدي', notes: '', customerId: '' },
      { id: uid('exp'), date: isoFor(2, 4), title: 'إيجار المكتب', amount: 2500, category: 'إيجار', method: 'تحويل بنكي', notes: '', customerId: '' }
    ];

    return {
      version: 3,
      seeded: true,
      createdAt: F.todayISO(),
      settings: {
        companyName: 'مؤسسة محمد أحمد للمحاسبة',
        ownerName: 'محمد أحمد',
        phone: '01001234567',
        taxNumber: '512-330-774',
        address: 'المنصورة — الدقهلية',
        taxRate: 14,
        defaultTerms: 14,
        currency: 'EGP'
      },
      customers: customers,
      invoices: invoices,
      expenses: expenses
    };
  }

  /* ---------- قراءة وكتابة ---------- */

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalizeInvoice(i) {
    var inv = i || {};
    inv.items = Array.isArray(inv.items) ? inv.items.map(function (it) {
      return { desc: String(it.desc || ''), qty: F.parseNum(it.qty), price: F.parseNum(it.price) };
    }) : [];
    inv.taxRate = F.parseNum(inv.taxRate);
    inv.discountType = inv.discountType === 'percent' ? 'percent' : 'amount';
    inv.discountValue = F.parseNum(inv.discountValue);
    inv.payments = Array.isArray(inv.payments) ? inv.payments.map(function (p) {
      return {
        id: p.id || uid('pay'),
        date: p.date || inv.date || F.todayISO(),
        amount: F.parseNum(p.amount),
        method: String(p.method || 'نقدي'),
        note: String(p.note || '')
      };
    }) : [];
    if (!inv.payments.length && F.parseNum(inv.paid) > 0) {
      inv.payments.push({ id: uid('pay'), date: inv.date || F.todayISO(), amount: F.parseNum(inv.paid), method: String(inv.paymentMethod || 'نقدي'), note: '' });
    }
    delete inv.paid;
    inv.date = inv.date || F.todayISO();
    inv.dueDate = inv.dueDate || addDays(inv.date, 14);
    inv.paymentMethod = inv.paymentMethod || 'آجل';
    inv.notes = inv.notes || '';
    inv.customerPhone = inv.customerPhone || '';
    inv.customerTaxNumber = inv.customerTaxNumber || '';
    inv.number = inv.number || 'INV-' + yearOf(inv.date) + '-0001';
    return inv;
  }

  function normalize(data) {
    var out = data && typeof data === 'object' ? data : {};
    out.settings = out.settings || {};
    out.settings.companyName = out.settings.companyName || 'مؤسسة محمد أحمد للمحاسبة';
    out.settings.ownerName = out.settings.ownerName || '';
    out.settings.phone = out.settings.phone || '';
    out.settings.taxNumber = out.settings.taxNumber || '';
    out.settings.address = out.settings.address || '';
    out.settings.taxRate = F.parseNum(out.settings.taxRate == null ? 14 : out.settings.taxRate);
    out.settings.defaultTerms = F.parseNum(out.settings.defaultTerms == null ? 14 : out.settings.defaultTerms);
    out.settings.currency = 'EGP';
    out.customers = Array.isArray(out.customers) ? out.customers.map(function (c) {
      return {
        id: c.id || uid('cust'),
        name: String(c.name || ''),
        phone: String(c.phone || ''),
        taxNumber: String(c.taxNumber || ''),
        note: String(c.note || ''),
        createdAt: c.createdAt || F.todayISO()
      };
    }) : [];
    out.invoices = Array.isArray(out.invoices) ? out.invoices.map(normalizeInvoice) : [];
    out.expenses = Array.isArray(out.expenses) ? out.expenses.map(function (e) {
      return {
        id: e.id || uid('exp'),
        date: e.date || F.todayISO(),
        title: String(e.title || ''),
        amount: F.parseNum(e.amount),
        category: String(e.category || 'أخرى'),
        method: String(e.method || 'نقدي'),
        notes: String(e.notes || ''),
        customerId: e.customerId || ''
      };
    }) : [];
    out.version = 3;
    return out;
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        state = normalize(JSON.parse(raw));
        persist();
        return;
      } catch (e) {
        state = normalize(demoData());
        persist();
        return;
      }
    }
    state = normalize(demoData());
    persist();
  }

  /* ---------- الحسابات ---------- */

  function computeInvoice(inv) {
    var lines = (inv.items || []).map(function (it) {
      var q = F.parseNum(it.qty), p = F.parseNum(it.price);
      return { desc: it.desc, qty: q, price: p, total: round2(q * p) };
    });
    var subtotal = 0;
    lines.forEach(function (l) { subtotal += l.total; });
    subtotal = round2(subtotal);
    var dType = inv.discountType === 'percent' ? 'percent' : 'amount';
    var dValue = F.parseNum(inv.discountValue);
    var discount = dType === 'percent' ? round2(subtotal * dValue / 100) : round2(dValue);
    if (discount > subtotal) discount = subtotal;
    if (discount < 0) discount = 0;
    var taxable = round2(subtotal - discount);
    var taxRate = F.parseNum(inv.taxRate);
    var tax = round2(taxable * taxRate / 100);
    var total = round2(taxable + tax);
    var paid = 0;
    (inv.payments || []).forEach(function (p) { paid += F.parseNum(p.amount); });
    paid = round2(paid);
    var remaining = round2(total - paid);
    var status = remaining <= 0.009 && total > 0 ? 'paid' : (paid > 0.009 ? 'partial' : 'unpaid');
    var today = F.todayISO();
    var overdueDays = remaining > 0.009 && inv.dueDate && inv.dueDate < today ? daysBetween(inv.dueDate, today) : 0;
    return {
      lines: lines,
      subtotal: subtotal,
      discountType: dType,
      discountValue: dValue,
      discount: discount,
      taxable: taxable,
      taxRate: taxRate,
      tax: tax,
      total: total,
      paid: paid,
      remaining: remaining,
      status: status,
      overdueDays: overdueDays
    };
  }

  function inMonth(iso, ymStr) { return F.ym(iso) === ymStr; }

  function monthSummary(ymStr) {
    var revenue = 0, invoiceCount = 0, collected = 0, due = 0, tax = 0, sales = 0;
    state.invoices.forEach(function (inv) {
      if (!inMonth(inv.date, ymStr)) return;
      var c = computeInvoice(inv);
      revenue += c.total;
      sales += c.taxable;
      tax += c.tax;
      collected += Math.min(c.paid, c.total);
      due += Math.max(c.remaining, 0);
      invoiceCount += 1;
    });
    var expenses = 0, expenseCount = 0;
    state.expenses.forEach(function (ex) {
      if (!inMonth(ex.date, ymStr)) return;
      expenses += F.parseNum(ex.amount);
      expenseCount += 1;
    });
    return {
      ym: ymStr,
      revenue: round2(revenue),
      sales: round2(sales),
      tax: round2(tax),
      collected: round2(collected),
      due: round2(due),
      invoiceCount: invoiceCount,
      expenses: round2(expenses),
      expenseCount: expenseCount,
      net: round2(revenue - expenses)
    };
  }

  function monthlySeries(count) {
    var out = [];
    var start = F.ym(F.todayISO());
    for (var i = count - 1; i >= 0; i--) {
      out.push(monthSummary(F.shiftMonth(start, -i)));
    }
    return out;
  }

  function expensesByCategory(ymStr) {
    var map = {};
    state.expenses.forEach(function (ex) {
      if (ymStr && !inMonth(ex.date, ymStr)) return;
      var key = ex.category || 'أخرى';
      map[key] = (map[key] || 0) + F.parseNum(ex.amount);
    });
    return Object.keys(map).map(function (k) { return { category: k, amount: round2(map[k]) }; })
      .sort(function (a, b) { return b.amount - a.amount; });
  }

  function customerStats(id) {
    var count = 0, total = 0, paid = 0, due = 0;
    state.invoices.forEach(function (inv) {
      if (inv.customerId !== id) return;
      var c = computeInvoice(inv);
      count += 1;
      total += c.total;
      paid += Math.min(c.paid, c.total);
      due += Math.max(c.remaining, 0);
    });
    return { count: count, total: round2(total), paid: round2(paid), due: round2(due) };
  }

  function dueTotal() {
    var due = 0, overdue = 0, today = F.todayISO();
    state.invoices.forEach(function (inv) {
      var c = computeInvoice(inv);
      if (c.remaining > 0.009) {
        due += c.remaining;
        if (inv.dueDate && inv.dueDate < today) overdue += c.remaining;
      }
    });
    return { due: round2(due), overdue: round2(overdue) };
  }

  /* أعمار الديون */
  function agingReport() {
    var today = F.todayISO();
    var buckets = { current: 0, d30: 0, d60: 0, d90: 0 };
    var rowsMap = {};
    state.invoices.forEach(function (inv) {
      var c = computeInvoice(inv);
      if (c.remaining <= 0.009) return;
      var key = inv.customerId || 'unknown';
      if (!rowsMap[key]) {
        rowsMap[key] = { customerId: key, customerName: inv.customerName || 'بدون عميل', phone: inv.customerPhone || '', current: 0, d30: 0, d60: 0, d90: 0, total: 0, invoices: 0, oldestDays: 0 };
      }
      var row = rowsMap[key];
      var days = inv.dueDate ? daysBetween(inv.dueDate, today) : 0;
      var bucket = days <= 0 ? 'current' : (days <= 30 ? 'd30' : (days <= 60 ? 'd60' : 'd90'));
      row[bucket] += c.remaining;
      row.total += c.remaining;
      row.invoices += 1;
      if (days > row.oldestDays) row.oldestDays = days;
      buckets[bucket] += c.remaining;
    });
    var rows = Object.keys(rowsMap).map(function (k) {
      var r = rowsMap[k];
      r.current = round2(r.current); r.d30 = round2(r.d30); r.d60 = round2(r.d60); r.d90 = round2(r.d90); r.total = round2(r.total);
      return r;
    }).sort(function (a, b) { return b.total - a.total; });
    return {
      rows: rows,
      buckets: {
        current: round2(buckets.current), d30: round2(buckets.d30), d60: round2(buckets.d60), d90: round2(buckets.d90)
      },
      total: round2(buckets.current + buckets.d30 + buckets.d60 + buckets.d90)
    };
  }

  /* تقرير ضريبة القيمة المضافة */
  function vatReport(ymStr) {
    var sales = 0, taxCollected = 0, gross = 0, invoices = [];
    state.invoices.forEach(function (inv) {
      if (!inMonth(inv.date, ymStr)) return;
      var c = computeInvoice(inv);
      sales += c.taxable;
      taxCollected += c.tax;
      gross += c.total;
      invoices.push({
        id: inv.id,
        number: inv.number,
        customerName: inv.customerName,
        date: inv.date,
        taxable: c.taxable,
        tax: c.tax,
        total: c.total
      });
    });
    invoices.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var expenses = 0;
    state.expenses.forEach(function (ex) {
      if (inMonth(ex.date, ymStr)) expenses += F.parseNum(ex.amount);
    });
    return {
      ym: ymStr,
      sales: round2(sales),
      taxCollected: round2(taxCollected),
      gross: round2(gross),
      expenses: round2(expenses),
      net: round2(taxCollected - expenses),
      invoices: invoices
    };
  }

  function nextInvoiceNumber() {
    var year = F.todayISO().slice(0, 4);
    var max = 0;
    state.invoices.forEach(function (inv) {
      var m = /^INV-(\d{4})-(\d+)$/.exec(String(inv.number || ''));
      if (m && m[1] === year) max = Math.max(max, parseInt(m[2], 10));
    });
    return 'INV-' + year + '-' + ('000' + (max + 1)).slice(-4);
  }

  /* ---------- تعديل البيانات ---------- */

  function addCustomer(data) {
    var c = {
      id: uid('cust'),
      name: String(data.name || '').trim(),
      phone: String(data.phone || '').trim(),
      taxNumber: String(data.taxNumber || '').trim(),
      note: String(data.note || '').trim(),
      createdAt: F.todayISO()
    };
    state.customers.push(c);
    persist();
    return c;
  }

  function updateCustomer(id, patch) {
    var c = state.customers.filter(function (x) { return x.id === id; })[0];
    if (!c) return null;
    Object.keys(patch).forEach(function (k) { c[k] = patch[k]; });
    state.invoices.forEach(function (inv) {
      if (inv.customerId === id) {
        inv.customerName = c.name;
        inv.customerPhone = c.phone;
        inv.customerTaxNumber = c.taxNumber;
      }
    });
    persist();
    return c;
  }

  function deleteCustomer(id) {
    state.customers = state.customers.filter(function (c) { return c.id !== id; });
    persist();
  }

  function addInvoice(data) {
    var inv = normalizeInvoice({
      id: uid('inv'),
      number: data.number || nextInvoiceNumber(),
      customerId: data.customerId,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      customerTaxNumber: data.customerTaxNumber,
      date: data.date,
      dueDate: data.dueDate,
      items: data.items,
      discountType: data.discountType,
      discountValue: data.discountValue,
      taxRate: data.taxRate,
      payments: data.payments,
      paymentMethod: data.paymentMethod,
      notes: data.notes,
      createdAt: F.todayISO()
    });
    state.invoices.push(inv);
    persist();
    return inv;
  }

  function updateInvoice(id, data) {
    var inv = state.invoices.filter(function (x) { return x.id === id; })[0];
    if (!inv) return null;
    Object.keys(data).forEach(function (k) {
      if (k === 'id') return;
      inv[k] = data[k];
    });
    normalizeInvoice(inv);
    persist();
    return inv;
  }

  function addPayment(invoiceId, payment) {
    var inv = state.invoices.filter(function (x) { return x.id === invoiceId; })[0];
    if (!inv) return null;
    inv.payments.push({
      id: uid('pay'),
      date: payment.date || F.todayISO(),
      amount: F.parseNum(payment.amount),
      method: payment.method || 'نقدي',
      note: payment.note || ''
    });
    persist();
    return inv;
  }

  function deletePayment(invoiceId, paymentId) {
    var inv = state.invoices.filter(function (x) { return x.id === invoiceId; })[0];
    if (!inv) return null;
    inv.payments = inv.payments.filter(function (p) { return p.id !== paymentId; });
    persist();
    return inv;
  }

  function payInFull(invoiceId) {
    var inv = state.invoices.filter(function (x) { return x.id === invoiceId; })[0];
    if (!inv) return null;
    var c = computeInvoice(inv);
    if (c.remaining <= 0) return inv;
    inv.payments.push({
      id: uid('pay'),
      date: F.todayISO(),
      amount: c.remaining,
      method: inv.paymentMethod && inv.paymentMethod !== 'آجل' ? inv.paymentMethod : 'نقدي',
      note: 'سداد المتبقي'
    });
    persist();
    return inv;
  }

  function deleteInvoice(id) {
    state.invoices = state.invoices.filter(function (x) { return x.id !== id; });
    persist();
  }

  function addExpense(data) {
    var ex = {
      id: uid('exp'),
      date: data.date || F.todayISO(),
      title: String(data.title || '').trim(),
      amount: F.parseNum(data.amount),
      category: String(data.category || 'أخرى').trim(),
      method: String(data.method || 'نقدي').trim(),
      notes: String(data.notes || '').trim(),
      customerId: data.customerId || ''
    };
    state.expenses.push(ex);
    persist();
    return ex;
  }

  function deleteExpense(id) {
    state.expenses = state.expenses.filter(function (x) { return x.id !== id; });
    persist();
  }

  function updateSettings(patch) {
    Object.keys(patch).forEach(function (k) { state.settings[k] = patch[k]; });
    persist();
  }

  /* ---------- نسخ احتياطي ---------- */

  function exportJSON() {
    return JSON.stringify({
      app: 'hisabat',
      version: 3,
      exportedAt: new Date().toISOString(),
      data: state
    }, null, 2);
  }

  function importJSON(text) {
    var parsed = JSON.parse(text);
    var data = parsed && parsed.data ? parsed.data : parsed;
    if (!data || !Array.isArray(data.invoices)) throw new Error('ملف غير صالح');
    state = normalize(data);
    state.seeded = false;
    persist();
    return true;
  }

  function clearAll() {
    state = normalize({
      settings: state.settings,
      customers: [],
      invoices: [],
      expenses: []
    });
    state.seeded = false;
    persist();
  }

  function resetDemo() {
    var s = demoData();
    s.settings = state.settings;
    state = normalize(s);
    persist();
  }

  function storageInfo() {
    var bytes = 0;
    try { bytes = (localStorage.getItem(KEY) || '').length; } catch (e) { bytes = 0; }
    return { bytes: bytes * 2, kb: Math.max(1, Math.round(bytes * 2 / 1024)) };
  }

  /* ---------- واجهة الاستخدام ---------- */

  load();

  global.Store = {
    PAY_METHODS: PAY_METHODS,
    EXPENSE_CATEGORIES: EXPENSE_CATEGORIES,
    get state() { return state; },
    settings: function () { return state.settings; },
    customers: function () {
      return state.customers.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
    },
    customer: function (id) { return state.customers.filter(function (c) { return c.id === id; })[0] || null; },
    invoices: function () { return sortByDateDesc(state.invoices); },
    invoice: function (id) { return state.invoices.filter(function (i) { return i.id === id; })[0] || null; },
    expenses: function () { return sortByDateDesc(state.expenses); },
    addCustomer: addCustomer,
    updateCustomer: updateCustomer,
    deleteCustomer: deleteCustomer,
    addInvoice: addInvoice,
    updateInvoice: updateInvoice,
    addPayment: addPayment,
    deletePayment: deletePayment,
    payInFull: payInFull,
    deleteInvoice: deleteInvoice,
    addExpense: addExpense,
    deleteExpense: deleteExpense,
    updateSettings: updateSettings,
    computeInvoice: computeInvoice,
    monthSummary: monthSummary,
    monthlySeries: monthlySeries,
    expensesByCategory: expensesByCategory,
    customerStats: customerStats,
    dueTotal: dueTotal,
    agingReport: agingReport,
    vatReport: vatReport,
    nextInvoiceNumber: nextInvoiceNumber,
    exportJSON: exportJSON,
    importJSON: importJSON,
    clearAll: clearAll,
    resetDemo: resetDemo,
    storageInfo: storageInfo,
    addDays: addDays,
    daysBetween: daysBetween,
    round2: round2,
    clone: clone
  };
})(window);
