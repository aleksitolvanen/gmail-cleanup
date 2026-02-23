# Gmail Cleanup

Google Apps Script that scans your Gmail inbox, groups emails by sender address, and generates an interactive Google Sheet for bulk cleanup.

## Features

- Groups emails by extracted email address (strips display names)
- Generates a Google Sheet with sender counts, Gmail search filters, and direct links
- Bulk archive or trash emails per sender via dropdown actions
- Stores thread IDs for fast, precise action execution
- Safe to re-run — already-processed emails are skipped
- Reuses the same report sheet on each run (no duplicates)

## Setup

1. Go to [script.google.com](https://script.google.com) and create a new project
2. Replace the contents of `Code.gs` with the contents of `gmail-cleanup.gs`
3. Save the project

First run will request permissions for Gmail, Sheets, and Drive access.

## Usage

### 1. Generate the report

Select `generateSenderReport` from the function dropdown and click **Run**.

This scans your inbox and creates (or overwrites) a Google Sheet called **"Gmail Sender Report"** with these columns:

| Column | Description |
|---|---|
| Email | Sender email address |
| Message Count | Total messages from this sender |
| Thread Count | Number of threads (conversations) |
| Action | Dropdown: `archive`, `trash`, `keep`, `unsubscribe` |
| Gmail Filter | Search query you can paste into Gmail |
| Gmail Link | Clickable link to view matching emails in Gmail |

### 2. Review and choose actions

Open the generated sheet. For each sender you want to clean up, select an action from the dropdown:

- **archive** — moves threads out of inbox (still searchable under All Mail)
- **trash** — moves to trash (auto-deleted after 30 days)
- **keep** — no action (same as leaving blank)
- **unsubscribe** — no action (marker for your reference)

Leave rows blank to skip them. You don't need to fill in every row.

### 3. Apply actions

Go back to the script editor, select `applyActions` from the dropdown, and click **Run**.

The script reads your choices from the sheet and processes them in batches. Safe to run multiple times — threads already archived/trashed won't be processed again.

### Quick bulk trash

For quick one-off cleanup without the sheet workflow, edit the `SENDERS` array in `bulkTrashBySender()` and run it directly:

```js
const SENDERS = [
  "noreply@example.com",
  "newsletter@spam.co",
];
```

## Limits

- Google Apps Script has a **6-minute execution limit**. For very large inboxes, the scan may time out. If this happens, change the query in `generateSenderReport` to something narrower like `"in:inbox older_than:6m"` to process in chunks.
- Gmail batch operations are limited to **100 threads per call** — the script handles this automatically.

## Customizing the scan scope

The default query is `"in:inbox"`. To scan more broadly, change the `query` variable in `generateSenderReport`:

- `"in:anywhere -in:trash -in:spam"` — all mail
- `"in:inbox older_than:1y"` — inbox emails older than 1 year
- `"in:inbox is:unread"` — unread inbox emails only
