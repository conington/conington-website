/**
 * CONington 2027 Promenade vendor applications.
 *
 * Apps Script web app. Vercel posts the application here. This script appends
 * a row, saves photos in Drive, emails the reviewers, and emails the applicant.
 * It does not charge anyone.
 *
 * SETUP
 * -----
 * Shaun's walkthrough is scripts/promenade-apps-script-SETUP.md.
 * She only pastes this file, sets SCRIPT_SECRET, deploys, and sends back the
 * /exec URL. Do not put the secret in this file.
 *
 * Parent folder (Shaun's "CONington 2027" Drive folder):
 *   https://drive.google.com/drive/folders/1vKHyafgrVxqByTx3TYr6qLlKJD3mWnZP
 *   Parent folder id: 1vKHyafgrVxqByTx3TYr6qLlKJD3mWnZP
 *
 * The sheet and photos folder already exist in that parent folder. Their ids
 * are the constants SHEET_ID and PHOTOS_FOLDER_ID below.
 *   Sheet: Promenade Vendor Applications 2027
 *   Sheet id: 10zDbdQ1SU_mIKqoKydeP9KoIa0OT4y3QI2_Qq5NEUjU
 *   Photos folder: Promenade Vendor Photos
 *   Photos folder id: 1ZusB8geMPphmD0YgJVgS4of2s_ZJ4DAJ
 *
 * A request may send sheetId and photosFolderId. Script properties SHEET_ID
 * and PHOTOS_FOLDER_ID override the constants when set. The secret is only
 * Script property SCRIPT_SECRET. Script property REVIEW_TO lists the reviewers
 * who get each application; without it, only Shaun does.
 *
 * Row 1 must be this header (column A through U). If row 1 is empty, the first
 * submission writes it. If it does not match, the script refuses to append.
 *
 * Status	First Name	Last Name	E-mail	Business name	Phone number	What you sell	Website	Facebook	Instagram	Other social link	Logo	Product photo 1	Product photo 2	Product photo 3	Vendor agreement	Promotion	Spots	Extra vendor badge	Submitted (Eastern)	Photo links
 *
 * Column A (Status) is left blank. The Extra vendor badge column stays in this
 * header so existing rows do not shift; each new row writes it as an empty
 * string. Up to 4 photos. Each file must be 1 MB or smaller after the website
 * shrinks it.
 *
 * Photo files are named Business-Name_YYYY-MM-DD_n.ext using a hyphen slug of
 * the business name, the Eastern date, and n starting at 1 for that submission.
 */

var HEADERS = [
  "Status",
  "First Name",
  "Last Name",
  "E-mail",
  "Business name",
  "Phone number",
  "What you sell",
  "Website",
  "Facebook",
  "Instagram",
  "Other social link",
  "Logo",
  "Product photo 1",
  "Product photo 2",
  "Product photo 3",
  "Vendor agreement",
  "Promotion",
  "Spots",
  "Extra vendor badge",
  "Submitted (Eastern)",
  "Photo links",
];

// Reviewers. Set Script property REVIEW_TO (comma-separated) to add the rest of the
// review team, so their addresses stay out of this file.
var REVIEW_TO = "shaunsmith@conington.org";
var STAFF_REPLY = "shaunsmith@conington.org";
var SHEET_ID = "10zDbdQ1SU_mIKqoKydeP9KoIa0OT4y3QI2_Qq5NEUjU";
var PHOTOS_FOLDER_ID = "1ZusB8geMPphmD0YgJVgS4of2s_ZJ4DAJ";
var MAX_PHOTO_BYTES = 1024 * 1024;
var MAX_PHOTOS = 4;
var PHOTO_ORDER = ["logo", "productPhoto1", "productPhoto2", "productPhoto3"];
var PHOTO_MIME = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function doGet() {
  return json_({ ok: true, service: "promenade-vendor-application" });
}

