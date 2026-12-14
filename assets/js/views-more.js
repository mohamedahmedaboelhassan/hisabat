/* حساباتي — شاشات: المصروفات، العملاء، التقارير، الإعدادات */
(function (global) {
  'use strict';
  var F = global.Fmt, UI = global.UI, S = global.Store;
  var esc = UI.esc, icon = UI.icon;

  /* ---------------- المصروفات ---------------- */

  function expenses() {
    var list = S.expenses();
    var nowYm = F.ym(F.todayISO());
    var monthTotal = 0;
    list.forEach(function (e) { if (F.ym(e.date) === nowYm) monthTotal += F.parseNum(e.amount); });
    var cats = S.EXPENSE_CATEGORIES;
    var customers = S.customers();

    var html = '';
    html += '<div class="cols">' +
      '<section class="card"><div class="card-head"><h2>تسجيل مصروف</h2><div class="sub">كل مصروف بتاريخه وتصنيفه</div></div>' +
      '<form id="expenseForm">' +
      '<div class="form-grid two">' +
      '<div class="field"><label>التاريخ</label>' + UI.dateField('e-date', F.todayISO()) + '</div>' +
      '<div class="field"><label for="e-title">البند</label><input class="inp" id="e-title" placeholder="مثال: إيجار المكتب" required></div>' +
      '<div class="field"><label for="e-amount">المبلغ (ج.م)</label><input class="inp num" id="e-amount" inputmode="decimal" placeholder="٠٫٠٠" required></div>' +
      '<div class="field"><label for="e-category">التصنيف</label><div class="select-wrap"><select class="inp" id="e-category">' + UI.options(cats, 'إيجار') + '</select></div></div>' +
      '<div class="field"><label for="e-method">طريقة الدفع</label><div class="select-wrap"><select class="inp" id="e-method">' + UI.options(S.PAY_METHODS, 'نقدي') + '</select></div></div>' +
      '<div class="field"><label for="e-customer">مرتبط بعميل / مشروع (اختياري)</label><div class="select-wrap"><select class="inp" id="e-customer"><option value="">بدون ربط</option>' +
      customers.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="field span2"><label for="e-notes">ملاحظات</label><input class="inp" id="e-notes" placeholder="اختياري"></div>' +
      '</div>' +
      '<div class="form-actions" style="margin-top:14px"><button type="submit" class="btn btn-primary">' + icon('plus') + 'حفظ المصروف</button></div>' +
      '</form></section>' +

      '<section class="card"><div class="card-head"><h2>مصروفات ' + esc(F.monthName(nowYm)) + '</h2>' +
      '<div class="end"><span class="badge badge-soft">' + esc(F.money(monthTotal)) + '</span></div></div>' +
      '<div class="rows">' + (list.length ? list.map(function (e) {
        var cust = e.customerId ? S.customer(e.customerId) : null;
        return '<div class="row row-static">' +
          '<div class="row-main"><div class="row-title">' + esc(e.title) + '</div>' +
          '<div class="row-meta">' + esc(F.dateShort(e.date)) + ' · ' + esc(e.category) + (cust ? ' · ' + esc(cust.name) : '') + (e.notes ? ' · ' + esc(e.notes) : '') + '</div></div>' +
          '<div class="row-amount">' + esc(F.money(e.amount)) + '</div>' +
          '<span class="badge badge-soft">' + esc(e.method) + '</span>' +
          '<div class="row-actions"><button class="icon-btn danger" data-action="delete-expense" data-id="' + esc(e.id) + '" title="حذف">' + icon('trash') + '</button></div>' +
          '</div>';
      }).join('') : UI.empty('مفيش مصروفات مسجلة', 'سجّل أول مصروف من الفورم وهيتحسب في تقرير الشهر.')) + '</div>' +
      '</section></div>';
    return { title: 'المصروفات', sub: 'سجّل مصاريفك واعرف فلوسك رايحة فين', html: html, nav: 'expenses' };
  }

  /* ---------------- العملاء ---------------- */

  function customers() {
    var list = S.customers();
    var rows = list.map(function (c) {
      var st = S.customerStats(c.id);
      return '<div class="row" data-route="#/invoices?q=' + encodeURIComponent(c.name) + '">' +
        '<div class="row-main"><div class="row-title">' + esc(c.name) + '</div>' +
        '<div class="row-meta">' + (c.phone ? esc(c.phone) : 'بدون تليفون') + (c.taxNumber ? ' · ضريبي ' + esc(c.taxNumber) : '') + ' · ' + esc(F.count(st.count, 'invoice')) + '</div></div>' +
        '<div class="row-amount">' + esc(F.money(st.due)) + '<small>مستحق من ' + esc(F.money(st.total, 0)) + '</small></div>' +
        (st.due > 0.009 ? '<span class="badge badge-partial">عليه مبلغ</span>' : '<span class="badge badge-paid">مسدد</span>') +
        '<div class="row-actions"><button class="icon-btn danger" data-action="delete-customer" data-id="' + esc(c.id) + '" title="حذف العميل">' + icon('trash') + '</button></div>' +
        '</div>';
    }).join('');

    var html = '';
    html += '<div class="cols">' +
      '<section class="card"><div class="card-head"><h2>إضافة عميل</h2></div>' +
      '<form id="customerForm"><div class="form-grid two">' +
      '<div class="field"><label for="c-name">الاسم</label><input class="inp" id="c-name" placeholder="اسم الشركة أو العميل" required></div>' +
      '<div class="field"><label for="c-phone">التليفون</label><input class="inp" id="c-phone" inputmode="tel" placeholder="01xxxxxxxxx"></div>' +
      '<div class="field"><label for="c-tax">الرقم الضريبي</label><input class="inp" id="c-tax" placeholder="000-000-000"></div>' +
      '<div class="field"><label for="c-note">ملاحظة</label><input class="inp" id="c-note" placeholder="اختياري"></div>' +
      '</div><div class="form-actions" style="margin-top:14px"><button class="submit btn btn-primary">' + icon('plus') + 'حفظ العميل</button></div></form>' +
      '<p style="font-size:12px;color:#75887F;margin-top:10px">كل عميل بيظهر له إجمالي المستحق من الفواتير غير المدفوعة.</p></section>' +
      '<section class="card"><div class="card-head"><h2>عملاء عندهم مستحقات</h2>' +
      '<div class="end"><a class="btn btn-ghost btn-sm" href="#/aging">أعمار الديون</a></div></div>' +
      '<div class="rows">' + (rows || UI.empty('مفيش عملاء لسه', 'ضيف عميلك الأول وابدأ تعمل فواتير.')) + '</div></section>' +
      '</div>';
    return { title: 'العملاء', sub: 'كل عميل وإجمالي اللي عليه', html: html, nav: 'customers' };
  }

  /* ---------------- التقرير الشهري ---------------- */

  function report(ym) {
    var month = ym || F.ym(F.todayISO());
    var cur = S.monthSummary(month);
    var prev = S.monthSummary(F.shiftMonth(month, -1));
    var series = [];
    for (var i = 5; i >= 0; i--) series.push(S.monthSummary(F.shiftMonth(month, -i)));
    var cats = S.expensesByCategory(month);
    var margin = cur.revenue > 0 ? (cur.net / cur.revenue * 100) : 0;
    var invRows = S.invoices().filter(function (inv) { return F.ym(inv.date) === month; });

    var html = '';
    html += '<section class="card"><div class="card-head"><h2>التقرير الشهري</h2>' +
      '<div class="end"><div class="select-wrap" style="min-width:190px"><select class="inp" id="reportMonth" data-action="change-month">' + UI.monthOptions(month) + '</select></div></div></div>' +
      '<div class="kpis">' +
      '<div class="kpi kpi-hero"><div class="kpi-label">الإيرادات</div><div class="kpi-value">' + esc(F.money(cur.revenue, 0)) + '</div>' +
      '<div class="kpi-foot">' + esc(F.count(cur.invoiceCount, 'invoice')) + ' · محصّل ' + esc(F.int(cur.collected)) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">المصروفات</div><div class="kpi-value">' + esc(F.money(cur.expenses, 0)) + '</div>' +
      '<div class="kpi-foot">' + esc(F.count(cur.expenseCount, 'expense')) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">صافي الربح</div><div class="kpi-value">' + esc(F.money(cur.net, 0)) + '</div>' +
      '<div class="kpi-foot">' + (cur.net >= prev.net ? '<span class="up">أعلى من الشهر الماضي</span>' : '<span class="down">أقل من الشهر الماضي</span>') + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">هامش الربح</div><div class="kpi-value sm">' + esc(F.pct(Math.round(margin))) + '</div>' +
      '<div class="kpi-foot">من إجمالي الإيرادات</div></div>' +
      '</div>' +
      '<div class="summary" style="margin-top:16px;max-width:520px">' +
      '<div class="sum-row"><span>إجمالي الإيرادات (بالضريبة)</span><span class="v">' + esc(F.money(cur.revenue)) + '</span></div>' +
      '<div class="sum-row"><span>− إجمالي المصروفات</span><span class="v neg">' + esc(F.money(cur.expenses)) + '</span></div>' +
      '<div class="sum-row total"><span>= صافي الربح</span><span class="v">' + esc(F.money(cur.net)) + '</span></div>' +
      '</div>' +
      '</section>';

    html += '<div class="cols">' +
      '<section class="card"><div class="card-head"><div><h2>حركة ٦ شهور</h2><div class="sub">حتى ' + esc(F.monthName(month)) + '</div></div><div class="end">' + UI.legend() + '</div></div>' +
      '<div class="chart">' + UI.chart(series) + '</div></section>' +
      '<section class="card"><div class="card-head"><h2>المصروفات بالتصنيف</h2><div class="end"><span class="sub">' + esc(F.money(cur.expenses, 0)) + '</span></div></div>' +
      UI.bars(cats, cur.expenses) + '</section>' +
      '</div>';

    html += '<div class="cols-even">' +
      '<section class="card"><div class="card-head"><h2>فواتير الشهر</h2><div class="end"><span class="sub">' + esc(F.int(invRows.length)) + ' فاتورة</span></div></div>' +
      '<div class="rows">' + (invRows.length ? invRows.map(global.Views.rowInvoice).join('') : UI.empty('مفيش فواتير في الشهر ده', 'اختار شهر تاني من القائمة فوق.')) + '</div></section>' +
      '<section class="card"><div class="card-head"><h2>تقارير مالية</h2></div>' +
      '<div class="rows">' +
      '<div class="row" data-route="#/vat?m=' + month + '"><div class="row-main"><div class="row-title">تقرير ضريبة القيمة المضافة</div><div class="row-meta">الضريبة المحصلة والمصروفات والصافي</div></div><div class="row-amount">' + icon('invoice') + '</div><div></div><div></div></div>' +
      '<div class="row" data-route="#/aging"><div class="row-main"><div class="row-title">أعمار الديون</div><div class="row-meta">مستحق الآن · متأخر ٣٠ · ٦٠+ يوم</div></div><div class="row-amount">' + icon('users') + '</div><div></div><div></div></div>' +
      '<div class="row" data-route="#/invoices"><div class="row-main"><div class="row-title">كل الفواتير</div><div class="row-meta">عرض وفلترة وتحصيل</div></div><div class="row-amount">' + icon('arrow') + '</div><div></div><div></div></div>' +
      '</div></section>' +
      '</div>';

    return { title: 'التقرير الشهري', sub: F.monthName(month), html: html, nav: 'report' };
  }

  /* ---------------- ضريبة القيمة المضافة ---------------- */

  function vat(ym) {
    var month = ym || F.ym(F.todayISO());
    var r = S.vatReport(month);
    var rows = r.invoices.map(function (v) {
      return '<div class="row" data-route="#/invoices/' + esc(v.id) + '">' +
        '<div class="row-main"><div class="row-title">' + esc(v.customerName) + '</div>' +
        '<div class="row-meta">' + esc(v.number) + ' · ' + esc(F.dateShort(v.date)) + '</div></div>' +
        '<div class="row-amount">' + esc(F.money(v.tax)) + '<small>ضريبة على ' + esc(F.money(v.taxable, 0)) + '</small></div>' +
        '<span class="badge badge-soft">' + esc(F.money(v.total, 0)) + '</span><div></div>' +
        '</div>';
    }).join('');

    var html = '';
    html += '<section class="card"><div class="card-head"><div><h2>تقرير ضريبة القيمة المضافة</h2><div class="sub">الشهر: ' + esc(F.monthName(month)) + '</div></div>' +
      '<div class="end"><div class="select-wrap" style="min-width:190px"><select class="inp" id="vatMonth" data-action="change-month">' + UI.monthOptions(month) + '</select></div></div></div>' +
      '<div class="kpis">' +
      '<div class="kpi kpi-hero"><div class="kpi-label">الضريبة المحصلة من الفواتير</div><div class="kpi-value">' + esc(F.money(r.taxCollected, 0)) + '</div>' +
      '<div class="kpi-foot">على مبيعات ' + esc(F.money(r.sales, 0)) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">إجمالي المصروفات</div><div class="kpi-value">' + esc(F.money(r.expenses, 0)) + '</div><div class="kpi-foot">مصروفات الشهر المسجلة</div></div>' +
      '<div class="kpi"><div class="kpi-label">الصافي (الضريبة − المصروفات)</div><div class="kpi-value">' + esc(F.money(r.net, 0)) + '</div><div class="kpi-foot">' + (r.net < 0 ? 'المصروفات أعلى من الضريبة المحصلة' : 'للمراجعة قبل التوريد') + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">إجمالي الفواتير بالضريبة</div><div class="kpi-value sm">' + esc(F.money(r.gross, 0)) + '</div><div class="kpi-foot">' + esc(F.int(r.invoices.length)) + ' فاتورة</div></div>' +
      '</div>' +
      '<p style="font-size:12.5px;color:#75887F;margin-top:14px">الضريبة المحصلة = مجموع ض.ق.م في فواتير الشهر. الصافي هنا = الضريبة المحصلة − مصروفات الشهر، وده ملخص تشغيلي بسيط للاسترشاد؛ التوريد الفعلي للضريبة بيتحسب في الإقرار الرسمي بعد خصم ضريبة المدخلات.</p>' +
      '</section>';

    html += '<section class="card"><div class="card-head"><h2>تفصيل الفواتير</h2></div>' +
      '<div class="rows">' + (rows || UI.empty('مفيش فواتير في الشهر ده', 'اختار شهر تاني أو اعمل فاتورة جديدة.')) + '</div></section>';
    return { title: 'ضريبة القيمة المضافة', sub: F.monthName(month), html: html, nav: 'report' };
  }

  /* ---------------- أعمار الديون ---------------- */

  function aging() {
    var a = S.agingReport();
    var rows = a.rows.map(function (r) {
      return '<div class="row" data-route="#/invoices?q=' + encodeURIComponent(r.customerName) + '">' +
        '<div class="row-main"><div class="row-title">' + esc(r.customerName) + '</div>' +
        '<div class="row-meta">' + esc(F.count(r.invoices, 'invoice')) + (r.oldestDays > 0 ? ' · أقدم تأخير ' + esc(F.count(r.oldestDays, 'day')) : ' · لسه في الميعاد') + '</div></div>' +
        '<div class="row-amount">' + esc(F.money(r.total, 0)) + '<small>' + (r.d90 > 0 ? 'متأخر +٦٠ يوم' : (r.d60 > 0 ? 'متأخر ٣١–٦٠ يوم' : (r.d30 > 0 ? 'متأخر حتى ٣٠ يوم' : 'مستحق الآن'))) + '</small></div>' +
        (r.d90 > 0 || r.d60 > 0 ? '<span class="badge badge-overdue">متأخر</span>' : '<span class="badge badge-partial">مستحق</span>') +
        '</div>';
    }).join('');

    var html = '';
    html += '<section class="card"><div class="card-head"><div><h2>أعمار الديون</h2><div class="sub">مين عليه فلوس ومتأخر قد إيه — بتاريخ ' + esc(F.dateLong(F.todayISO())) + '</div></div>' +
      '<div class="end"><button class="btn btn-ghost btn-sm" data-action="print-invoice">' + icon('print') + 'طباعة</button></div></div>' +
      '<div class="kpis">' +
      '<div class="kpi kpi-hero"><div class="kpi-label">إجمالي المستحق</div><div class="kpi-value">' + esc(F.money(a.total, 0)) + '</div><div class="kpi-foot">' + esc(F.int(a.rows.length)) + ' عميل</div></div>' +
      '<div class="kpi"><div class="kpi-label">مستحق الآن (لسه في الميعاد)</div><div class="kpi-value sm">' + esc(F.money(a.buckets.current, 0)) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">متأخر حتى ٣٠ يوم</div><div class="kpi-value sm">' + esc(F.money(a.buckets.d30, 0)) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">متأخر أكثر من ٣٠ يوم</div><div class="kpi-value sm">' + esc(F.money(a.buckets.d60 + a.buckets.d90, 0)) + '</div><div class="kpi-foot"><span class="down">' + esc(F.pct(a.total ? Math.round((a.buckets.d60 + a.buckets.d90) / a.total * 100) : 0)) + '</span> من المستحق</div></div>' +
      '</div>' +
      '<div class="sheet-meta" style="margin-top:14px">' +
      '<div class="meta-box"><span class="k">متأخر ٣١–٦٠ يوم</span><span class="v">' + esc(F.money(a.buckets.d60, 0)) + '</span></div>' +
      '<div class="meta-box"><span class="k">متأخر أكثر من ٦٠ يوم</span><span class="v" style="color:#B42318">' + esc(F.money(a.buckets.d90, 0)) + '</span></div>' +
      '<div class="meta-box"><span class="k">نسبة المتأخر</span><span class="v">' + esc(F.pct(a.total ? Math.round((a.buckets.d30 + a.buckets.d60 + a.buckets.d90) / a.total * 100) : 0)) + '</span></div>' +
      '<div class="meta-box"><span class="k">عدد العملاء المتأخرين</span><span class="v">' + esc(F.int(a.rows.filter(function (r) { return r.d30 + r.d60 + r.d90 > 0; }).length)) + '</span></div>' +
      '</div>' +
      '</section>';

    html += '<section class="card"><div class="card-head"><h2>تفصيل العملاء</h2></div>' +
      '<div class="rows">' + (rows || UI.empty('مفيش مستحقات', 'كل الفواتير مدفوعة، مفيش ديون على حد.')) + '</div></section>';

    if (a.rows.length) {
      html += '<section class="card"><div class="card-head"><h2>جدول الأعمار</h2></div>' +
        '<div style="overflow-x:auto"><table class="aging-table" style="width:100%;border-collapse:collapse;min-width:560px">' +
        '<thead><tr style="font-size:12px;color:#75887F;text-align:right"><th style="padding:8px">العميل</th><th style="padding:8px">مستحق الآن</th><th style="padding:8px">حتى ٣٠ يوم</th><th style="padding:8px">٣١–٦٠</th><th style="padding:8px">+٦٠</th><th style="padding:8px">الإجمالي</th></tr></thead><tbody>' +
        a.rows.map(function (r) {
          return '<tr style="font-size:13.5px;border-top:1px solid #EEF3F1"><td style="padding:10px 8px;font-weight:600">' + esc(r.customerName) + '</td>' +
            '<td style="padding:10px 8px">' + esc(F.money(r.current, 0)) + '</td>' +
            '<td style="padding:10px 8px;color:' + (r.d30 ? '#9A5B06' : 'inherit') + '">' + esc(F.money(r.d30, 0)) + '</td>' +
            '<td style="padding:10px 8px;color:' + (r.d60 ? '#B42318' : 'inherit') + '">' + esc(F.money(r.d60, 0)) + '</td>' +
            '<td style="padding:10px 8px;color:' + (r.d90 ? '#B42318' : 'inherit') + '">' + esc(F.money(r.d90, 0)) + '</td>' +
            '<td style="padding:10px 8px;font-weight:700">' + esc(F.money(r.total, 0)) + '</td></tr>';
        }).join('') +
        '<tr style="font-size:13.5px;border-top:2px solid #E3EBE7;font-weight:700;background:#FAFCFB"><td style="padding:10px 8px">الإجمالي</td>' +
        '<td style="padding:10px 8px">' + esc(F.money(a.buckets.current, 0)) + '</td>' +
        '<td style="padding:10px 8px">' + esc(F.money(a.buckets.d30, 0)) + '</td>' +
        '<td style="padding:10px 8px">' + esc(F.money(a.buckets.d60, 0)) + '</td>' +
        '<td style="padding:10px 8px">' + esc(F.money(a.buckets.d90, 0)) + '</td>' +
        '<td style="padding:10px 8px">' + esc(F.money(a.total, 0)) + '</td></tr>' +
        '</tbody></table></div></section>';
    }
    return { title: 'أعمار الديون', sub: 'مستحق الآن · متأخر ٣٠ · ٦٠+ يوم', html: html, nav: 'report' };
  }

  /* ---------------- الإعدادات ---------------- */

  function settings() {
    var st = S.settings();
    var info = S.storageInfo();
    var counts = {
      invoices: S.state.invoices.length,
      customers: S.state.customers.length,
      expenses: S.state.expenses.length
    };
    var html = '';
    html += '<div class="cols">' +
      '<section class="card"><div class="card-head"><h2>بيانات النشاط</h2><div class="sub">تظهر في رأس كل فاتورة</div></div>' +
      '<form id="settingsForm"><div class="form-grid two">' +
      '<div class="field"><label for="s-company">اسم النشاط</label><input class="inp" id="s-company" value="' + esc(st.companyName) + '"></div>' +
      '<div class="field"><label for="s-owner">اسم صاحب النشاط</label><input class="inp" id="s-owner" value="' + esc(st.ownerName) + '"></div>' +
      '<div class="field"><label for="s-phone">التليفون</label><input class="inp" id="s-phone" value="' + esc(st.phone) + '"></div>' +
      '<div class="field"><label for="s-tax">الرقم الضريبي</label><input class="inp" id="s-tax" value="' + esc(st.taxNumber) + '"></div>' +
      '<div class="field span2"><label for="s-address">العنوان</label><input class="inp" id="s-address" value="' + esc(st.address) + '"></div>' +
      '<div class="field"><label for="s-rate">نسبة ض.ق.م الافتراضية ٪</label><input class="inp num" id="s-rate" inputmode="decimal" value="' + esc(F.num(st.taxRate, 0)) + '"></div>' +
      '<div class="field"><label for="s-terms">مدة الاستحقاق (أيام)</label><input class="inp num" id="s-terms" inputmode="decimal" value="' + esc(F.num(st.defaultTerms, 0)) + '"></div>' +
      '</div><div class="form-actions" style="margin-top:14px"><button type="submit" class="btn btn-primary">' + icon('check') + 'حفظ الإعدادات</button></div></form></section>' +

      '<section class="card"><div class="card-head"><h2>النسخ الاحتياطي</h2></div>' +
      '<p style="font-size:13px;color:#3B4F49">بياناتك على الجهاز ده بس (' + esc(F.int(info.kb)) + ' كيلوبايت · ' + esc(F.count(counts.invoices, 'invoice')) + ' · ' + esc(F.count(counts.customers, 'customer')) + ' · ' + esc(F.count(counts.expenses, 'expense')) + '). نزّل ملف JSON واحتفظ بيه، وتقدر ترجّعه في أي وقت أو تنقله لجهاز تاني.</p>' +
      '<div class="form-actions" style="margin-top:12px">' +
      '<button class="btn btn-primary" data-action="export-json">' + icon('download') + 'تصدير نسخة JSON</button>' +
      '<label class="btn btn-ghost" style="cursor:pointer">' + icon('download') + 'استيراد نسخة<input type="file" id="importFile" accept="application/json,.json" hidden></label>' +
      '</div>' +
      '<div class="form-actions" style="margin-top:18px">' +
      '<button class="btn btn-ghost" data-action="install-app">' + icon('device') + 'تثبيت التطبيق على الشاشة</button>' +
      '<button class="btn btn-ghost" data-action="reset-demo">استعادة البيانات التجريبية</button>' +
      '<button class="btn btn-danger" data-action="clear-data">مسح كل البيانات</button>' +
      '</div></section>' +
      '</div>';

    html += (global.Lock ? global.Lock.settingsCard() : '');

    html += '<section class="card"><div class="card-head"><h2>عن التطبيق</h2></div>' +
      '<div class="rows">' +
      '<div class="row row-static"><div class="row-main"><div class="row-title">يعمل بدون إنترنت</div><div class="row-meta">التطبيق متخزن على جهازك ويفتح أوفلاين بعد أول زيارة</div></div><span class="badge badge-paid">' + icon('check') + 'مفعّل</span><div></div><div></div></div>' +
      '<div class="row row-static"><div class="row-main"><div class="row-title">البيانات محفوظة على الجهاز</div><div class="row-meta">localStorage — مفيش سيرفر ولا حساب على الإنترنت</div></div><span class="badge badge-soft">محلي</span><div></div><div></div></div>' +
      '<div class="row row-static"><div class="row-main"><div class="row-title">الإصدار</div><div class="row-meta">حساباتي ١٫٠ — PWA عربي بالكامل</div></div><span class="badge badge-unpaid">' + esc(F.int(1)) + '.٠</span><div></div><div></div></div>' +
      '</div></section>';

    return { title: 'الإعدادات', sub: 'بيانات النشاط والنسخ الاحتياطي', html: html, nav: 'settings' };
  }

  global.Views = Object.assign(global.Views || {}, {
    expenses: expenses,
    customers: customers,
    report: report,
    vat: vat,
    aging: aging,
    settings: settings
  });
})(window);
