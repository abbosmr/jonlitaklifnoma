/**
 * Onlayn Taklifnoma — buyurtmalar, taklifnomalar va mehmonlar javoblari (Google Apps Script).
 *
 * Bu kod Google Jadval ichida ishlaydi. Jadval faqat sizga ko'rinadi.
 * O'rnatish va yangilash yo'riqnomasi: README.md
 *
 * Skript xususiyatlari (Project Settings → Script properties):
 *   ADMIN_KEY     — admin.html sahifasi uchun parol (majburiy)
 *   NOTIFY_EMAIL  — yangi buyurtma haqida xat boradigan email (ixtiyoriy)
 */

var SHEET_NAME = 'Buyurtmalar';
var HEADERS = ['ID', 'Yuborilgan vaqt', 'Bo‘lim', 'Taklifnoma', 'Ismlar', 'Kun', 'Soat',
               'Oila / Tashkilotchi', 'Manzil', 'Telefon', 'Holat',
               'Ma’lumot (JSON)', 'Havola', 'Taklifnoma holati', 'Taklifnoma (JSON)'];
var FIELDS = ['bolim', 'taklifnoma', 'ismlar', 'kun', 'soat', 'oila', 'manzil', 'telefon'];
// Ustun raqamlari (1 dan boshlanadi)
var C_HOLAT = 11, C_MALUMOT = 12, C_HAVOLA = 13, C_TK_HOLAT = 14, C_TK_JSON = 15;
var FAOL = 'Faol', OCHIRILGAN = 'O‘chirilgan';

var RSVP_SHEET = 'Javoblar';
var RSVP_HEADERS = ['Yuborilgan vaqt', 'Taklifnoma', 'Mehmon ismi', 'Javob', 'Necha kishi', 'Tabrik'];

function sheet_(name, headers) {
  name = name || SHEET_NAME;
  headers = headers || HEADERS;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  // Eski jadvalga yangi ustun sarlavhalarini qo'shamiz
  if (sh.getLastColumn() < headers.length) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function prop_(name) {
  return PropertiesService.getScriptProperties().getProperty(name) || '';
}

function clean_(v, max) {
  v = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max || 200);
  if (/^[=+\-@]/.test(v)) v = "'" + v;
  return v;
}

function parseJson_(s, max) {
  s = String(s || '');
  if (!s || s.length > (max || 8000)) return null;
  try { var o = JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
}

// ---------------- Ochiq so'rovlar ----------------

// GET ?t=havola — mehmonlar uchun taklifnoma ma'lumoti (faqat tasdiqlanganlari)
function doGet(e) {
  var slug = String((e && e.parameter && e.parameter.t) || '').toLowerCase();
  if (!slug) return json_({ ok: true, xizmat: 'Onlayn Taklifnoma' });
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return json_({ ok: false, xato: 'Topilmadi' });

  var cache = CacheService.getScriptCache(), key = 'tk_' + slug, hit = cache.get(key);
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

  var out = { ok: false, xato: 'Topilmadi' };
  var sh = sheet_(), last = sh.getLastRow();
  if (last > 1) {
    var rows = sh.getRange(2, C_HAVOLA, last - 1, 3).getValues(); // Havola, Holat, JSON
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) === slug && String(rows[i][1]) === FAOL) {
        var tk = parseJson_(rows[i][2], 12000);
        if (tk) out = { ok: true, taklifnoma: tk };
        break;
      }
    }
  }
  var text = JSON.stringify(out);
  cache.put(key, text, 600);
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, xato: 'Noto‘g‘ri so‘rov' });
  }
  var action = data.action || 'create';
  if (action === 'create') return create_(data);
  if (action === 'rsvp') return rsvp_(data);

  // Quyidagilar faqat parol bilan
  var key = prop_('ADMIN_KEY');
  if (!key || data.key !== key) return json_({ ok: false, xato: 'Parol noto‘g‘ri' });
  if (action === 'list') return list_();
  if (action === 'status') return status_(data.id, data.holat);
  if (action === 'rsvpList') return rsvpList_();
  if (action === 'approve') return approve_(data.id, data.havola, data.taklifnoma);
  if (action === 'unpublish') return unpublish_(data.id);
  return json_({ ok: false, xato: 'Noma’lum amal' });
}

function create_(data) {
  if (data.website) return json_({ ok: true });
  for (var i = 0; i < FIELDS.length; i++) {
    if (!String(data[FIELDS[i]] || '').trim()) {
      return json_({ ok: false, xato: 'Barcha qatorlarni to‘ldiring' });
    }
  }
  var id = Utilities.getUuid().slice(0, 8);
  var row = [id, new Date()];
  FIELDS.forEach(function (f) {
    var v = clean_(data[f]);
    if ((f === 'kun' || f === 'soat') && v.charAt(0) !== "'") v = "'" + v;
    row.push(v);
  });
  row.push('Yangi');
  var m = parseJson_(data.malumot, 4000);
  row.push(m ? JSON.stringify(m) : '', '', '', '');

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow(row);
  } finally {
    lock.releaseLock();
  }
  notify_(data);
  return json_({ ok: true, id: id });
}

// ---------------- Admin ----------------

