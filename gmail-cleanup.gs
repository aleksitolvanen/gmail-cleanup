// Gmail Cleanup Script — Google Apps Script
// 1. Open https://script.google.com → New Project
// 2. Paste this entire file
// 3. Run `generateSenderReport` first to see who's flooding your inbox
// 4. Review the generated Google Sheet
// 5. Optionally run `applyActions` after filling in the Action column

const BATCH_SIZE = 500;

function extractEmail(from) {
  const match = from.match(/<([^>]+)>/);
  return match ? match[1].toLowerCase() : from.toLowerCase().trim();
}

function generateSenderReport() {
  const query = "in:inbox";
  const senderData = {}; // email -> { count, threadIds Set }
  let start = 0;

  while (true) {
    const threads = GmailApp.search(query, start, BATCH_SIZE);
    if (threads.length === 0) break;

    const allMessages = GmailApp.getMessagesForThreads(threads);
    for (let i = 0; i < threads.length; i++) {
      const threadId = threads[i].getId();
      for (const msg of allMessages[i]) {
        const email = extractEmail(msg.getFrom());
        if (!senderData[email]) {
          senderData[email] = { count: 0, threadIds: new Set() };
        }
        senderData[email].count++;
        senderData[email].threadIds.add(threadId);
      }
    }

    start += threads.length;
    Logger.log(`Processed ${start} threads so far...`);
  }

  const sorted = Object.entries(senderData).sort((a, b) => b[1].count - a[1].count);
  writeToSheet(sorted, start);
}

function findOrCreateSheet() {
  const files = DriveApp.getFilesByName("Gmail Sender Report");
  if (files.hasNext()) {
    return SpreadsheetApp.open(files.next());
  }
  return SpreadsheetApp.create("Gmail Sender Report");
}

function writeToSheet(sortedSenders, totalThreads) {
  const ss = findOrCreateSheet();
  let sheet = ss.getSheetByName("Senders");
  if (sheet) {
    const temp = ss.insertSheet("_temp");
    ss.deleteSheet(sheet);
    temp.setName("Senders");
    sheet = temp;
  } else {
    sheet = ss.insertSheet("Senders");
  }

  const rows = sortedSenders.map(([sender, data]) => {
    const threadIds = Array.from(data.threadIds);
    const filter = `in:inbox from:${sender}`;
    const gmailUrl = `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(filter)}`;
    return [sender, data.count, threadIds.length, "", filter, gmailUrl, threadIds.join(",")];
  });

  const header = [["Email", "Message Count", "Thread Count", "Action", "Gmail Filter", "Gmail Link", "Thread IDs"]];
  sheet.getRange(1, 1, 1, 7).setValues(header).setFontWeight("bold");
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, 7).setValues(rows);
  }

  const actionValidation = SpreadsheetApp.newDataValidation()
    .requireValueInList(["archive", "trash", "keep", "unsubscribe"])
    .setAllowInvalid(false)
    .build();

  if (rows.length > 0) {
    sheet.getRange(2, 4, rows.length, 1).setDataValidation(actionValidation);
  }

  sheet.setColumnWidth(1, 400);
  sheet.setColumnWidth(2, 120);
  sheet.setColumnWidth(3, 120);
  sheet.setColumnWidth(4, 120);
  sheet.setColumnWidth(5, 350);
  sheet.setColumnWidth(6, 350);
  sheet.hideColumns(7);
  sheet.autoResizeColumn(2);

  const url = ss.getUrl();
  Logger.log(`Done. ${totalThreads} threads, ${sortedSenders.length} unique senders.`);
  Logger.log(`Sheet: ${url}`);
}

function applyActions() {
  const ss = SpreadsheetApp.getActiveSpreadsheet() || findOrCreateSheet();
  if (!ss) {
    Logger.log("Could not find the Gmail Sender Report sheet.");
    return;
  }

  const sheet = ss.getSheetByName("Senders");
  const data = sheet.getDataRange().getValues();
  const toTrash = [];
  const toArchive = [];

  for (let i = 1; i < data.length; i++) {
    const action = (data[i][3] || "").toString().toLowerCase().trim();
    if (!action || action === "keep" || action === "unsubscribe") continue;

    const threadIds = (data[i][6] || "").toString().split(",").filter(id => id);
    if (action === "trash") toTrash.push(...threadIds);
    else if (action === "archive") toArchive.push(...threadIds);

    Logger.log(`${action}: ${data[i][0]} (${threadIds.length} threads)`);
  }

  const uniqueTrash = [...new Set(toTrash)];
  const uniqueArchive = [...new Set(toArchive)];
  Logger.log(`Fetching ${uniqueTrash.length} threads to trash, ${uniqueArchive.length} to archive...`);

  function processBatch(ids, actionFn) {
    let count = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100);
      const threads = batch.map(id => GmailApp.getThreadById(id)).filter(t => t !== null);
      if (threads.length > 0) {
        actionFn(threads);
        count += threads.length;
      }
    }
    return count;
  }

  const trashCount = processBatch(uniqueTrash, t => GmailApp.moveThreadsToTrash(t));
  const archiveCount = processBatch(uniqueArchive, t => GmailApp.moveThreadsToArchive(t));

  Logger.log(`Done. Trashed ${trashCount} threads, archived ${archiveCount} threads.`);
}

function bulkTrashBySender() {
  const SENDERS = [
    // "noreply@example.com",
    // "newsletter@spam.co",
  ];

  for (const sender of SENDERS) {
    let start = 0;
    while (true) {
      const threads = GmailApp.search(`from:${sender} in:inbox`, start, BATCH_SIZE);
      if (threads.length === 0) break;
      for (let j = 0; j < threads.length; j += 100) {
        GmailApp.moveThreadsToTrash(threads.slice(j, j + 100));
      }
      Logger.log(`Trashed ${threads.length} threads from ${sender}`);
      start += threads.length;
    }
  }
}
