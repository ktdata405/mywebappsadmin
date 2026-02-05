// Google Apps Script Code
// Copy and paste this entire code into your Google Apps Script editor

// --- Configuration ---
const SHEET_USER_TABLE = "UserTable";
const SHEET_FEATURES_MGMT = "Users and Features management";

// Feature Columns in order (excluding User Name)
const FEATURE_COLUMNS = [
  "Authentication", "Denominations", "Cashew", "MSI", "Rent Details", "Debts", 
  "Calculators", "Land Cal", "Govt Schemes Cal", "Village Model Cal", 
  "Float and Flat Cal", "Dashboard", "Dashboard_DenominationsReports", 
  "Dashboard_CashewReports", "Dashboard_MSIReports", "Dashboard_RentReports", 
  "Dashboard_DebitReports"
];

// --- Main Entry Points ---

function doGet(e) {
  const action = e.parameter.action;
  
  if (action === "getAllData") {
    return getAllData();
  }
  
  return ContentService.createTextOutput(JSON.stringify({
    status: "error",
    message: "Invalid action"
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    // The data is sent as a string, so we need to parse it.
    const data = JSON.parse(e.postData.contents);
    const action = data.action;
    
    let result;
    
    switch (action) {
      case "addUser":
        result = addUser(data);
        break;
      case "updateUser":
        result = updateUser(data);
        break;
      case "updateStatus":
        result = updateStatus(data);
        break;
      case "deleteUser":
        result = deleteUser(data);
        break;
      default:
        result = { status: "error", message: "Unknown action" };
    }
    
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    // Log the error for debugging
    console.error("doPost Error: " + error.toString());
    console.error("Post Data: " + e.postData.contents);
    
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: "An error occurred on the server: " + error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}


/**
 * Helper function to find a row in the features sheet and update it,
 * or append a new row if it doesn't exist.
 */
function _updateOrAddFeatures(featureSheet, userName, featuresString) {
  const featureRows = featureSheet.getDataRange().getValues();
  const selectedFeatures = featuresString ? featuresString.split(',') : [];
  let featureRowFound = false;

  // Start from 1 to skip header row
  for (let i = 1; i < featureRows.length; i++) {
    if (featureRows[i][0] == userName) { // Match User Name in column A
      const rowIndex = i + 1;
      
      const values = [];
      FEATURE_COLUMNS.forEach(feat => {
        values.push(selectedFeatures.includes(feat));
      });
      
      // Update the feature columns for that row
      featureSheet.getRange(rowIndex, 2, 1, values.length).setValues([values]);
      featureRowFound = true;
      break; 
    }
  }

  // If after checking all rows, no user was found, append a new row.
  if (!featureRowFound) {
    const newFeatureRow = [userName];
    FEATURE_COLUMNS.forEach(feat => {
      newFeatureRow.push(selectedFeatures.includes(feat));
    });
    featureSheet.appendRow(newFeatureRow);
  }
}


// --- Core Functions ---

function getAllData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. Read UserTable
  const userSheet = ss.getSheetByName(SHEET_USER_TABLE);
  if (!userSheet) return errorResponse("Sheet '" + SHEET_USER_TABLE + "' not found");
  
  const userData = userSheet.getDataRange().getValues();
  // Headers: User Code, First Name, Last Name, User Name, Email Id, PIN, Is Active, Is All Access
  
  // 2. Read Features Management
  const featureSheet = ss.getSheetByName(SHEET_FEATURES_MGMT);
  if (!featureSheet) return errorResponse("Sheet '" + SHEET_FEATURES_MGMT + "' not found");
  
  const featureData = featureSheet.getDataRange().getValues();
  // Headers: User Name, Authentication, ... (Features)
  
  // Map features by User Name for easy lookup
  const featuresMap = {};
  // Skip header (row 0)
  for (let i = 1; i < featureData.length; i++) {
    const row = featureData[i];
    const uName = row[0]; // User Name
    if (!uName) continue;
    
    const userFeatures = [];
    // Iterate through feature columns
    for (let j = 0; j < FEATURE_COLUMNS.length; j++) {
      const cellVal = row[j + 1]; // +1 to offset for User Name column
      if (cellVal === true || cellVal === "TRUE" || cellVal === "Yes") {
        userFeatures.push(FEATURE_COLUMNS[j]);
      }
    }
    featuresMap[uName] = userFeatures;
  }
  
  const users = [];
  // Skip header (row 0)
  for (let i = 1; i < userData.length; i++) {
    const row = userData[i];
    if (!row[0]) continue; // No User Code
    
    const userName = row[3]; // User Name column
    const isActive = (row[6] === true || row[6] === "TRUE" || row[6] === "Active");
    
    users.push({
      id: row[0], // User Code
      firstName: row[1],
      lastName: row[2],
      userName: userName,
      email: row[4],
      pin: row[5],
      status: isActive ? "Active" : "Inactive",
      isAllAccess: row[7],
      features: featuresMap[userName] || [], // Get features from map
      lastActive: "N/A" // Not in schema
    });
  }
  
  return ContentService.createTextOutput(JSON.stringify({
    status: "success",
    users: users,
    features: FEATURE_COLUMNS
  })).setMimeType(ContentService.MimeType.JSON);
}

function addUser(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const userSheet = ss.getSheetByName(SHEET_USER_TABLE);
  const featureSheet = ss.getSheetByName(SHEET_FEATURES_MGMT);
  
  // 1. Generate User Code (Auto Increment)
  const lastRow = userSheet.getLastRow();
  let newCode = 1001; // Default start
  if (lastRow > 1) {
    const lastCode = userSheet.getRange(lastRow, 1).getValue();
    if (!isNaN(lastCode) && lastCode) newCode = Number(lastCode) + 1;
  }
  
  // Split Name
  const fullName = data.name || "";
  const nameParts = fullName.split(" ");
  const firstName = nameParts[0];
  const lastName = nameParts.slice(1).join(" ") || "";
  
  // Use provided username if available, otherwise generate one
  let userName = data.userName;
  if (!userName) {
      userName = (firstName + newCode).replace(/\s/g, "").toLowerCase();
  }
  
  // Use provided PIN if available, otherwise default
  const pin = data.pin || "1234"; 
  
  // 2. Add to UserTable
  userSheet.appendRow([
    newCode,
    firstName,
    lastName,
    userName,
    data.email,
    pin,
    true, // Is Active
    false     // Is All Access
  ]);
  
  // 3. Add or Update Features Management using the helper
  _updateOrAddFeatures(featureSheet, userName, data.features);
  
  return { status: "success", id: newCode };
}

function updateUser(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const userSheet = ss.getSheetByName(SHEET_USER_TABLE);
  const featureSheet = ss.getSheetByName(SHEET_FEATURES_MGMT);
  
  let userName = "";
  
  // 1. Update UserTable
  const userRows = userSheet.getDataRange().getValues();
  let userFound = false;
  
  for (let i = 1; i < userRows.length; i++) {
    if (userRows[i][0] == data.id) { // Match User Code
      const rowIndex = i + 1;
      
      const fullName = data.name || "";
      const nameParts = fullName.split(" ");
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(" ") || "";
      
      // Update Name, Email, PIN
      userSheet.getRange(rowIndex, 2).setValue(firstName);
      userSheet.getRange(rowIndex, 3).setValue(lastName);
      userSheet.getRange(rowIndex, 5).setValue(data.email);
      if (data.pin) {
          userSheet.getRange(rowIndex, 6).setValue(data.pin);
      }
      
      userName = userRows[i][3]; // Get User Name to update features
      userFound = true;
      break;
    }
  }
  
  if (!userFound) return { status: "error", message: "User not found" };
  
  // 2. Update Features Management using the helper
  _updateOrAddFeatures(featureSheet, userName, data.features);
  
  return { status: "success" };
}

function updateStatus(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const userSheet = ss.getSheetByName(SHEET_USER_TABLE);
  const rows = userSheet.getDataRange().getValues();
  
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] == data.id) {
      const rowIndex = i + 1;
      const isActive = (data.status === "Active");
      userSheet.getRange(rowIndex, 7).setValue(isActive);
      return { status: "success" };
    }
  }
  return { status: "error", message: "User not found" };
}