function list_() {
  var sh = sheet_();
  var values = sh.getDataRange().getValues();
  var tz = Session.getScriptTimeZone();
  var rows = values.slice(1).filter(function (r) { return r[0]; }).map(function (r) {
    var t = r[1] instanceof Date ? r[1] : new Date(r[1]);
    return {
      id: String(r[0]),
      vaqt: t.getTime(),
      vaqtMatn: Utilities.formatDate(t, tz, 'dd.MM.yyyy HH:mm'),
      bolim: String(r[2]), taklifnoma: String(r[3]), ismlar: String(r[4]),
      kun: r[5] instanceof Date ? Utilities.formatDate(r[5], tz, 'dd.MM.yyyy') : String(r[5]),
      soat: r[6] instanceof Date ? Utilities.formatDate(r[6], tz, 'HH:mm') : String(r[6]),
      oila: String(r[7]), manzil: String(r[8]), telefon: String(r[9]), holat: String(r[10] || 'Yangi'),
      malumot: parseJson_(r[11], 8000),
      havola: String(r[12] || ''), tkHolat: String(r[13] || ''), tk: parseJson_(r[14], 12000)
    };
  });
  rows.reverse();
  return json_({ ok: true, buyurtmalar: rows });
}

function findRow_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return -1;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function status_(id, holat) {
  if (['Yangi', 'Bog‘lanildi'].indexOf(holat) === -1) return json_({ ok: false, xato: 'Noto‘g‘ri holat' });
  var sh = sheet_(), r = findRow_(sh, id);
  if (r < 0) return json_({ ok: false, xato: 'Buyurtma topilmadi' });
  sh.getRange(r, C_HOLAT).setValue(holat);
  return json_({ ok: true });
}

// Taklifnomani tasdiqlash: havola beriladi va mehmonlarga ochiladi
function approve_(id, havola, tk) {
  havola = String(havola || '').toLowerCase();
  if (!/^[a-z0-9-]{3,60}$/.test(havola) || havola.indexOf('namuna-') === 0) {
    return json_({ ok: false, xato: 'Havola faqat kichik lotin harflari, raqam va “-” dan iborat bo‘lsin (3–60 belgi)' });
  }
  var text = JSON.stringify(tk || {});
  var obj = parseJson_(text, 12000);
  if (!obj || !obj.sana || !obj.tur) return json_({ ok: false, xato: 'Taklifnoma ma’lumoti to‘liq emas' });

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = sheet_(), r = findRow_(sh, id);
    if (r < 0) return json_({ ok: false, xato: 'Buyurtma topilmadi' });
    var last = sh.getLastRow();
    var slugs = sh.getRange(2, C_HAVOLA, last - 1, 2).getValues();
    for (var i = 0; i < slugs.length; i++) {
      if (i + 2 !== r && String(slugs[i][0]) === havola && String(slugs[i][1]) === FAOL) {
        return json_({ ok: false, xato: 'Bu havola band. Boshqasini tanlang' });
      }
    }
    var old = String(sh.getRange(r, C_HAVOLA).getValue() || '');
    sh.getRange(r, C_HAVOLA, 1, 3).setValues([[havola, FAOL, text]]);
    var cache = CacheService.getScriptCache();
    cache.remove('tk_' + havola); if (old) cache.remove('tk_' + old);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true, havola: havola });
}

function unpublish_(id) {
  var sh = sheet_(), r = findRow_(sh, id);
  if (r < 0) return json_({ ok: false, xato: 'Buyurtma topilmadi' });
  sh.getRange(r, C_TK_HOLAT).setValue(OCHIRILGAN);
  var slug = String(sh.getRange(r, C_HAVOLA).getValue() || '');
  if (slug) CacheService.getScriptCache().remove('tk_' + slug);
  return json_({ ok: true });
}

function notify_(d) {
  var email = prop_('NOTIFY_EMAIL');
  if (!email) return;
  try {
    MailApp.sendEmail(email, 'Yangi taklifnoma buyurtmasi',
      'Yangi buyurtma: ' + d.bolim + ', ' + d.taklifnoma + '\n' + d.ismlar + '\n' + d.kun + ', ' + d.soat +
      '\nTelefon: ' + d.telefon);
  } catch (err) { console.error(err); }
}

// ---------------- Mehmonlar javoblari ----------------

function rsvp_(data) {
  if (data.website) return json_({ ok: true });
  var slug = String(data.taklifnoma || '');
  var ism = String(data.ism || '').trim();
  var javob = String(data.javob || '');
  var soni = parseInt(data.soni, 10) || 0;
  if (!/^[a-z0-9-]{1,60}$/.test(slug) || ism.length < 2 || ['Keladi', 'Kelmaydi'].indexOf(javob) === -1) {
    return json_({ ok: false, xato: 'Ma’lumot to‘liq emas' });
  }
  soni = javob === 'Keladi' ? Math.max(1, Math.min(20, soni)) : 0;
  var row = [new Date(), slug, clean_(ism, 80), javob, soni, clean_(data.tabrik, 500)];
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_(RSVP_SHEET, RSVP_HEADERS).appendRow(row);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

function rsvpList_() {
  var values = sheet_(RSVP_SHEET, RSVP_HEADERS).getDataRange().getValues();
  var tz = Session.getScriptTimeZone();
  var rows = values.slice(1).filter(function (r) { return r[1]; }).map(function (r) {
    var t = r[0] instanceof Date ? r[0] : new Date(r[0]);
    return {
      vaqt: t.getTime(),
      vaqtMatn: Utilities.formatDate(t, tz, 'dd.MM.yyyy HH:mm'),
      taklifnoma: String(r[1]), ism: String(r[2]), javob: String(r[3]),
      soni: Number(r[4]) || 0, tabrik: String(r[5] || '')
    };
  });
  rows.reverse();
  return json_({ ok: true, javoblar: rows });
}
