/**
 * Onlayn Taklifnoma — buyurtmalarni qabul qiluvchi Google Apps Script.
 *
 * Bu kod Google Jadval (Sheets) ichida ishlaydi: mijoz yuborgan ma'lumotlar
 * "Buyurtmalar" varag'iga yoziladi. Jadval faqat sizga ko'rinadi.
 * O'rnatish yo'riqnomasi: README.md
 *
 * Skript xususiyatlari (Project Settings → Script properties):
 *   ADMIN_KEY     — admin.html sahifasi uchun parol (majburiy)
 *   NOTIFY_EMAIL  — yangi buyurtma haqida xat boradigan email (ixtiyoriy)
 *   TG_TOKEN      — Telegram bot tokeni (ixtiyoriy)
 *   TG_CHAT_ID    — xabar boradigan Telegram chat ID (ixtiyoriy)
 */

var SHEET_NAME = 'Buyurtmalar';
var HEADERS = ['ID', 'Yuborilgan vaqt', 'Bo‘lim', 'Taklifnoma', 'Ismlar', 'Kun', 'Soat',
               'Oila / Tashkilotchi', 'Manzil', 'Telefon', 'Holat'];
var FIELDS = ['bolim', 'taklifnoma', 'ismlar', 'kun', 'soat', 'oila', 'manzil', 'telefon'];

// Mehmonlar javoblari (taklifnoma sahifasidagi "Kelaman / Kela olmayman")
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
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function prop_(name) {
  return PropertiesService.getScriptProperties().getProperty(name) || '';
}

// Matnni tozalaydi va jadval formulasi sifatida bajarilishining oldini oladi
function clean_(v, max) {
  v = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max || 200);
  if (/^[=+\-@]/.test(v)) v = "'" + v;
  return v;
}

function doGet() {
  return json_({ ok: true, xizmat: 'Onlayn Taklifnoma' });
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

  // Quyidagi amallar faqat parol bilan
  var key = prop_('ADMIN_KEY');
  if (!key || data.key !== key) return json_({ ok: false, xato: 'Parol noto‘g‘ri' });
  if (action === 'list') return list_();
  if (action === 'status') return status_(data.id, data.holat);
  if (action === 'rsvpList') return rsvpList_();
  return json_({ ok: false, xato: 'Noma’lum amal' });
}

function create_(data) {
  if (data.website) return json_({ ok: true }); // bot to'ldirgan yashirin maydon
  for (var i = 0; i < FIELDS.length; i++) {
    if (!String(data[FIELDS[i]] || '').trim()) {
      return json_({ ok: false, xato: 'Barcha qatorlarni to‘ldiring' });
    }
  }
  var id = Utilities.getUuid().slice(0, 8);
  var row = [id, new Date()];
  FIELDS.forEach(function (f) {
    var v = clean_(data[f]);
    // sana va soat jadvalda matn bo'lib qolsin (avtomatik formatlanmasin)
    if ((f === 'kun' || f === 'soat') && v.charAt(0) !== "'") v = "'" + v;
    row.push(v);
  });
  row.push('Yangi');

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
      oila: String(r[7]), manzil: String(r[8]), telefon: String(r[9]), holat: String(r[10] || 'Yangi')
    };
  });
  rows.reverse();
  return json_({ ok: true, buyurtmalar: rows });
}

function status_(id, holat) {
  if (['Yangi', 'Bog‘lanildi'].indexOf(holat) === -1) return json_({ ok: false, xato: 'Noto‘g‘ri holat' });
  var sh = sheet_();
  var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (var i = 1; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sh.getRange(i + 1, HEADERS.length).setValue(holat);
      return json_({ ok: true });
    }
  }
  return json_({ ok: false, xato: 'Buyurtma topilmadi' });
}

function notify_(d) {
  var text = 'Yangi buyurtma!\n' +
    'Bo‘lim: ' + d.bolim + '\n' +
    'Taklifnoma: ' + d.taklifnoma + '\n' +
    'Ismlar: ' + d.ismlar + '\n' +
    'Kun va soat: ' + d.kun + ', ' + d.soat + '\n' +
    'Oila / Tashkilotchi: ' + d.oila + '\n' +
    'Manzil: ' + d.manzil + '\n' +
    'Telefon: ' + d.telefon + '\n\n' +
    '30 daqiqa ichida bog‘laning.';
  try {
    var email = prop_('NOTIFY_EMAIL');
    if (email) MailApp.sendEmail(email, 'Yangi taklifnoma buyurtmasi', text);
  } catch (err) { console.error(err); }
  try {
    var token = prop_('TG_TOKEN'), chat = prop_('TG_CHAT_ID');
    if (token && chat) {
      UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
        method: 'post',
        payload: { chat_id: chat, text: text },
        muteHttpExceptions: true
      });
    }
  } catch (err) { console.error(err); }
}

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
