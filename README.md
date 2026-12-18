# Channel Ledger

A local Manifest V3 extension for the open Discord web conversation. No build step, API keys, server, analytics, or account setup.

**Permission matters.** [Discord’s Terms](https://discord.com/terms) require written consent for scraping. Obtain it before using automated collection. Only archive conversations you are authorized to retain. Being able to view a channel alone does not establish consent.

## Use

1. In Chrome open `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select the project folder containing manifest.json. If using the release ZIP, extract it first.
2. Open a regular channel or DM URL on discord.com, ptb.discord.com or canary.discord.com. Avoid message permalinks, search results and side-panel threads. Save any work first. **Export reloads the tab** to observe the initial response.
3. Open Channel Ledger and click **Export**. Keep that tab visible, on the same channel and account. Let Discord load older messages. Close and reopen the popup to check unique stored messages, pages in this pass, flagged records and the latest status. Only one job runs at once.
4. **Stop** preserves committed pages. **Resume** reloads and walks from the latest view again, merging into the existing archive. This can repeat substantial scrolling. It avoids constructing authenticated cursor requests. After a crash or browser restart, reopen the same channel to resume. If a job hangs, stop and resume. Wait out any rate limit first.
5. Choose **JSON** and **HTML** separately for both files. Each button opens a local download tab. Stop first for matching snapshots. Store downloads outside this repository in a private, non-synced folder. **Delete local archive** clears the channel’s extension database entries after stopping. Downloads remain.

## Storage and formats

IndexedDB in the extension profile is the working archive. A compound key of channel ID and zero-padded message ID deduplicates and orders records without floating-point conversion. Each page and progress update commit atomically. New observations replace matching records. Missing records from earlier runs remain, including potentially deleted messages. Delete the archive before a fresh snapshot. Data is unencrypted and shared by accounts using the same Chrome profile. Use separate profiles for separate accounts. Uninstalling can erase local extension data.

Two standalone files avoid ZIP dependencies and allow partial exports without duplicating stored data. JSON includes run metadata, warnings, save time, limitations and a chronological messages array. Each row has a string ID, author ID, username and global display name where supplied, timestamp, plain text, attachment filenames and URLs, and missing-field notes. HTML includes offline filtering by visible text, date, author or ID. It escapes message content and loads no remote assets. Opening an attachment link makes an external request. Signed links may expire. Files, embeds, polls, reactions, stickers, formatting, edit history and separate threads are not reconstructed. Blank text can be legitimate. Large downloads require memory for a full snapshot and may hit browser limits. Disk quota failures can interrupt capture.

## Capture and coverage

Discord-only document-start scripts install dormant fetch and XMLHttpRequest wrappers. A popup click starts a tab-bound session. The page observer reads only matching channel message response data during capture, passing selected fields through a page event. The worker checks the tab, document, channel and message IDs. Page events are not tamper-proof. The extension never reads request options, authorization headers, cookies or account credentials, sends its own Discord requests, or uploads archives. Chrome storage holds transient session state. activeTab identifies the selected URL. No debugger or network interception permission is used.

[Get Channel Messages](https://docs.discord.com/developers/resources/message#get-channel-messages) returns newest first. Discord chooses the batch size and before cursor. The extension tracks the smallest ID, checks for skipped cursors and never treats a short page as proof of completion. Scrolling is paced at roughly 2.3 seconds per tick. On 429 it pauses scrolling for the JSON retry_after duration plus a margin (60 seconds fallback plus margin). Discord controls its own retries. Access errors stop the pass.

**Coverage is always unverified.** An empty response matching the oldest cursor suggests a possible beginning. Missing history permission can also yield an empty array. Discord may stop fetching without an empty page. **Top reached** means Discord displayed a recognized start banner above the first message. Check warnings for gaps. If the list stays at the top for about ten seconds without a recognized banner or loading indicator, the extension stops as partial. Localized banners or layout changes may prevent recognition. Thirty visible seconds without progress elsewhere, repeated pages, channel changes or errors leave a partial archive. Inspect the earliest and latest entries against Discord. Gaps, hidden or deleted messages, cached responses, first-page races, and unsupported request paths can go undetected. Discord UI or transport changes can break capture. A zero count is not evidence of an empty channel.

## Development

Run `node --test` with Node 22+ from the repository root. Tests use synthetic data and no Discord connection. To verify manually on an authorized test channel, compare known endpoints and IDs, stop mid-run, resume, inspect both formats, check filtering and delete the test archive. No live export is implied by the automated tests.

The repository on main contains the commit history. To publish later, create an empty GitHub repository, add it as origin and push main from this checkout. The ZIP is a source snapshot without Git history. Keep personal downloads out of version control.
