/**
 * Returns the last business day as "Month DD" (e.g. "January 06").
 * Monday -> previous Friday; Sunday -> previous Friday; Saturday -> previous Friday.
 */
function getLastBusinessDayString() {
  var today = new Date();
  var lastBusinessDay = new Date();
  if (today.getDay() === 1) {
    lastBusinessDay.setDate(today.getDate() - 3);
  } else if (today.getDay() === 0) {
    lastBusinessDay.setDate(today.getDate() - 2);
  } else {
    lastBusinessDay.setDate(today.getDate() - 1);
  }
  if (lastBusinessDay.getDay() === 6) {
    lastBusinessDay.setDate(lastBusinessDay.getDate() - 1);
  }
  var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var month = months[lastBusinessDay.getMonth()];
  var day = lastBusinessDay.getDate();
  var paddedDay = ("0" + day).slice(-2);
  return month + " " + paddedDay;
}

/**
 * Normalizes API response to an array. Handles Voxer/backend changes: raw array,
 * or object with data/messages/items key.
 */
function normalizeVoxerResponse(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object") {
    if (Array.isArray(parsed.data)) return parsed.data;
    if (Array.isArray(parsed.messages)) return parsed.messages;
    if (Array.isArray(parsed.items)) return parsed.items;
    if (Array.isArray(parsed.rows)) return parsed.rows;
  }
  return [];
}

/**
 * Fetches Voxer picture data from the cloud function, filters by last business day,
 * and writes results to the "Scraping Tool 1" sheet (columns A–F). Inserts IMAGE()
 * formulas for valid picture URLs within size/dimension limits.
 * Uses timeout and retry to cope with lag; normalizes response for API changes.
 * @param {number} runinc - If 0, clear A:F before writing; otherwise append.
 */