function doPost(e) {
  var payload;
  try {
    payload = JSON.parse((e && e.postData && e.postData.contents) || "");
  } catch (err) {
    return json_({ ok: false, code: "sheet_failed" });
  }
  if (!payload || typeof payload !== "object") return json_({ ok: false, code: "sheet_failed" });

  var secret = prop_("SCRIPT_SECRET");
  if (!secret || !sameSecret_(payload.secret, secret)) {
    return json_({ ok: false, code: "unauthorized" });
  }

  var sheetId = text_(payload.sheetId) || prop_("SHEET_ID") || SHEET_ID;
  var folderId = text_(payload.photosFolderId) || prop_("PHOTOS_FOLDER_ID") || PHOTOS_FOLDER_ID;
  if (!sheetId || !folderId) return json_({ ok: false, code: "not_configured" });

  var application = payload.application || {};
  var checked = checkApplication_(application);
  if (!checked.ok) return json_({ ok: false, code: "sheet_failed" });

  var photos = payload.photos || [];
  if (!Array.isArray(photos) || photos.length > MAX_PHOTOS) {
    return json_({ ok: false, code: "sheet_failed" });
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ ok: false, code: "sheet_failed" });
  try {
    var sheet = openSheet_(sheetId);
    if (!sheet) return json_({ ok: false, code: "not_configured" });
    var headerResult = ensureHeader_(sheet);
    if (!headerResult) return json_({ ok: false, code: "header_mismatch" });

    var folder;
    try {
      folder = DriveApp.getFolderById(folderId);
    } catch (err) {
      return json_({ ok: false, code: "folder_unavailable" });
    }

    var saved = savePhotos_(folder, checked.businessName, photos);
    if (!saved.ok) return json_({ ok: false, code: saved.code });

    var submitted = Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd HH:mm:ss z");
    var row = [
      "",
      checked.firstName,
      checked.lastName,
      checked.email,
      checked.businessName,
      checked.phone,
      checked.whatYouSell,
      checked.website,
      checked.facebook,
      checked.instagram,
      checked.otherSocial,
      saved.links.logo || "",
      saved.links.productPhoto1 || "",
      saved.links.productPhoto2 || "",
      saved.links.productPhoto3 || "",
      "Yes",
      checked.promotion,
      checked.spotsLabel,
      "", // Extra vendor badge: column stays, value is blank
      submitted,
      saved.joined,
    ];
    sheet.appendRow(row);

    try {
      sendMail_(checked, saved.joined, submitted);
    } catch (err) {
      return json_({ ok: false, code: "email_failed" });
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, code: "sheet_failed" });
  } finally {
    lock.releaseLock();
  }
}

function authorize() {
  MailApp.getRemainingDailyQuota();
  DriveApp.getRootFolder().getName();
  Logger.log("Promenade script authorized.");
}

function json_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function prop_(name) {
  return text_(PropertiesService.getScriptProperties().getProperty(name));
}

function text_(value) {
  return String(value == null ? "" : value).trim();
}

function oneLine_(value, max) {
  return text_(value).replace(/[\r\n]+/g, " ").substring(0, max);
}

function sameSecret_(given, expected) {
  var a = String(given || "");
  var b = String(expected || "");
  if (!a || !b || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function checkApplication_(application) {
  var firstName = oneLine_(application.firstName, 64);
  var lastName = oneLine_(application.lastName, 64);
  var email = oneLine_(application.email, 128).toLowerCase();
  var businessName = oneLine_(application.businessName, 120);
  var phone = oneLine_(application.phone, 40);
  var whatYouSell = String(application.whatYouSell || "").replace(/\r\n/g, "\n").trim();
  if (whatYouSell.length > 4000) whatYouSell = whatYouSell.substring(0, 4000);
  var website = oneLine_(application.website, 300);
  var facebook = oneLine_(application.facebook, 300);
  var instagram = oneLine_(application.instagram, 300);
  var otherSocial = oneLine_(application.otherSocial, 300);
  var spots = text_(application.spots);
  var promotion = text_(application.promotion) === "Yes" ? "Yes" : "No";
  if (!firstName || !lastName || !businessName || !phone || !whatYouSell) return { ok: false };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false };
  if (spots !== "1" && spots !== "2") return { ok: false };
  if (phone.replace(/\D/g, "").length < 7) return { ok: false };
  return {
    ok: true,
    firstName: firstName,
    lastName: lastName,
    email: email,
    businessName: businessName,
    phone: phone,
    whatYouSell: whatYouSell,
    website: website,
    facebook: facebook,
    instagram: instagram,
    otherSocial: otherSocial,
    promotion: promotion,
    spots: spots,
    spotsLabel: spots === "1"
      ? "Outdoor Vendor Booth (1 spot) - $180. Includes 2 vendor badges."
      : "Outdoor Vendor Booth (2 spots) - $360. Two 10x10 spots side by side. Includes 4 vendor badges.",
  };
}

function openSheet_(sheetId) {
  try {
    return SpreadsheetApp.openById(sheetId).getSheets()[0];
  } catch (err) {
    return null;
  }
}

function ensureHeader_(sheet) {
  var current = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  var empty = true;
  var matches = true;
  for (var i = 0; i < HEADERS.length; i++) {
    var cell = String(current[i] || "").trim();
    if (cell) empty = false;
    if (cell !== HEADERS[i]) matches = false;
  }
  if (empty) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
    return true;
  }
  return matches;
}

