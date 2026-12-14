/* حساباتي — التوجيه والأحداث */
(function (global) {
  'use strict';
  var F = global.Fmt, UI = global.UI, S = global.Store, V = global.Views;
  var esc = UI.esc;

  var ui = { q: '', filter: 'all' };
  var discountType = 'amount';
  var deferredPrompt = null;
  var lastFocus = null;

  /* ---------- أدوات ---------- */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, '');
    var qi = raw.indexOf('?');
    var path = qi === -1 ? raw : raw.slice(0, qi);
    var params = {};
    if (qi !== -1) {
      raw.slice(qi + 1).split('&').forEach(function (pair) {
        if (!pair) return;
        var kv = pair.split('=');
        params[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' '));
      });
    }
    var parts = path.split('/').filter(Boolean);
    return { parts: parts, params: params, name: parts[0] || 'home' };
  }

  function go(route) {
    if (location.hash === route) render();
    else location.hash = route;
  }

  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 800);
  }

  function exportJSON() {
    var stamp = F.todayISO();
    downloadBlob(new Blob([S.exportJSON()], { type: 'application/json;charset=utf-8' }), 'hisabat-backup-' + stamp + '.json');
    UI.toast('تم تنزيل نسخة احتياطية JSON');
  }

  /* ---------- العرض ---------- */

  function currentView() {
    var r = parseHash();
    var p = r.parts, q = r.params;
    var month = q.m || F.ym(F.todayISO());

    if (r.name === 'home') return V.home();
    if (r.name === 'invoices') {
      if (p[1] === 'new') return V.invoiceForm();
      if (p[1] && p[2] === 'edit') return V.invoiceForm(p[1]);
      if (p[1]) return V.invoiceView(p[1]);
      if (typeof q.q === 'string' && q.q) ui.q = q.q;
      return V.invoices(ui);
    }
    if (r.name === 'expenses') return V.expenses();
    if (r.name === 'customers') return V.customers();
    if (r.name === 'report') return V.report(month);
    if (r.name === 'vat') return V.vat(month);
    if (r.name === 'aging') return V.aging();
    if (r.name === 'settings') return V.settings();
    return V.home();
  }

  function render() {
    var view = currentView();
    $('#pageTitle').textContent = view.title;
    $('#pageSub').textContent = view.sub || '';
    $('#view').innerHTML = view.html;
    $$('[data-nav]').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === view.nav);
    });
    if (!lastFocus) window.scrollTo(0, 0);
    if (lastFocus) {
      var el = document.getElementById(lastFocus.id);
      if (el) {
        el.focus();
        try { el.setSelectionRange(lastFocus.start, lastFocus.end); } catch (e) { }
      }
      lastFocus = null;
    }
  }

  /* ---------- الفاتورة: حساب لحظي ---------- */

  function formItems() {
    return $$('#itemsBox .item-row').map(function (row) {
      return {
        desc: $('[data-f="desc"]', row).value,
        qty: $('[data-f="qty"]', row).value,
        price: $('[data-f="price"]', row).value
      };
    });
  }

  function draftFromForm() {
    var paidEl = $('#f-paid');
    var paid = paidEl ? F.parseNum(paidEl.value) : 0;
    return {
      items: formItems(),
      discountType: discountType,
      discountValue: $('#f-discount') ? F.parseNum($('#f-discount').value) : 0,
      taxRate: $('#f-tax') ? F.parseNum($('#f-tax').value) : S.settings().taxRate,
      payments: paid > 0 ? [{ amount: paid }] : []
    };
  }

  function refreshTotals() {
    var calc = S.computeInvoice(draftFromForm());
    $$('#itemsBox .item-row').forEach(function (row, i) {
      var cell = $('[data-line-total]', row);
      if (cell && calc.lines[i]) cell.textContent = F.money(calc.lines[i].total);
    });
    var box = $('#totalsBox');
    if (box) box.outerHTML = V.totalsHtml(calc);
  }

  function collectInvoiceForm() {
    var mode = $('#invoiceForm').dataset.mode;
    var id = $('#invoiceForm').dataset.id;
    var custSel = $('#f-customer').value;
    var customer = null;
    if (custSel && custSel !== '__new') customer = S.customer(custSel);
    var newName = ($('#f-cust-name') ? $('#f-cust-name').value : '').trim();
    var phone = ($('#f-cust-phone') ? $('#f-cust-phone').value : '').trim();
    var taxNo = ($('#f-cust-tax') ? $('#f-cust-tax').value : '').trim();

    if (!customer) {
      if (!newName) { UI.toast('اكتب اسم العميل الأول'); return null; }
      customer = S.addCustomer({ name: newName, phone: phone, taxNumber: taxNo });
    } else if (phone || taxNo) {
      S.updateCustomer(customer.id, { phone: phone || customer.phone, taxNumber: taxNo || customer.taxNumber });
    }

    var items = formItems().filter(function (it) { return String(it.desc).trim() || F.parseNum(it.price) > 0; });
    if (!items.length) { UI.toast('ضيف بند واحد على الأقل بالوصف والسعر'); return null; }
    var bad = items.filter(function (it) { return F.parseNum(it.qty) <= 0 || F.parseNum(it.price) <= 0; });
    if (bad.length) { UI.toast('كل بند لازم كمية وسعر أكبر من صفر'); return null; }

    var paid = F.parseNum($('#f-paid') ? $('#f-paid').value : 0);
    var data = {
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: phone || customer.phone || '',
      customerTaxNumber: taxNo || customer.taxNumber || '',
      date: $('#f-date').value || F.todayISO(),
      dueDate: $('#f-due').value || S.addDays($('#f-date').value || F.todayISO(), S.settings().defaultTerms || 14),
      items: items,
      discountType: discountType,
      discountValue: F.parseNum($('#f-discount').value),
      taxRate: F.parseNum($('#f-tax').value),
      paymentMethod: $('#f-method').value,
      notes: $('#f-notes').value
    };
    if (mode === 'new') {
      if (paid > 0) data.payments = [{ id: 'p-' + Date.now(), date: data.date, amount: paid, method: $('#f-method').value === 'آجل' ? 'نقدي' : $('#f-method').value, note: 'دفعة مقدمة' }];
      return { mode: 'new', data: data };
    }
    return { mode: 'edit', id: id, data: data };
  }

  /* ---------- نوافذ ---------- */

  function paymentModal(inv) {
    var c = S.computeInvoice(inv);
    UI.openModal(
      '<h3>تسجيل دفعة</h3>' +
      '<p>فاتورة ' + esc(inv.number) + ' — المتبقي ' + esc(F.money(c.remaining)) + '</p>' +
      '<div class="field"><label for="payAmount">المبلغ</label><input class="inp num" id="payAmount" inputmode="decimal" value="' + esc(F.num(c.remaining, 2)) + '"></div>' +
      '<div class="field"><label>تاريخ الدفعة</label>' + UI.dateField('payDate', F.todayISO()) + '</div>' +
      '<div class="field"><label for="payMethod">طريقة الدفع</label><div class="select-wrap"><select class="inp" id="payMethod">' + UI.options(S.PAY_METHODS.filter(function (m) { return m !== 'آجل'; }), 'نقدي') + '</select></div></div>' +
      '<div class="field"><label for="payNote">ملاحظة</label><input class="inp" id="payNote" placeholder="اختياري"></div>' +
      '<div class="modal-actions"><button class="btn btn-primary" data-action="save-payment" data-id="' + esc(inv.id) + '">' + UI.icon('check') + 'حفظ الدفعة</button>' +
      '<button class="btn btn-ghost" data-action="modal-cancel">إلغاء</button></div>'
    );
  }

  function menuModal() {
    UI.openModal(
      '<h3>الأقسام</h3>' +
      '<div class="rows">' +
      [['#/home', 'الرئيسية', 'home'], ['#/invoices', 'الفواتير', 'invoice'], ['#/expenses', 'المصروفات', 'wallet'], ['#/customers', 'العملاء', 'users'], ['#/report', 'التقرير الشهري', 'chart'], ['#/vat', 'ضريبة القيمة المضافة', 'invoice'], ['#/aging', 'أعمار الديون', 'users'], ['#/settings', 'الإعدادات', 'settings']]
        .map(function (n) {
          return '<div class="row" data-route="' + n[0] + '"><div class="row-main"><div class="row-title">' + esc(n[1]) + '</div></div><div class="row-amount">' + UI.icon(n[2]) + '</div><div></div><div></div></div>';
        }).join('') +
      '</div>'
    );
  }

  function installModal() {
    UI.openModal(
      '<h3>تثبيت التطبيق على الشاشة</h3>' +
      '<p>على أندرويد (كروم): من قائمة المتصفح ⋮ اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».<br>على آيفون (سفاري): زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».</p>' +
      '<p>بعد التثبيت هتفتح البرنامج كأيقونة عادية، ويشتغل بدون إنترنت.</p>' +
      '<div class="modal-actions"><button class="btn btn-primary" data-action="modal-cancel">تمام</button></div>'
    );
  }

  /* ---------- الأحداث ---------- */

  function onClick(e) {
    var actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      var action = actionEl.getAttribute('data-action');
      var id = actionEl.getAttribute('data-id');
      switch (action) {
        case 'modal-cancel': UI.settleConfirm(false); return;
        case 'modal-backdrop':
          if (e.target === actionEl) UI.settleConfirm(false);
          return;
        case 'modal-confirm': UI.settleConfirm(true); return;
        case 'inv-filter':
          ui.filter = actionEl.getAttribute('data-filter');
          render();
          return;
        case 'add-item': {
          var box = $('#itemsBox');
          if (box) {
            box.insertAdjacentHTML('beforeend', V.itemRowHtml({ desc: '', qty: 1, price: 0 }));
            refreshTotals();
            var rows = $$('#itemsBox .item-row');
            var last = rows[rows.length - 1];
            if (last) $('[data-f="desc"]', last).focus();
          }
          return;
        }
        case 'remove-item': {
          var row = actionEl.closest('.item-row');
          var all = $$('#itemsBox .item-row');
          if (all.length <= 1) { UI.toast('لازم بند واحد على الأقل'); return; }
          if (row) { row.remove(); refreshTotals(); }
          return;
        }
        case 'pay-full': {
          var inv1 = S.invoice(id);
          if (!inv1) return;
          var c1 = S.computeInvoice(inv1);
          UI.confirm({ title: 'تسجيل سداد كامل', message: 'تسجيل ' + F.money(c1.remaining) + ' كدفعة على فاتورة ' + inv1.number + '؟', confirmText: 'سجّل الدفعة' })
            .then(function (ok) {
              if (!ok) return;
              S.payInFull(id);
              UI.toast('تم تسجيل السداد بالكامل');
              render();
            });
          return;
        }
        case 'open-payment': {
          var inv2 = S.invoice(id);
          if (inv2) paymentModal(inv2);
          return;
        }
        case 'save-payment': {
          var amount = F.parseNum($('#payAmount').value);
          if (!(amount > 0)) { UI.toast('اكتب مبلغ صحيح'); return; }
          S.addPayment(id, {
            amount: amount,
            date: $('#payDate').value || F.todayISO(),
            method: $('#payMethod').value,
            note: $('#payNote').value
          });
          UI.closeModal();
          UI.toast('تم تسجيل الدفعة');
          render();
          return;
        }
        case 'delete-payment': {
          var payId = actionEl.getAttribute('data-pay');
          UI.confirm({ title: 'حذف الدفعة', message: 'هتتشال الدفعة من الفاتورة والمتبقي هيرجع زي ما كان.', confirmText: 'احذف', danger: true })
            .then(function (ok) {
              if (!ok) return;
              S.deletePayment(id, payId);
              UI.toast('تم حذف الدفعة');
              render();
            });
          return;
        }
        case 'delete-invoice': {
          var inv3 = S.invoice(id);
          UI.confirm({ title: 'حذف الفاتورة', message: 'هتتشال الفاتورة ' + (inv3 ? inv3.number : '') + ' نهائيًا مع كل دفعاتها.', confirmText: 'احذف', danger: true })
            .then(function (ok) {
              if (!ok) return;
              S.deleteInvoice(id);
              UI.toast('تم حذف الفاتورة');
              go('#/invoices');
            });
          return;
        }
        case 'delete-expense':
          UI.confirm({ title: 'حذف المصروف', message: 'هيتشال المصروف من الحساب نهائيًا.', confirmText: 'احذف', danger: true })
            .then(function (ok) {
              if (!ok) return;
              S.deleteExpense(id);
              UI.toast('تم حذف المصروف');
              render();
            });
          return;
        case 'delete-customer': {
          var st = S.customerStats(id);
          UI.confirm({
            title: 'حذف العميل',
            message: st.count ? 'العميل عليه ' + F.int(st.count) + ' فاتورة. الفواتير هتفضل موجودة باسمه.' : 'هيتشال العميل من القائمة.',
            confirmText: 'احذف',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            S.deleteCustomer(id);
            UI.toast('تم حذف العميل');
            render();
          });
          return;
        }
        case 'export-json': exportJSON(); return;
        case 'print-invoice': window.print(); return;
        case 'share-image': {
          var inv4 = S.invoice(id);
          if (!inv4) return;
          UI.toast('جاري تجهيز صورة الفاتورة…');
          global.InvoiceImage.share(inv4).then(function (res) {
            if (res === 'downloaded') UI.toast('تم تنزيل صورة الفاتورة');
          }).catch(function (err) {
            if (err && err.name === 'AbortError') return;
            UI.toast('تعذّر تجهيز الصورة، جرّب الطباعة');
          });
          return;
        }
        case 'install-app': {
          if (deferredPrompt) {
            deferredPrompt.prompt();
            deferredPrompt = null;
          } else {
            installModal();
          }
          return;
        }
        case 'reset-demo':
          UI.confirm({ title: 'استعادة البيانات التجريبية', message: 'هيتم استبدال الفواتير والمصروفات الحالية ببيانات تجريبية جديدة.', confirmText: 'استعادة', danger: true })
            .then(function (ok) {
              if (!ok) return;
              S.resetDemo();
              UI.toast('تم استعادة البيانات التجريبية');
              go('#/home');
            });
          return;
        case 'clear-data':
          UI.confirm({ title: 'مسح كل البيانات', message: 'هيتم مسح كل الفواتير والمصروفات والعملاء من الجهاز. اعمل نسخة JSON الأول لو محتاجها.', confirmText: 'امسح كل حاجة', danger: true })
            .then(function (ok) {
              if (!ok) return;
              S.clearAll();
              UI.toast('تم مسح البيانات');
              go('#/home');
            });
          return;
      }
    }

    var routeEl = e.target.closest('[data-route]');
    if (routeEl) {
      e.preventDefault();
      var route = routeEl.getAttribute('data-route');
      UI.closeModal();
      if (route.indexOf('#/invoices?q=') === 0) ui.q = decodeURIComponent(route.split('q=')[1] || '');
      go(route);
    }
  }

  function onSubmit(e) {
    var form = e.target;

    if (form.id === 'invoiceForm') {
      e.preventDefault();
      var payload = collectInvoiceForm();
      if (!payload) return;
      if (payload.mode === 'new') {
        var created = S.addInvoice(payload.data);
        UI.toast('تم حفظ الفاتورة ' + created.number);
        go('#/invoices/' + created.id);
      } else {
        S.updateInvoice(payload.id, payload.data);
        UI.toast('تم تحديث الفاتورة');
        go('#/invoices/' + payload.id);
      }
      return;
    }

    if (form.id === 'expenseForm') {
      e.preventDefault();
      var title = $('#e-title').value.trim();
      var amount = F.parseNum($('#e-amount').value);
      if (!title) { UI.toast('اكتب اسم البند'); return; }
      if (!(amount > 0)) { UI.toast('اكتب مبلغ صحيح'); return; }
      S.addExpense({
        date: $('#e-date').value || F.todayISO(),
        title: title,
        amount: amount,
        category: $('#e-category').value,
        method: $('#e-method').value,
        notes: $('#e-notes').value,
        customerId: $('#e-customer').value
      });
      UI.toast('تم تسجيل المصروف');
      render();
      return;
    }

    if (form.id === 'customerForm') {
      e.preventDefault();
      var name = $('#c-name').value.trim();
      if (!name) { UI.toast('اكتب اسم العميل'); return; }
      S.addCustomer({ name: name, phone: $('#c-phone').value, taxNumber: $('#c-tax').value, note: $('#c-note').value });
      UI.toast('تم إضافة العميل');
      render();
      return;
    }

    if (form.id === 'settingsForm') {
      e.preventDefault();
      S.updateSettings({
        companyName: $('#s-company').value.trim() || 'نشاطي',
        ownerName: $('#s-owner').value.trim(),
        phone: $('#s-phone').value.trim(),
        taxNumber: $('#s-tax').value.trim(),
        address: $('#s-address').value.trim(),
        taxRate: F.parseNum($('#s-rate').value),
        defaultTerms: F.parseNum($('#s-terms').value)
      });
      UI.toast('تم حفظ الإعدادات');
      render();
      return;
    }
  }

  function setDateValue(id, iso) {
    var el = document.getElementById(id);
    if (!el) return;
    el.value = iso;
    var disp = el.parentNode.querySelector('[data-date-display]');
    if (disp) disp.value = F.dateShort(iso);
  }

  function onChange(e) {
    var el = e.target;

    if (el.hasAttribute && el.hasAttribute('data-date-native')) {
      var disp = el.parentNode.querySelector('[data-date-display]');
      if (disp) disp.value = F.dateShort(el.value);
      if (el.id === 'f-date' && el.value) {
        setDateValue('f-due', S.addDays(el.value, S.settings().defaultTerms || 14));
      }
      return;
    }

    if (el.id === 'f-customer') {
      var isNew = el.value === '__new';
      var nameEl = $('#f-cust-name');
      var phoneEl = $('#f-cust-phone');
      var taxEl = $('#f-cust-tax');
      if (nameEl) nameEl.parentNode.style.opacity = isNew ? '1' : '.55';
      var c = isNew ? null : S.customer(el.value);
      if (c) {
        if (phoneEl) phoneEl.value = c.phone || '';
        if (taxEl) taxEl.value = c.taxNumber || '';
        if (nameEl) nameEl.value = '';
      }
      return;
    }

    if (el.id === 'reportMonth' || el.id === 'vatMonth') {
      var base = el.id === 'reportMonth' ? '#/report' : '#/vat';
      go(base + '?m=' + el.value);
      return;
    }

    if (el.id === 'importFile') {
      var file = el.files && el.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          S.importJSON(String(reader.result));
          UI.toast('تم استيراد النسخة الاحتياطية');
          go('#/home');
        } catch (err) {
          UI.toast('الملف غير صالح');
        }
      };
      reader.readAsText(file);
      return;
    }
  }

  function onInput(e) {
    var el = e.target;

    if (el.id === 'invSearch') {
      ui.q = el.value;
      lastFocus = { id: 'invSearch', start: el.selectionStart, end: el.selectionEnd };
      render();
      return;
    }

    if (el.closest && el.closest('#itemsBox')) {
      if (el.hasAttribute('data-f')) {
        F.arabizeField(el);
        refreshTotals();
      }
      return;
    }

    if (['f-discount', 'f-tax', 'f-paid', 'e-amount', 's-rate', 's-terms'].indexOf(el.id) !== -1) {
      F.arabizeField(el);
      if (el.id === 'f-discount' || el.id === 'f-tax' || el.id === 'f-paid') refreshTotals();
      return;
    }
  }

  function onDiscountType(e) {
    var btn = e.target.closest('[data-dtype]');
    if (!btn) return;
    discountType = btn.getAttribute('data-dtype');
    $$('#discountSeg button').forEach(function (b) { b.classList.toggle('active', b === btn); });
    refreshTotals();
  }

  /* ---------- التشغيل ---------- */

  function registerSW() {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { });
      });
    }
  }

  function boot() {
    /* الـService Worker بيتسجل قبل أي حاجة — حتى لو البرنامج مقفول — عشان الأوفلاين يشتغل */
    registerSW();

    /* لو البرنامج مقفول: منعرضش أي حاجة غير شاشة القفل، وبعد الفتح نبدأ */
    if (global.Lock && !global.Lock.isUnlocked()) {
      global.Lock.afterUnlock(boot);
      return;
    }
    if (location.hash === '' || location.hash === '#') {
      location.replace('#/home');
    }
    render();

    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('click', onDiscountType);
    window.addEventListener('hashchange', render);
    document.addEventListener('hisabat:unlocked', render);
    document.addEventListener('hisabat:lock-changed', render);

    var menuBtn = $('#menuBtn');
    if (menuBtn) menuBtn.addEventListener('click', menuModal);

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') UI.closeModal();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