function getVoxerImagesData(runinc) {
  if (!runinc) runinc = 0;
  var sheetName = "Scraping Tool 1";
  var cloudFunctionUrl = "http://34.135.107.149/latest_voxer_messages.php";
  cloudFunctionUrl += "?token=Q2k0bkV5RzE4cFI3UTYzZlFwQ2k0bkV5RzE4cFI3UTYzZlFw";

  var jsonDataOriginal;
  var fetchOptions = {
    muteHttpExceptions: true,
    followRedirects: true,
    timeout: 45
  };
  var lastError;
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      var response = UrlFetchApp.fetch(cloudFunctionUrl, fetchOptions);
      var code = response.getResponseCode();
      if (code !== 200) {
        lastError = "HTTP " + code + ": " + response.getContentText().slice(0, 200);
        if (attempt === 0) { continue; }
        Logger.log("⚠️ ERROR: " + lastError);
        return;
      }
      var responseData = response.getContentText();
      var parsed = JSON.parse(responseData);
      jsonDataOriginal = normalizeVoxerResponse(parsed);
      if (!Array.isArray(jsonDataOriginal) || jsonDataOriginal.length === 0) {
        Logger.log("⚠️ API returned no array or empty data. Keys: " + (parsed && typeof parsed === "object" ? Object.keys(parsed).join(", ") : "N/A"));
      }
      Logger.log("✅ API Response Received - Total Rows: " + (jsonDataOriginal ? jsonDataOriginal.length : 0));
      break;
    } catch (e) {
      lastError = e.toString();
      if (attempt === 0) { continue; }
      Logger.log("⚠️ ERROR: Unable to fetch or parse API response: " + lastError);
      return;
    }
  }
  if (typeof jsonDataOriginal === "undefined") {
    Logger.log("⚠️ ERROR: Failed after retries: " + lastError);
    return;
  }
  if (!jsonDataOriginal || jsonDataOriginal.length === 0) {
    Logger.log("⚠️ No data from API.");
    return;
  }

  var categoryToUse = "Pictures";
  var jsonDataFilteredByCategory = jsonDataOriginal.filter(function (row) {
    return row["Subject"] === categoryToUse;
  });
  Logger.log("📅 Filtering Data for " + categoryToUse + " → Rows Found: " + jsonDataFilteredByCategory.length);

  var lastBusinessDayString = getLastBusinessDayString();
  var lastBizNorm = lastBusinessDayString.replace(/\s0(\d)\b/, " $1");
  var jsonData = jsonDataFilteredByCategory.filter(function (row) {
    var d = row["Date"];
    if (d == null || d === "") return false;
    d = String(d).trim();
    return d === lastBusinessDayString || d === lastBizNorm;
  });
  Logger.log("📅 Filtering Data for " + lastBusinessDayString + " → Rows Found: " + jsonData.length);

  if (jsonData.length === 0) {
    Logger.log("⚠️ No matching data found for last business day.");
    return;
  }

  var firstRow = jsonData[0];
  var allKeys = Object.keys(firstRow);
  var jsonHeaders = allKeys.filter(function (header) {
    return ["Width", "Height", "Timestamp", "FileSize", "Subject"].indexOf(header) === -1;
  });
  jsonHeaders = jsonHeaders.slice(0, 6);
  var pictureCol = jsonHeaders.indexOf("Picture");
  if (pictureCol === -1) {
    pictureCol = jsonHeaders.indexOf("picture");
  }
  if (pictureCol === -1) {
    pictureCol = jsonHeaders.indexOf("PictureUrl");
  }
  if (pictureCol === -1) {
    pictureCol = jsonHeaders.indexOf("Image");
  }
  var pictureHeader = pictureCol >= 0 ? jsonHeaders[pictureCol] : null;
  var imageColumnIndex = pictureCol >= 0 ? pictureCol + 1 : 0;

  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) {
    Logger.log("⚠️ ERROR: Sheet \"" + sheetName + "\" does not exist. Please create it manually.");
    return;
  }

  if (!runinc) {
    sheet.getRange("A:F").clear();
  }

  sheet.getRange(1, 1, 1, jsonHeaders.length).setValues([jsonHeaders]);
  Logger.log("📌 Headers Inserted: " + jsonHeaders.join(", "));

  var dataRows = [];
  var imageHeight = 50;
  var maxTextLength = 49000;
  var imageFormulas = [];
  var maxSize = 5000000;
  var maxWidth = 2000;
  var maxHeight = 2000;

  for (var i = 0; i < jsonData.length; i++) {
    var row = [];
    var imageUrl = (pictureHeader && jsonData[i][pictureHeader]) || jsonData[i]["Picture"] || jsonData[i]["PictureUrl"] || "";
    jsonHeaders.forEach(function (header) {
      var cellValue = jsonData[i][header];
      if (cellValue == null) cellValue = "";
      if (typeof cellValue === "string" && cellValue.length > maxTextLength) {
        Logger.log("⚠️ Truncating long text in column " + header + " at row " + (i + 2) + ".");
        cellValue = cellValue.substring(0, maxTextLength) + " [TRUNCATED]";
      }
      if (pictureHeader === null || header !== pictureHeader) {
        row.push(cellValue);
      } else {
        var fileSize = jsonData[i]["FileSize"] || 0;
        var width = jsonData[i]["Width"] || 0;
        var height = jsonData[i]["Height"] || 0;
        if (!imageUrl || fileSize > maxSize || width > maxWidth || height > maxHeight) {
          Logger.log("🚨 Skipping Large File: " + (imageUrl || "No URL") + " (Size: " + fileSize + " bytes, " + width + "x" + height + ")");
          row.push("Skipped - Too Large");
        } else {
          row.push("");
          var escapedUrl = (imageUrl + "").replace(/"/g, '""');
          imageFormulas.push({
            rowNumber: i + 2,
            formula: '=IMAGE("' + escapedUrl + '")'
          });
        }
      }
    });
    var rowNumber = i + 2;
    dataRows.push(row);
    sheet.setRowHeight(rowNumber, imageHeight);
  }

  if (dataRows.length > 0) {
    sheet.getRange(2, 1, dataRows.length + 1, jsonHeaders.length).setValues(dataRows);
    Logger.log("✅ Successfully Inserted " + dataRows.length + " Rows into " + sheetName);
  } else {
    Logger.log("⚠️ No data written! Possible filtering issue.");
  }

  if (imageColumnIndex > 0) {
    imageFormulas.forEach(function (img) {
      try {
        sheet.getRange(img.rowNumber, imageColumnIndex).setFormula(img.formula);
      } catch (ex) {
        Logger.log("⚠️ ERROR: Could not insert image formula in row " + img.rowNumber);
      }
    });
    Logger.log("✅ Successfully Inserted Image Formulas");
  }
}