function savePhotos_(folder, businessName, photos) {
  var links = { logo: "", productPhoto1: "", productPhoto2: "", productPhoto3: "" };
  var dateStamp = Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd");
  var slug = slugBusiness_(businessName);
  var bySlot = {};
  for (var i = 0; i < photos.length; i++) bySlot[photos[i] && photos[i].slot] = photos[i];

  var n = 0;
  var joined = [];
  for (var s = 0; s < PHOTO_ORDER.length; s++) {
    var slot = PHOTO_ORDER[s];
    var photo = bySlot[slot];
    if (!photo) continue;
    var ext = PHOTO_MIME[photo.mimeType];
    if (!ext || !photo.base64) return { ok: false, code: "sheet_failed" };
    var bytes;
    try {
      bytes = Utilities.base64Decode(photo.base64);
    } catch (err) {
      return { ok: false, code: "sheet_failed" };
    }
    if (!bytes || bytes.length > MAX_PHOTO_BYTES) return { ok: false, code: "sheet_failed" };
    n++;
    var filename = uniqueName_(folder, slug + "_" + dateStamp + "_" + n + "." + ext);
    var file = folder.createFile(Utilities.newBlob(bytes, photo.mimeType, filename));
    file.setName(filename);
    links[slot] = file.getUrl();
    joined.push(file.getUrl());
  }
  return { ok: true, links: links, joined: joined.join("\n") };
}

function slugBusiness_(name) {
  var s = String(name || "").toLowerCase();
  s = s.replace(/&/g, " and ");
  s = s.replace(/[^a-z0-9]+/g, "-");
  s = s.replace(/^-+|-+$/g, "");
  if (!s) s = "vendor";
  return s.substring(0, 60);
}

function uniqueName_(folder, base) {
  var name = base;
  var n = 2;
  while (folder.getFilesByName(name).hasNext()) {
    var dot = base.lastIndexOf(".");
    name = base.substring(0, dot) + "-" + n + base.substring(dot);
    n++;
    if (n > 25) return base + "-" + new Date().getTime();
  }
  return name;
}

function sendMail_(application, photoLinks, submitted) {
  var lines = [
    "Promenade vendor application (not a payment).",
    "",
    "Submitted (Eastern): " + submitted,
    "First Name: " + application.firstName,
    "Last Name: " + application.lastName,
    "E-mail: " + application.email,
    "Business name: " + application.businessName,
    "Phone number: " + application.phone,
    "What you sell:",
    application.whatYouSell,
    "Website: " + (application.website || ""),
    "Facebook: " + (application.facebook || ""),
    "Instagram: " + (application.instagram || ""),
    "Other social link: " + (application.otherSocial || ""),
    "Vendor agreement: Yes",
    "Promotion: " + application.promotion,
    "Spots: " + application.spotsLabel,
    "Photo links:",
    photoLinks || "(none)",
    "",
    "Status in the sheet was left blank.",
  ];
  MailApp.sendEmail({
    to: prop_("REVIEW_TO") || REVIEW_TO,
    replyTo: application.email,
    name: "CONington",
    subject: oneLine_("Promenade vendor application: " + application.businessName, 180),
    body: lines.join("\n"),
  });
  MailApp.sendEmail({
    to: application.email,
    replyTo: STAFF_REPLY,
    name: "CONington",
    subject: "We got your CONington Promenade application",
    body: [
      "Hi " + application.firstName + ",",
      "",
      "We got your application for an outdoor Promenade vendor spot at CONington 2027.",
      "",
      "This is an application, not a purchase. Nothing is reserved yet. The CONington team will review and send an email with next steps.",
      "",
      "Business: " + application.businessName,
      "Spots: " + application.spotsLabel,
      "",
      "Questions: " + STAFF_REPLY,
    ].join("\n"),
  });
}
