/* حساباتي — شاشات: الرئيسية، الفواتير، الفاتورة */
(function (global) {
  'use strict';
  var F = global.Fmt, UI = global.UI, S = global.Store;
  var esc = UI.esc, icon = UI.icon;

  function rowInvoice(inv) {
    var c = S.computeInvoice(inv);
    return '<div class="row" data-route="#/invoices/' + esc(inv.id) + '">' +
      '<div class="row-main">' +
      '<div class="row-title">' + esc(inv.customerName || 'بدون عميل') + '</div>' +
      '<div class="row-meta">' + esc(inv.number) + ' · ' + esc(F.dateShort(inv.date)) + (c.remaining > 0 ? ' · متبقي ' + esc(F.money(c.remaining, 0)) : '') + '</div>' +
      '</div>' +
      '<div class="row-amount">' + esc(F.money(c.total)) + '<small>' + esc(inv.paymentMethod || '') + '</small></div>' +
      UI.statusBadge(inv, c) +
      '<div class="row-actions">' +
      (c.remaining > 0.009 ? '<button class="icon-btn" title="تسجيل سداد كامل" data-action="pay-full" data-id="' + esc(inv.id) + '">' + icon('check') + '</button>' : '') +
      '</div>' +
      '</div>';
  }

  function dataCard() {
    var info = S.storageInfo();
    return '<section class="card" style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">' +
      '<span class="pill pill-ok" style="height:40px">' + icon('device') + '<span>البيانات محفوظة على هذا الجهاز</span></span>' +
      '<div style="flex:1;min-width:220px">' +
      '<p style="font-size:13px;color:#3B4F49">مفيش سيرفر ومفيش حساب على الإنترنت: كل فواتيرك ومصروفاتك متخزنة في متصفح الجهاز ده بس (' + esc(F.int(info.kb)) + ' كيلوبايت). اعمل نسخة احتياطية كل فترة.</p>' +
      '</div>' +
      '<div style="display:flex;gap:8px">' +
      '<button class="btn btn-soft btn-sm" data-action="export-json">' + icon('download') + 'تصدير JSON</button>' +
      '<a class="btn btn-ghost btn-sm" href="#/settings">الإعدادات</a>' +
      '</div>' +
      '</section>';
  }

  function home() {
    var nowYm = F.ym(F.todayISO());
    var cur = S.monthSummary(nowYm);
    var prev = S.monthSummary(F.shiftMonth(nowYm, -1));
    var series = S.monthlySeries(6);
    var due = S.dueTotal();
    var recent = S.invoices().slice(0, 5);
    var diff = cur.net - prev.net;
    var cats = S.expensesByCategory(nowYm);

    var html = '';
    html += '<div class="kpis">' +
      '<div class="kpi kpi-hero"><div class="kpi-label">إيرادات ' + esc(F.monthName(nowYm)) + '</div>' +
      '<div class="kpi-value">' + esc(F.money(cur.revenue, 0)) + '</div>' +
      '<div class="kpi-foot">' + esc(F.count(cur.invoiceCount, 'invoice')) + ' · محصّل ' + esc(F.int(cur.collected)) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">مصروفات الشهر</div>' +
      '<div class="kpi-value">' + esc(F.money(cur.expenses, 0)) + '</div>' +
      '<div class="kpi-foot">' + esc(F.count(cur.expenseCount, 'expense')) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">صافي الربح</div>' +
      '<div class="kpi-value">' + esc(F.money(cur.net, 0)) + '</div>' +
      '<div class="kpi-foot">' + (diff >= 0 ? '<span class="up">+' + esc(F.money(diff, 0)) + '</span>' : '<span class="down">' + esc(F.money(diff, 0)) + '</span>') + ' عن الشهر الماضي</div></div>' +
      '<div class="kpi"><div class="kpi-label">مستحقات لدى العملاء</div>' +
      '<div class="kpi-value sm">' + esc(F.money(due.due, 0)) + '</div>' +
      '<div class="kpi-foot"><span class="down">' + esc(F.money(due.overdue, 0)) + '</span> متأخرة</div></div>' +
      '</div>';

    html += '<div class="cols">' +
      '<section class="card"><div class="card-head"><div><h2>حركة آخر ٦ شهور</h2><div class="sub">الإيرادات مقابل المصروفات</div></div>' +
      '<div class="end">' + UI.legend() + '</div></div>' +
      '<div class="chart">' + UI.chart(series) + '</div></section>' +
      '<section class="card"><div class="card-head"><h2>مصروفات الشهر بالتصنيف</h2>' +
      '<div class="end"><a class="btn btn-ghost btn-sm" href="#/expenses">إضافة مصروف</a></div></div>' +
      UI.bars(cats, cur.expenses) + '</section>' +
      '</div>';

    html += '<div class="cols-even">' +
      '<section class="card"><div class="card-head"><h2>أحدث الفواتير</h2>' +
      '<div class="end"><a class="btn btn-ghost btn-sm" href="#/invoices">كل الفواتير</a></div></div>' +
      '<div class="rows">' + (recent.length ? recent.map(rowInvoice).join('') : UI.empty('مفيش فواتير لسه', 'ابدأ بأول فاتورة وهتلاقيها هنا.')) + '</div></section>' +
      '<section class="card"><div class="card-head"><h2>تقارير جاهزة</h2></div>' +
      '<div class="rows">' +
      '<div class="row" data-route="#/report"><div class="row-main"><div class="row-title">التقرير الشهري</div><div class="row-meta">إيرادات − مصروفات = صافي الربح</div></div><div class="row-amount">' + icon('chart') + '</div><div></div><div></div></div>' +
      '<div class="row" data-route="#/vat"><div class="row-main"><div class="row-title">ضريبة القيمة المضافة</div><div class="row-meta">الضريبة المحصلة شهريًا</div></div><div class="row-amount">' + icon('invoice') + '</div><div></div><div></div></div>' +
      '<div class="row" data-route="#/aging"><div class="row-main"><div class="row-title">أعمار الديون</div><div class="row-meta">مين عليه فلوس ومتأخر قد إيه</div></div><div class="row-amount">' + icon('users') + '</div><div></div><div></div></div>' +
      '</div></section>' +
      '</div>';

    html += dataCard();
    return { title: 'الرئيسية', sub: 'نظرة سريعة على ' + F.monthName(nowYm), html: html, nav: 'home' };
  }

  function invoices(query) {
    var q = query || {};
    var search = (q.q || '').trim();
    var filter = q.filter || 'all';
    var list = S.invoices().filter(function (inv) {
      var c = S.computeInvoice(inv);
      if (filter === 'paid' && c.status !== 'paid') return false;
      if (filter === 'open' && c.status === 'paid') return false;
      if (filter === 'overdue' && c.overdueDays <= 0) return false;
      if (search) {
        var hay = [inv.number, inv.customerName, inv.customerPhone, String(inv.notes || '')].join(' ');
        if (hay.toLowerCase().indexOf(search.toLowerCase()) === -1) return false;
      }
      return true;
    });
    var totals = list.reduce(function (acc, inv) {
      var c = S.computeInvoice(inv);
      acc.total += c.total; acc.due += Math.max(c.remaining, 0);
      return acc;
    }, { total: 0, due: 0 });

    var html = '';
    html += '<section class="card">' +
      '<div class="toolbar" style="margin-bottom:14px">' +
      '<div class="search">' + icon('search') + '<input id="invSearch" placeholder="ابحث برقم الفاتورة أو اسم العميل" value="' + esc(search) + '"></div>' +
      '<div class="chips">' +
      ['all|الكل', 'open|غير مدفوعة', 'overdue|متأخرة', 'paid|مدفوعة'].map(function (pair) {
        var k = pair.split('|')[0], label = pair.split('|')[1];
        return '<button class="chip' + (filter === k ? ' active' : '') + '" data-action="inv-filter" data-filter="' + k + '">' + label + '</button>';
      }).join('') +
      '</div>' +
      '<a class="btn btn-primary" href="#/invoices/new">' + icon('plus') + '<span class="btn-label">فاتورة جديدة</span></a>' +
      '</div>' +
      '<div class="kpis kpis-3" style="margin-bottom:16px">' +
      '<div class="kpi"><div class="kpi-label">عدد الفواتير</div><div class="kpi-value sm">' + esc(F.int(list.length)) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">إجمالي المبالغ</div><div class="kpi-value sm">' + esc(F.money(totals.total, 0)) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">المتبقي غير محصّل</div><div class="kpi-value sm">' + esc(F.money(totals.due, 0)) + '</div></div>' +
      '</div>' +
      '<div class="rows">' + (list.length ? list.map(rowInvoice).join('') : UI.empty('مفيش فواتير مطابقة', 'جرّب تغيّر البحث أو الفلتر، أو اعمل فاتورة جديدة.', '<a class="btn btn-primary btn-sm" href="#/invoices/new">فاتورة جديدة</a>')) + '</div>' +
      '</section>';
    return { title: 'الفواتير', sub: 'كل فواتيرك في مكان واحد', html: html, nav: 'invoices' };
  }

  function customerField(inv) {
    var customers = S.customers();
    var isNew = !inv || !inv.customerId || !S.customer(inv.customerId);
    var opts = '<option value="">— اختر عميل —</option>' + customers.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (inv && inv.customerId === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('') + '<option value="__new"' + (isNew ? ' selected' : '') + '>+ عميل جديد</option>';
    return '<div class="field span2"><label for="f-customer">العميل</label><div class="select-wrap"><select class="inp" id="f-customer">' + opts + '</select></div></div>' +
      '<div class="field"><label for="f-cust-phone">تليفون العميل</label><input class="inp" id="f-cust-phone" inputmode="tel" value="' + esc(inv ? inv.customerPhone : '') + '" placeholder="01xxxxxxxxx"></div>' +
      '<div class="field span2"><label for="f-cust-name">اسم العميل الجديد</label><input class="inp" id="f-cust-name" value="" placeholder="اسم الشركة أو العميل"></div>' +
      '<div class="field"><label for="f-cust-tax">الرقم الضريبي للعميل</label><input class="inp" id="f-cust-tax" value="' + esc(inv ? inv.customerTaxNumber : '') + '" placeholder="000-000-000"></div>';
  }

  function itemRowHtml(item) {
    var it = item || { desc: '', qty: 1, price: 0 };
    var total = F.parseNum(it.qty) * F.parseNum(it.price);
    return '<div class="item-row" data-item>' +
      '<input class="inp" data-f="desc" placeholder="وصف البند" value="' + esc(it.desc) + '">' +
      '<input class="inp num" data-f="qty" inputmode="decimal" value="' + esc(F.qty(it.qty || 1)) + '" aria-label="الكمية">' +
      '<input class="inp num" data-f="price" inputmode="decimal" value="' + esc(F.num(it.price || 0, 2)) + '" aria-label="السعر">' +
      '<div class="line-total" data-line-total>' + esc(F.money(total)) + '</div>' +
      '<button type="button" class="icon-btn danger" data-action="remove-item" aria-label="حذف البند">' + icon('close') + '</button>' +
      '</div>';
  }

  function totalsHtml(calc) {
    return '<div class="summary" id="totalsBox">' +
      '<div class="sum-row"><span>الإجمالي قبل الخصم</span><span class="v" data-t="subtotal">' + esc(F.money(calc.subtotal)) + '</span></div>' +
      '<div class="sum-row"><span>الخصم' + (calc.discountType === 'percent' ? ' (' + esc(F.pct(calc.discountValue)) + ')' : '') + '</span><span class="v neg" data-t="discount">− ' + esc(F.money(calc.discount)) + '</span></div>' +
      '<div class="sum-row"><span>الإجمالي قبل الضريبة</span><span class="v" data-t="taxable">' + esc(F.money(calc.taxable)) + '</span></div>' +
      '<div class="sum-row"><span>ضريبة القيمة المضافة (' + esc(F.pct(calc.taxRate)) + ')</span><span class="v" data-t="tax">' + esc(F.money(calc.tax)) + '</span></div>' +
      '<div class="sum-row total"><span>الإجمالي النهائي</span><span class="v" data-t="total">' + esc(F.money(calc.total)) + '</span></div>' +
      '<div class="sum-row"><span>المدفوع</span><span class="v" data-t="paid">' + esc(F.money(calc.paid)) + '</span></div>' +
      '<div class="sum-row due"><span>المتبقي</span><span class="v" data-t="remaining">' + esc(F.money(calc.remaining)) + '</span></div>' +
      '</div>';
  }

  function invoiceForm(id) {
    var inv = id ? S.invoice(id) : null;
    var settings = S.settings();
    var draft = inv ? S.computeInvoice(inv) : S.computeInvoice({ items: [], discountValue: 0, taxRate: settings.taxRate, payments: [] });
    var number = inv ? inv.number : S.nextInvoiceNumber();
    var date = inv ? inv.date : F.todayISO();
    var dueDate = inv ? inv.dueDate : S.addDays(date, settings.defaultTerms || 14);
    var items = inv && inv.items.length ? inv.items : [{ desc: '', qty: 1, price: 0 }];

    var html = '';
    html += '<form id="invoiceForm" data-mode="' + (inv ? 'edit' : 'new') + '" data-id="' + esc(inv ? inv.id : '') + '">';
    html += '<section class="card"><div class="card-head"><h2>بيانات الفاتورة</h2><div class="end"><span class="badge badge-soft">' + esc(number) + '</span></div></div>' +
      '<div class="form-grid">' +
      '<div class="field"><label>رقم الفاتورة (تلقائي)</label><input class="inp" value="' + esc(number) + '" readonly></div>' +
      '<div class="field"><label>تاريخ الإصدار</label>' + UI.dateField('f-date', date) + '</div>' +
      '<div class="field"><label>تاريخ الاستحقاق</label>' + UI.dateField('f-due', dueDate) + '</div>' +
      '</div></section>';

    html += '<section class="card"><div class="card-head"><h2>بيانات العميل</h2><div class="sub">اختار عميل مسجّل أو أضف عميل جديد</div></div>' +
      '<div class="form-grid">' + customerField(inv) + '</div></section>';

    html += '<section class="card"><div class="card-head"><h2>بنود الفاتورة</h2><div class="end"><span class="sub">إجمالي البند = الكمية × السعر</span></div></div>' +
      '<div class="items" id="itemsBox">' +
      '<div class="items-head"><span>الوصف</span><span>الكمية</span><span>سعر الوحدة</span><span>إجمالي البند</span><span></span></div>' +
      items.map(itemRowHtml).join('') +
      '</div>' +
      '<div class="items-foot"><button type="button" class="btn btn-soft btn-sm" data-action="add-item">' + icon('plus') + 'إضافة بند</button></div>' +
      '</section>';

    html += '<div class="cols">' +
      '<section class="card"><div class="card-head"><h2>الخصم والضريبة والدفعة</h2></div>' +
      '<div class="form-grid two">' +
      '<div class="field"><label>نوع الخصم</label><div class="seg" id="discountSeg">' +
      '<button type="button" data-dtype="amount" class="' + (draft.discountType === 'amount' ? 'active' : '') + '">مبلغ</button>' +
      '<button type="button" data-dtype="percent" class="' + (draft.discountType === 'percent' ? 'active' : '') + '">نسبة ٪</button>' +
      '</div></div>' +
      '<div class="field"><label for="f-discount">قيمة الخصم</label><input class="inp num" id="f-discount" inputmode="decimal" value="' + esc(F.num(draft.discountValue, draft.discountType === 'percent' ? 0 : 2)) + '"></div>' +
      '<div class="field"><label for="f-tax">ضريبة القيمة المضافة ٪</label><input class="inp num" id="f-tax" inputmode="decimal" value="' + esc(F.num(draft.taxRate, 0)) + '"><span class="hint">الافتراضي ' + esc(F.pct(settings.taxRate)) + '</span></div>' +
      '<div class="field"><label for="f-paid">دفعة مقدمة (اختياري)</label><input class="inp num" id="f-paid" inputmode="decimal" value="' + esc(inv ? '0' : '0') + '"></div>' +
      '<div class="field"><label for="f-method">طريقة الدفع</label><div class="select-wrap"><select class="inp" id="f-method">' + UI.options(S.PAY_METHODS, inv ? inv.paymentMethod : 'آجل') + '</select></div></div>' +
      '<div class="field"><label for="f-notes">ملاحظات</label><input class="inp" id="f-notes" value="' + esc(inv ? inv.notes : '') + '" placeholder="اختياري"></div>' +
      '</div>' +
      '<p style="font-size:12px;color:#75887F;margin-top:10px">الدفعة المقدمة تُسجّل كدفعة على الفاتورة، والمتبقي يتحسب تلقائيًا.</p>' +
      '</section>' +
      '<section class="card"><div class="card-head"><h2>ملخص الحساب</h2></div>' + totalsHtml(draft) + '</section>' +
      '</div>';

    html += '<div class="form-actions">' +
      '<button type="submit" class="btn btn-primary">' + icon('check') + (inv ? 'حفظ التعديلات' : 'حفظ الفاتورة') + '</button>' +
      '<a class="btn btn-ghost" href="' + (inv ? '#/invoices/' + esc(inv.id) : '#/invoices') + '">إلغاء</a>' +
      '</div></form>';

    return {
      title: inv ? 'تعديل فاتورة ' + inv.number : 'فاتورة جديدة',
      sub: inv ? inv.customerName : 'رقم ' + number + ' — املأ البيانات والحساب يتم لوحده',
      html: html,
      nav: 'invoices'
    };
  }

  function invoiceView(id) {
    var inv = S.invoice(id);
    if (!inv) return { title: 'الفاتورة غير موجودة', sub: '', html: UI.empty('الفاتورة مش موجودة', 'يمكن اتحذفت أو اللينك قديم.', '<a class="btn btn-primary btn-sm" href="#/invoices">رجوع للفواتير</a>'), nav: 'invoices' };
    var c = S.computeInvoice(inv);
    var st = S.settings();
    var rows = c.lines.map(function (l, i) {
      return '<tr><td>' + F.int(i + 1) + '</td><td>' + esc(l.desc) + '</td><td class="num-cell">' + esc(F.qty(l.qty)) + '</td><td class="num-cell">' + esc(F.money(l.price)) + '</td><td class="num-cell">' + esc(F.money(l.total)) + '</td></tr>';
    }).join('');

    var payments = (inv.payments || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var payRows = payments.map(function (p) {
      return '<div class="row row-static" style="grid-template-columns:1fr auto auto">' +
        '<div class="row-main"><div class="row-title">' + esc(F.money(p.amount)) + '</div>' +
        '<div class="row-meta">' + esc(F.dateShort(p.date)) + ' · ' + esc(p.method) + (p.note ? ' · ' + esc(p.note) : '') + '</div></div>' +
        '<span class="badge badge-paid">دفعة</span>' +
        '<button class="icon-btn danger no-print" data-action="delete-payment" data-id="' + esc(inv.id) + '" data-pay="' + esc(p.id) + '" title="حذف الدفعة">' + icon('trash') + '</button>' +
        '</div>';
    }).join('');

    var html = '';
    html += '<div class="form-actions no-print">' +
      '<a class="btn btn-ghost" href="#/invoices">' + icon('arrow') + 'كل الفواتير</a>' +
      '<button class="btn btn-soft" data-action="share-image" data-id="' + esc(inv.id) + '">' + icon('download') + 'تصدير صورة للمشاركة</button>' +
      '<button class="btn btn-soft" data-action="print-invoice">' + icon('print') + 'طباعة / PDF</button>' +
      '<div class="end"></div>' +
      (c.remaining > 0.009 ? '<button class="btn btn-primary" data-action="open-payment" data-id="' + esc(inv.id) + '">' + icon('plus') + 'تسجيل دفعة</button>' : '') +
      '<a class="btn btn-ghost" href="#/invoices/' + esc(inv.id) + '/edit">' + icon('edit') + 'تعديل</a>' +
      '<button class="btn btn-danger" data-action="delete-invoice" data-id="' + esc(inv.id) + '">' + icon('trash') + 'حذف</button>' +
      '</div>';

    html += '<div class="sheet" id="invoiceSheet">' +
      '<div class="sheet-head">' +
      '<div class="sheet-brand"><span class="mark">' + icon('invoice') + '</span>' +
      '<div><strong>' + esc(st.companyName) + '</strong><span>' + esc(st.ownerName || '') + (st.phone ? ' · ' + esc(st.phone) : '') + '</span>' +
      '<span>' + esc(st.address || '') + (st.taxNumber ? ' · رقم ضريبي: ' + esc(st.taxNumber) : '') + '</span></div></div>' +
      '<div class="sheet-title"><h2>فاتورة ضريبية</h2><div class="num">' + esc(inv.number) + '</div>' +
      '<div style="margin-top:8px"><span class="stamp ' + c.status + '">' + (c.status === 'paid' ? 'مدفوعة بالكامل' : (c.status === 'partial' ? 'مدفوعة جزئيًا' : (c.overdueDays > 0 ? 'متأخرة' : 'غير مدفوعة'))) + '</span></div></div>' +
      '</div>' +

      '<div class="sheet-meta">' +
      '<div class="meta-box"><span class="k">تاريخ الإصدار</span><span class="v">' + esc(F.dateShort(inv.date)) + '</span></div>' +
      '<div class="meta-box"><span class="k">تاريخ الاستحقاق</span><span class="v">' + esc(F.dateShort(inv.dueDate)) + '</span></div>' +
      '<div class="meta-box"><span class="k">طريقة الدفع</span><span class="v">' + esc(inv.paymentMethod) + '</span></div>' +
      '<div class="meta-box"><span class="k">المتبقي</span><span class="v" style="color:' + (c.remaining > 0.009 ? '#B42318' : '#067647') + '">' + esc(F.money(c.remaining)) + '</span></div>' +
      '</div>' +

      '<div class="meta-box" style="background:#F7FBF9"><span class="k">فاتورة إلى</span>' +
      '<span class="v" style="font-size:15px">' + esc(inv.customerName) + '</span>' +
      '<span style="font-size:12.5px;color:#75887F">' + (inv.customerPhone ? 'تليفون: ' + esc(inv.customerPhone) : '') + (inv.customerTaxNumber ? ' · رقم ضريبي: ' + esc(inv.customerTaxNumber) : '') + '</span></div>' +

      '<table><thead><tr><th style="width:38px">#</th><th>الوصف</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead><tbody>' + rows + '</tbody></table>' +

      '<div class="sheet-foot">' +
      '<div><div class="notes-box"><span class="k">ملاحظات</span>' + esc(inv.notes || 'لا ملاحظات') + '</div>' +
      '<div style="margin-top:10px;font-size:11.5px;color:#8B9C95">فاتورة صادرة من تطبيق حساباتي — بيانات محفوظة على جهاز المُصدر.</div></div>' +
      '<div class="summary">' +
      '<div class="sum-row"><span>الإجمالي قبل الخصم</span><span class="v">' + esc(F.money(c.subtotal)) + '</span></div>' +
      (c.discount > 0 ? '<div class="sum-row"><span>الخصم' + (c.discountType === 'percent' ? ' (' + F.pct(c.discountValue) + ')' : '') + '</span><span class="v neg">− ' + esc(F.money(c.discount)) + '</span></div>' : '') +
      '<div class="sum-row"><span>الإجمالي قبل الضريبة</span><span class="v">' + esc(F.money(c.taxable)) + '</span></div>' +
      '<div class="sum-row"><span>ض.ق.م (' + esc(F.pct(c.taxRate)) + ')</span><span class="v">' + esc(F.money(c.tax)) + '</span></div>' +
      '<div class="sum-row total"><span>الإجمالي</span><span class="v">' + esc(F.money(c.total)) + '</span></div>' +
      '<div class="sum-row"><span>المدفوع</span><span class="v">' + esc(F.money(c.paid)) + '</span></div>' +
      '<div class="sum-row due"><span>المتبقي</span><span class="v">' + esc(F.money(c.remaining)) + '</span></div>' +
      '</div>' +
      '</div>' +
      '</div>';

    html += '<section class="card"><div class="card-head"><h2>الدفعات المسجلة</h2>' +
      '<div class="end"><span class="sub">' + esc(F.count(payments.length, 'payment')) + ' · المدفوع ' + esc(F.money(c.paid)) + '</span></div></div>' +
      '<div class="rows">' + (payRows || UI.empty('مفيش دفعات', 'الفاتورة لسه ما استلمتش أي مبلغ. سجّل دفعة لما العميل يدفع.', '<button class="btn btn-primary btn-sm" data-action="open-payment" data-id="' + esc(inv.id) + '">تسجيل دفعة</button>')) + '</div>' +
      '</section>';

    return { title: 'فاتورة ' + inv.number, sub: inv.customerName + ' · ' + F.dateLong(inv.date), html: html, nav: 'invoices' };
  }

  global.Views = {
    home: home,
    invoices: invoices,
    invoiceForm: invoiceForm,
    invoiceView: invoiceView,
    itemRowHtml: itemRowHtml,
    totalsHtml: totalsHtml,
    rowInvoice: rowInvoice
  };
})(window);