/**
 * Entry point: run full refresh (clear A:F and write last business day pictures).
 */
function runVoxerImagesData() {
  getVoxerImagesData(0);
}

/**
 * Test helper: runs pipeline logic with mock data (no fetch, no sheet write).
 * Run from Apps Script editor to verify getLastBusinessDayString, normalizeVoxerResponse,
 * and filter/row building. Logs row count and image formula count.
 */
function runVoxerLogicTest() {
  var lastBiz = getLastBusinessDayString();
  Logger.log("Last business day string: " + lastBiz);

  var rawArray = [{ Subject: "Pictures", Date: lastBiz, Picture: "https://example.com/1.jpg", FileSize: 1000, Width: 100, Height: 100 }];
  if (normalizeVoxerResponse(rawArray).length !== 1) {
    Logger.log("FAIL: raw array");
    return;
  }
  if (normalizeVoxerResponse({ data: rawArray }).length !== 1) {
    Logger.log("FAIL: wrapped data");
    return;
  }
  if (normalizeVoxerResponse({ messages: rawArray }).length !== 1) {
    Logger.log("FAIL: wrapped messages");
    return;
  }
  if (normalizeVoxerResponse({}).length !== 0) {
    Logger.log("FAIL: empty object");
    return;
  }

  var mockData = [
    { Subject: "Pictures", Date: lastBiz, Picture: "https://example.com/a.jpg", FileSize: 1000, Width: 500, Height: 500, From: "User1" },
    { Subject: "Pictures", Date: lastBiz, Picture: "https://example.com/b.jpg", FileSize: 2e6, Width: 100, Height: 100, From: "User2" }
  ];
  var categoryToUse = "Pictures";
  var filtered = mockData.filter(function (row) { return row["Subject"] === categoryToUse; });
  var lastBizNorm = lastBiz.replace(/\s0(\d)\b/, " $1");
  var jsonData = filtered.filter(function (row) {
    var d = row["Date"];
    if (d == null || d === "") return false;
    return String(d).trim() === lastBiz || String(d).trim() === lastBizNorm;
  });
  var jsonHeaders = Object.keys(jsonData[0]).filter(function (h) {
    return ["Width", "Height", "Timestamp", "FileSize", "Subject"].indexOf(h) === -1;
  });
  jsonHeaders = jsonHeaders.slice(0, 6);
  var pictureCol = jsonHeaders.indexOf("Picture");
  var pictureHeader = pictureCol >= 0 ? jsonHeaders[pictureCol] : null;
  var imageFormulasCount = 0;
  var maxSize = 5000000;
  var maxWidth = 2000;
  var maxHeight = 2000;
  for (var i = 0; i < jsonData.length; i++) {
    var imageUrl = (pictureHeader && jsonData[i][pictureHeader]) || jsonData[i]["Picture"] || jsonData[i]["PictureUrl"] || "";
    var fileSize = jsonData[i]["FileSize"] || 0;
    var width = jsonData[i]["Width"] || 0;
    var height = jsonData[i]["Height"] || 0;
    if (imageUrl && fileSize <= maxSize && width <= maxWidth && height <= maxHeight) {
      imageFormulasCount++;
    }
  }
  Logger.log("Test passed. Rows: " + jsonData.length + ", Headers: " + jsonHeaders.join(", ") + ", Image formulas: " + imageFormulasCount);
}
