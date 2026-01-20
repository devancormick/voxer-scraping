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
 * Fetches Voxer picture data from the cloud function, filters by last business day,
 * and writes results to the "Scraping Tool 1" sheet (columns A–F). Inserts IMAGE()
 * formulas for valid picture URLs within size/dimension limits.
 * @param {number} runinc - If 0, clear A:F before writing; otherwise append.
 */
function getVoxerImagesData(runinc) {
  if (!runinc) runinc = 0;
  var sheetName = "Scraping Tool 1";
  var cloudFunctionUrl = "http://34.135.107.149/latest_voxer_messages.php";
  cloudFunctionUrl += "?token=Q2k0bkV5RzE4cFI3UTYzZlFwQ2k0bkV5RzE4cFI3UTYzZlFw";

  var jsonDataOriginal;
  try {
    var response = UrlFetchApp.fetch(cloudFunctionUrl);
    var responseData = response.getContentText();
    jsonDataOriginal = JSON.parse(responseData);
    Logger.log("✅ API Response Received - Total Rows: " + jsonDataOriginal.length);
  } catch (e) {
    Logger.log("⚠️ ERROR: Unable to fetch or parse API response: " + e.toString());
    return;
  }

  var categoryToUse = "Pictures";
  var jsonDataFilteredByCategory = jsonDataOriginal.filter(function (row) {
    return row["Subject"] === categoryToUse;
  });
  Logger.log("📅 Filtering Data for " + categoryToUse + " → Rows Found: " + jsonDataFilteredByCategory.length);

  var lastBusinessDayString = getLastBusinessDayString();
  var jsonData = jsonDataFilteredByCategory.filter(function (row) {
    return row["Date"] === lastBusinessDayString;
  });
  Logger.log("📅 Filtering Data for " + lastBusinessDayString + " → Rows Found: " + jsonData.length);

  if (jsonData.length === 0) {
    Logger.log("⚠️ No matching data found for last business day.");
    return;
  }

  var jsonHeaders = Object.keys(jsonData[0]).filter(function (header) {
    return ["Width", "Height", "Timestamp", "FileSize", "Subject"].indexOf(header) === -1;
  });
  jsonHeaders = jsonHeaders.slice(0, 6);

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
  var imageColumnIndex = jsonHeaders.indexOf("Picture") + 1;
  var imageHeight = 50;
  var maxTextLength = 49000;
  var imageFormulas = [];
  var maxSize = 5000000;
  var maxWidth = 2000;
  var maxHeight = 2000;

  for (var i = 0; i < jsonData.length; i++) {
    var row = [];
    var imageUrl = jsonData[i]["Picture"] || "";
    jsonHeaders.forEach(function (header) {
      var cellValue = jsonData[i][header];
      if (typeof cellValue === "string" && cellValue.length > maxTextLength) {
        Logger.log("⚠️ Truncating long text in column " + header + " at row " + (i + 2) + ".");
        cellValue = cellValue.substring(0, maxTextLength) + " [TRUNCATED]";
      }
      if (header !== "Picture") {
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
          imageFormulas.push({
            rowNumber: i + 2,
            formula: '=IMAGE("' + imageUrl + '")'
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

  imageFormulas.forEach(function (img) {
    try {
      sheet.getRange(img.rowNumber, imageColumnIndex).setFormula(img.formula);
    } catch (ex) {
      Logger.log("⚠️ ERROR: Could not insert image formula in row " + img.rowNumber);
    }
  });
  Logger.log("✅ Successfully Inserted Image Formulas");
}

/**
 * Entry point: run full refresh (clear A:F and write last business day pictures).
 */
function runVoxerImagesData() {
  getVoxerImagesData(0);
}
