/* حساباتي — تصدير الفاتورة كصورة PNG جاهزة للمشاركة (Canvas محلي بدون مكتبات) */
(function (global) {
  'use strict';
  var F = global.Fmt, S = global.Store;

  var W = 900, PAD = 46, SCALE = 2;
  var FONT = "'Cairo', system-ui, 'Segoe UI', Tahoma, Arial, sans-serif";

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr);
    ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  function txt(ctx, str, x, y, opts) {
    var o = opts || {};
    ctx.font = (o.weight || 400) + ' ' + (o.size || 15) + 'px ' + FONT;
    ctx.fillStyle = o.color || '#0C1F1A';
    ctx.textAlign = o.align || 'right';
    ctx.textBaseline = o.baseline || 'alphabetic';
    ctx.fillText(String(str == null ? '' : str), x, y);
  }

  function fit(ctx, str, maxWidth, opts) {
    var o = opts || {};
    var size = o.size || 15;
    var s = String(str == null ? '' : str);
    for (var i = 0; i < 12; i++) {
      ctx.font = (o.weight || 400) + ' ' + size + 'px ' + FONT;
      if (ctx.measureText(s).width <= maxWidth || size <= 10) break;
      size -= 1;
    }
    return { size: size, text: s };
  }

  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('400 15px Cairo'),
      document.fonts.load('600 15px Cairo'),
      document.fonts.load('700 30px Cairo')
    ]).catch(function () { });
  }

  function buildCanvas(inv) {
    var c = S.computeInvoice(inv);
    var st = S.settings();
    var items = c.lines;
    var rowH = 46;
    var tableTop = 352;
    var tableH = 44 + Math.max(items.length, 1) * rowH;
    var totalsTop = tableTop + tableH + 26;
    var totalsRows = 5 + (c.discount > 0 ? 1 : 0);
    var totalsH = 34 + totalsRows * 34;
    var notesTop = totalsTop;
    var H = Math.max(totalsTop + totalsH, notesTop + 150) + 96;

    var canvas = document.createElement('canvas');
    canvas.width = W * SCALE;
    canvas.height = Math.round(H * SCALE);
    var ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';

    // خلفية
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // شريط علوي
    var grad = ctx.createLinearGradient(0, 0, W, 150);
    grad.addColorStop(0, '#0B6B4F');
    grad.addColorStop(1, '#0E8C67');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 158);

    txt(ctx, st.companyName, W - PAD, 62, { weight: 700, size: 30, color: '#FFFFFF' });
    txt(ctx, (st.ownerName ? st.ownerName : '') + (st.phone ? ' · ' + st.phone : '') + (st.taxNumber ? ' · رقم ضريبي ' + st.taxNumber : ''), W - PAD, 94, { weight: 400, size: 14, color: '#CFE9DE' });
    txt(ctx, st.address || '', W - PAD, 122, { weight: 400, size: 13, color: '#AFD6C7' });

    txt(ctx, 'فاتورة ضريبية', PAD, 62, { weight: 700, size: 26, color: '#FFFFFF', align: 'left' });
    txt(ctx, inv.number, PAD, 96, { weight: 600, size: 16, color: '#CFE9DE', align: 'left' });
    txt(ctx, 'التاريخ: ' + F.dateShort(inv.date), PAD, 124, { weight: 400, size: 13, color: '#AFD6C7', align: 'left' });

    // صناديق المعلومات
    var boxY = 186, boxH = 104;
    var boxW = (W - PAD * 2 - 14) / 2;

    ctx.fillStyle = '#F7FBF9';
    roundRect(ctx, W - PAD - boxW, boxY, boxW, boxH, 14); ctx.fill();
    txt(ctx, 'فاتورة إلى', W - PAD - 16, boxY + 26, { weight: 700, size: 12, color: '#75887F' });
    var nm = fit(ctx, inv.customerName, boxW - 32, { weight: 700, size: 17 });
    txt(ctx, nm.text, W - PAD - 16, boxY + 54, { weight: 700, size: nm.size });
    txt(ctx, inv.customerPhone ? 'تليفون: ' + inv.customerPhone : 'بدون تليفون', W - PAD - 16, boxY + 78, { weight: 400, size: 12.5, color: '#3B4F49' });
    txt(ctx, inv.customerTaxNumber ? 'رقم ضريبي: ' + inv.customerTaxNumber : 'بدون رقم ضريبي', W - PAD - 16, boxY + 96, { weight: 400, size: 12.5, color: '#3B4F49' });

    ctx.fillStyle = '#F7FBF9';
    roundRect(ctx, PAD, boxY, boxW, boxH, 14); ctx.fill();
    var metaX = PAD + 16;
    txt(ctx, 'تاريخ الإصدار', metaX, boxY + 26, { weight: 700, size: 12, color: '#75887F', align: 'left' });
    txt(ctx, F.dateShort(inv.date), metaX, boxY + 48, { weight: 600, size: 14, align: 'left' });
    txt(ctx, 'تاريخ الاستحقاق', metaX, boxY + 72, { weight: 700, size: 12, color: '#75887F', align: 'left' });
    txt(ctx, F.dateShort(inv.dueDate), metaX, boxY + 94, { weight: 600, size: 14, align: 'left' });

    var midX = PAD + boxW / 2 + 20;
    txt(ctx, 'طريقة الدفع', midX, boxY + 26, { weight: 700, size: 12, color: '#75887F', align: 'left' });
    txt(ctx, inv.paymentMethod, midX, boxY + 48, { weight: 600, size: 14, align: 'left' });
    txt(ctx, 'الحالة', midX, boxY + 72, { weight: 700, size: 12, color: '#75887F', align: 'left' });
    var statusText = c.status === 'paid' ? 'مدفوعة بالكامل' : (c.status === 'partial' ? 'مدفوعة جزئيًا' : 'غير مدفوعة');
    txt(ctx, statusText, midX, boxY + 94, { weight: 700, size: 14, color: c.status === 'paid' ? '#067647' : (c.status === 'partial' ? '#9A5B06' : '#B42318'), align: 'left' });

    // جدول البنود
    var colNo = 40, colQty = 80, colPrice = 130, colTotal = 140;
    var colDesc = W - PAD * 2 - colNo - colQty - colPrice - colTotal;
    var xRight = W - PAD;
    var xNo = xRight - colNo;
    var xDesc = xNo - colDesc;
    var xQty = xDesc - colQty;
    var xPrice = xQty - colPrice;
    var xTotal = PAD;

    ctx.fillStyle = '#F1F7F4';
    roundRect(ctx, PAD, tableTop, W - PAD * 2, 44, 10); ctx.fill();
    var hY = tableTop + 28;
    txt(ctx, '#', xRight - 10, hY, { weight: 700, size: 12.5, color: '#5F736B' });
    txt(ctx, 'الوصف', xNo - 12, hY, { weight: 700, size: 12.5, color: '#5F736B' });
    txt(ctx, 'الكمية', xDesc - 12, hY, { weight: 700, size: 12.5, color: '#5F736B' });
    txt(ctx, 'سعر الوحدة', xQty - 12, hY, { weight: 700, size: 12.5, color: '#5F736B' });
    txt(ctx, 'الإجمالي', xPrice - 12, hY, { weight: 700, size: 12.5, color: '#5F736B' });

    var y = tableTop + 44;
    items.forEach(function (l, i) {
      var rowY = y + i * rowH;
      if (i % 2 === 1) {
        ctx.fillStyle = '#FBFDFC';
        ctx.fillRect(PAD, rowY, W - PAD * 2, rowH);
      }
      ctx.strokeStyle = '#EDF3F0';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PAD, rowY + rowH); ctx.lineTo(W - PAD, rowY + rowH); ctx.stroke();

      var base = rowY + 29;
      txt(ctx, F.int(i + 1), xRight - 10, base, { weight: 600, size: 13, color: '#75887F' });
      var d = fit(ctx, l.desc || '—', colDesc - 26, { weight: 600, size: 14 });
      txt(ctx, d.text, xNo - 12, base, { weight: 600, size: d.size });
      txt(ctx, F.qty(l.qty), xDesc - 12, base, { weight: 400, size: 13.5 });
      txt(ctx, F.money(l.price), xQty - 12, base, { weight: 400, size: 13.5 });
      txt(ctx, F.money(l.total), xPrice - 12, base, { weight: 700, size: 13.5 });
    });

    if (!items.length) {
      txt(ctx, 'لا بنود', W / 2, y + 28, { weight: 400, size: 14, color: '#75887F', align: 'center' });
    }

    // الملاحظات
    var notesW = W - PAD * 2 - 320;
    ctx.fillStyle = '#F7FBF9';
    roundRect(ctx, PAD, notesTop, notesW, Math.min(140, totalsH), 14); ctx.fill();
    txt(ctx, 'ملاحظات', PAD + notesW - 16, notesTop + 28, { weight: 700, size: 12, color: '#75887F' });
    var notes = String(inv.notes || 'لا ملاحظات');
    var words = notes.split(/\s+/);
    var line = '', lineY = notesTop + 52;
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      ctx.font = '400 13px ' + FONT;
      if (ctx.measureText(test).width > notesW - 32 && line) {
        txt(ctx, line, PAD + notesW - 16, lineY, { weight: 400, size: 13, color: '#3B4F49' });
        line = w; lineY += 20;
      } else { line = test; }
    });
    if (line) txt(ctx, line, PAD + notesW - 16, lineY, { weight: 400, size: 13, color: '#3B4F49' });

    // الإجماليات
    var tW = 300, tX = W - PAD - tW, tY = totalsTop;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E3EBE7';
    ctx.lineWidth = 1.2;
    roundRect(ctx, tX, tY, tW, totalsH, 14); ctx.stroke();

    var rows = [
      ['الإجمالي قبل الخصم', F.money(c.subtotal), false]
    ];
    if (c.discount > 0) rows.push(['الخصم' + (c.discountType === 'percent' ? ' (' + F.pct(c.discountValue) + ')' : ''), '− ' + F.money(c.discount), false]);
    rows.push(['الإجمالي قبل الضريبة', F.money(c.taxable), false]);
    rows.push(['ض.ق.م (' + F.pct(c.taxRate) + ')', F.money(c.tax), false]);
    rows.push(['الإجمالي النهائي', F.money(c.total), true]);
    rows.push(['المدفوع', F.money(c.paid), false]);
    rows.push(['المتبقي', F.money(c.remaining), 'due']);

    var ry = tY + 30;
    rows.forEach(function (r) {
      if (r[2] === true) {
        ctx.fillStyle = '#EEF7F3';
        roundRect(ctx, tX + 10, ry - 20, tW - 20, 34, 8); ctx.fill();
      }
      var color = r[2] === 'due' ? (c.remaining > 0.009 ? '#B42318' : '#067647') : '#3B4F49';
      txt(ctx, r[0], tX + tW - 16, ry, { weight: r[2] ? 700 : 400, size: r[2] ? 13.5 : 13, color: r[2] ? '#0B6B4F' : '#75887F' });
      txt(ctx, r[1], tX + 16, ry, { weight: r[2] ? 700 : 600, size: r[2] ? 15 : 13, color: color, align: 'left' });
      ry += 34;
    });

    // التذييل
    var fy = H - 34;
    ctx.strokeStyle = '#E3EBE7';
    ctx.beginPath(); ctx.moveTo(PAD, fy - 26); ctx.lineTo(W - PAD, fy - 26); ctx.stroke();
    txt(ctx, 'شكرًا لتعاملكم معنا · ' + st.companyName, W - PAD, fy, { weight: 600, size: 12, color: '#75887F' });
    txt(ctx, 'صادرة من تطبيق حساباتي — بيانات محفوظة على جهاز المُصدر', PAD, fy, { weight: 400, size: 11, color: '#A6B5AE', align: 'left' });

    return canvas;
  }

  function dataURL(inv) {
    return ensureFonts().then(function () {
      return buildCanvas(inv).toDataURL('image/png');
    });
  }

  function fileName(inv) {
    return 'فاتورة-' + String(inv.number).replace(/[^\w\-]+/g, '_') + '.png';
  }

  function download(dataUrl, name) {
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 400);
  }

  function toBlob(dataUrl) {
    return new Promise(function (resolve) {
      var parts = dataUrl.split(',');
      var mime = /:(.*?);/.exec(parts[0])[1];
      var bin = atob(parts[1]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      resolve(new Blob([arr], { type: mime }));
    });
  }

  function share(inv) {
    return dataURL(inv).then(function (url) {
      return toBlob(url).then(function (blob) {
        var file = new File([blob], fileName(inv), { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
          return navigator.share({
            files: [file],
            title: 'فاتورة ' + inv.number,
            text: 'فاتورة ' + inv.number + ' — ' + S.settings().companyName
          }).then(function () { return 'shared'; });
        }
        download(url, fileName(inv));
        return 'downloaded';
      });
    });
  }

  global.InvoiceImage = { dataURL: dataURL, download: download, share: share, fileName: fileName, ensureFonts: ensureFonts };
})(window);