function deleteUser(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const userSheet = ss.getSheetByName(SHEET_USER_TABLE);
  const featureSheet = ss.getSheetByName(SHEET_FEATURES_MGMT);
  
  let userName = "";
  
  // 1. Delete from UserTable
  const userRows = userSheet.getDataRange().getValues();
  for (let i = 1; i < userRows.length; i++) {
    if (userRows[i][0] == data.id) {
      userName = userRows[i][3]; // Get User Name
      userSheet.deleteRow(i + 1);
      break;
    }
  }
  
  if (!userName) return { status: "error", message: "User not found" };
  
  // 2. Delete from Features Management
  const featureRows = featureSheet.getDataRange().getValues();
  for (let i = 1; i < featureRows.length; i++) {
    if (featureRows[i][0] == userName) {
      featureSheet.deleteRow(i + 1);
      break;
    }
  }
  
  return { status: "success" };
}

function errorResponse(msg) {
  return ContentService.createTextOutput(JSON.stringify({
    status: "error",
    message: msg
  })).setMimeType(ContentService.MimeType.JSON);
}

// --- Setup Helper ---
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // Setup UserTable
  let uSheet = ss.getSheetByName(SHEET_USER_TABLE);
  if (!uSheet) {
    uSheet = ss.insertSheet(SHEET_USER_TABLE);
    uSheet.appendRow(["User Code", "First Name", "Last Name", "User Name", "Email Id", "PIN", "Is Active", "Is All Access"]);
    uSheet.setFrozenRows(1);
  }
  
  // Setup Features Management
  let fSheet = ss.getSheetByName(SHEET_FEATURES_MGMT);
  if (!fSheet) {
    fSheet = ss.insertSheet(SHEET_FEATURES_MGMT);
    const headers = ["User Name", ...FEATURE_COLUMNS];
    fSheet.appendRow(headers);
    fSheet.setFrozenRows(1);
  }
}