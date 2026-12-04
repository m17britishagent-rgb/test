
const { google } = require("googleapis");

module.exports = async (req, res) => {
  // Allow GET requests only
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  const username = req.query.username;

  if (!username) {
    return res.status(400).json({
      success: false,
      error: "Please provide a username",
      example: "/api?username=Example"
    });
  }

  try {
    // Connect to Google Sheets
    const credentials = JSON.parse(
      process.env.GOOGLE_SERVICE_ACCOUNT_JSON
    );

    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: [
        "https://www.googleapis.com/auth/spreadsheets.readonly"
      ]
    });

    const sheets = google.sheets({
      version: "v4",
      auth
    });

    const spreadsheetId = process.env.SPREADSHEET_ID;
    const sheetNames = (
      process.env.SHEET_NAMES || ""
    ).split(",").map(s => s.trim()).filter(Boolean);

    if (!spreadsheetId || sheetNames.length === 0) {
      throw new Error("Missing spreadsheet configuration");
    }

    const results = {};

    // Search each configured worksheet
    for (const sheetName of sheetNames) {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `'${sheetName.replace(/'/g, "''")}'!A:ZZ`
      });

      const rows = response.data.values || [];

      if (rows.length < 2) continue;

      const headers = rows[0];

      const usernameIndex = headers.findIndex(header =>
        /^(username|user|roblox username|roblox user)$/i
          .test(String(header).trim())
      );

      if (usernameIndex === -1) continue;

      const matches = rows.slice(1)
        .filter(row =>
          String(row[usernameIndex] || "")
            .trim().toLowerCase() === username.trim().toLowerCase()
        )
        .map(row => {
          const record = {};

          headers.forEach((header, index) => {
            record[header] = row[index] || "";
          });

          return record;
        });

      if (matches.length > 0) {
        results[sheetName] = matches;
      }
    }

    return res.status(200).json({
      success: true,
      username,
      found: Object.keys(results).length > 0,
      results
    });

  } catch (error) {
    console.error("Allied Customs API:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to retrieve information"
    });
  }
};
