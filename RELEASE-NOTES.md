# Chat App · Cursor Settings

**Shared release 2026.12.14-4** · Prepared locally for publication  
December 14, 2026 · 10:10:48 PM EST · 2026-12-15T03:10:48Z  
Shared assets `20261214-focus-4` · Mobile revision `2026121404`  
Windows **2.10.1** · Android **2026.12.07** (20261207) · Both unchanged

## What Changed

This shared release starts from the supplied 2026.12.14-3 archive.

- **Settings → Preferences → Interface → Curved UI on Cursor** sits directly below **Own Messages on Left**. It starts on. Turn it off for a flat workspace with the same moving background and cursor glow. The switch applies immediately and saves to your account.
- Curved panels have clearer letter edges with a little softness left in the perspective effect. The angles and motion timing are unchanged. Long Music playlists use the scroll position inside the list so the curve cannot hide or replace visible tracks.
- **Members → In Class With** includes matching schedules without accounts. Their names and avatars follow Schedules and profiles. They do not become members.

See [UI Controls](UI-CONTROLS.md) for individual actions, states and dismissal behavior, [Release Instructions](RELEASE-INSTRUCTIONS.md) for the upload sequence and [Validation](VALIDATION.md) for the test scope.

---

## Archived Releases

The following sections describe older packages. Use the current instructions above for this release.

# Chat App · Perspective

**Shared release 2026.12.14-3** · Prepared locally for publication  
December 14, 2026 · 09:41:40 PM EST · 2026-12-15T02:41:40Z  
Shared assets `20261214-perspective-3` · Mobile revision `2026121403`  
Windows **2.10.1** · Android **2026.12.07** (20261207) · Both unchanged

## What Changed

This shared release builds on the supplied 2026.12.14-2 ZIP. It keeps sign-in, saved backgrounds, DM Sans, profile banners and the current room layout.

- The signed-in workspace shifts perspective gently with the cursor. Home rows, buttons and borders move together. Navigation and member panels have a single edge. Touch layouts stay steady.
- Calendar lets the background show through the month grid, with **Sun** through **Sat** headings and distinct markers for today, reminders and attendance.
- **Settings → Preferences → Interface → Own Messages on Left** starts on. Turn it off for right-aligned messages and replies. The choice takes effect immediately and saves with the account. The gap below **Tab Presets** matches the other fields.
- On phones, the smaller message menu sits opposite the avatar, leaving the same text width on either side.
- The typing bar restores missing labels and presents the names and animation together. A change of room clears stale typing information.

See [UI Controls](UI-CONTROLS.md) for individual actions, states and dismissal behavior, [Release Instructions](RELEASE-INSTRUCTIONS.md) for the upload sequence and [Validation](VALIDATION.md) for the test scope.

---

## Archived Releases

The following sections describe older packages. Use the current instructions above for this release.

# Chat App · Depth

**Shared release 2026.12.14-2** · Prepared locally for publication  
December 14, 2026 · 09:04:45 PM EST · 2026-12-15T02:04:45Z  
Shared assets `20261214-depth-2` · Mobile revision `2026121402`  
Windows **2.10.1** · Android **2026.12.07** (20261207) · Both unchanged

## What Changed

This release starts from the original 2026.12.13-2 archive. It keeps the original interface, navigation, controls and blue highlights. Sign-in retains the original appearance. There is no room map or mountain scene in the workspace.

- A dark background with soft amber light and two layers of reflections moves gently with your pointer. Panel edges curve inward without moving text or click targets. The light settles when the pointer stops. The default scene uses locally bundled art. Touch screens use a stationary composition.
- Your own messages and replies align on the right. Other people’s messages stay on the left. Everyone uses the same username color. DM Sans, the newer default profile banner and the revised wording carry over.
- The phone's search field collapses to a magnifier to make room for the room name. Tap it for the usual search. Small-screen fixes cover Home, Settings and Notepad. Existing wallpaper, banner and avatar controls continue to use saved choices.
- The one-field HTML Hub rename stays anchored to its options button. Nested menus, voice preview, connection details and Music queue keep the parent task open when dismissed. See the control guide for the individual state changes.

**Scope.** This is a shared web update for browsers, Windows and Android. Native title bars, system prompts, OS notifications and game artwork stay unchanged. Windows and Android sources are identical to the original archive. No signing key is used.

See [UI Controls](UI-CONTROLS.md) for individual actions, states and dismissal behavior, [Release Instructions](RELEASE-INSTRUCTIONS.md) for the upload sequence and [Validation](VALIDATION.md) for the test scope.

---

## Archived Releases

The following sections describe older packages. Use the current instructions above for this release.

# Chat App 2026.12.13-2

**Shared web release · Prepared locally · Awaiting publication**

Built December 13, 2026 at 10:24:35 p.m. EST (2026-12-14T03:24:35Z) from the supplied `chat.zip`, version `2026.12.13-1`. Shared revision `20261213-chat-controls-2`, web and mobile revision `2026121302`. Windows stays at **2.10.1** and Android at **2026.12.07**.

- Saving or unsaving a sticker updates the button silently. Failures still appear.
- Choosing screen audio closes the list and keeps the source picker open.
- Leave Room, mentions, file cleanup retries and the generated password now use popups. Informational notices remain toasts.
- Ordinary message text uses regular weight. Headings, small text, bold and italic keep their formatting.
- Test Microphone uses the normal call popup controls for a three-second local recording and playback.
- Account photos, profile pictures, banners, room icons and Music artwork accept images the device can decode.

See [Publication Instructions](RELEASE-INSTRUCTIONS.md), [UI Changes](UI-CONTROLS.md) and [Validation](VALIDATION.md) for this release.

## What Changed on Desktop and Phone

### 1. Stickers

Open a sticker in a chat message. The existing save button beside the viewer’s X switches between **Save Sticker** and **Unsave Sticker** and reflects the saved state. It stays hidden for ordinary photos. In **Stickers**, right-click a saved sticker or press and hold it on a phone and choose **Unsave**. Successful changes leave any other notice in place. The viewer stays open until dismissed. A failed change still shows **Save Failed** with **Could Not Save Sticker**, or **Unsave Failed** with **Could Not Update Sticker Collection**.

### 2. Screen Audio

In an active call, open **Share Screen**, or use the arrow for **Change Shared Source** while presenting. On Windows hosts that support per-window playback, **Audio** is between the header and source tiles. It uses the same dropdown as the call’s device settings. A new share starts at **Off**. A change starts at the current audio mode.

Choose **Off**, **System Audio** or **Selected App Only**. Only the dropdown closes. The chosen value stays visible and the source tiles remain available. **Selected App Only** disables whole-screen tiles and keeps window tiles enabled. The other choices re-enable screens. Pick an enabled tile to start or switch the share. Closing without picking a tile leaves the existing stream alone.

The X is **Close Capture Menu**. Clicking or tapping outside closes the picker and clears any open list. Escape or Android Back closes the list first, then the picker. A stale source cannot be applied after the call changes. Camera sharing has no screen-audio field. Where the native window-audio bridge is absent, the existing **Share System Audio** checkbox and system or browser permission picker still apply, subject to device support.

### 3. Actions Moved Out of Toasts

- **Leave Room** — Right-click a joined room in **Rooms**, or press and hold its row on a phone, then choose **Leave**. The confirmation uses the same controls as **Clear Messages**, below the row or above it when space is tight. It shows the room name and, only for a call in that room, **You Will Also Leave the Call**. The red **Leave** button confirms. The X (**Close Leave Room**), outside tap, Escape or Android Back cancels without changing the current room, draft or call. Confirmation disables both buttons while processing. The account, membership and call state must still match. Only that room’s call is left. Leaving the visible room returns to Home. Success shows **Left Room** with the room name. Failure shows **Could Not Leave Room** inside the popup.
- **Mentions** — An incoming mention or unread mention summary opens a **Poll Votes**-style popup at the upper right, below any overlapping notice. It fits the phone viewport and waits behind an existing popup or dialog. Each row shows the sender or count, room and **View Message**, or **Open Room** for older entries without a message link. Selecting a row closes the popup and opens the destination. Unavailable messages can show **Message Unavailable**. Rooms drop out as you open or leave them. The popup closes when empty. Use the X (**Close Mentions**), an outside tap, Escape or Back to dismiss it. There is no countdown.
- **File Cleanup Failed** — Only an admin who has already deleted a room from the Admin Panel can see this retry. If files remain, a centered confirmation above the panel shows the room name and **Room Deleted. Some Files Remain.** The original room row is already gone. **Retry File Cleanup** retries only the remaining file work. Both buttons are disabled while it runs. **Files Deleted** confirms success. **Could Not Delete Remaining Files** stays inside the popup on failure. The X (**Close File Cleanup**), outside tap, Escape or Back returns to the panel. The action requires the same admin. An earlier deletion failure stays in **Delete Room** as **Could Not Delete Room**.
- **Account Created** — After successful account creation, the sign-in panel’s password and copy controls appear in a centered popup above sign-in. **Save This Password to Sign In** appears above the selectable password. **Copy** changes to **Copied** on success. If clipboard access fails, the text changes to **Select the Password and Copy It**. It stays open until the X (**Dismiss**), Escape or Android Back clears the displayed password and closes the popup.

Ordinary status messages remain dismissible toasts without action buttons.

### 4. Chat Message Text

Only the body of a chat message changes to regular weight (400). Usernames, composer, menus and other app text retain their styles. Start a line with `### Heading` or `-# Small Text`. Inline `**bold**`, `*italic*` and `***both***` keep their usual emphasis. The message parser and saved messages are unchanged.

### 5. Test Microphone

In a call preview, use the arrow immediately to the right of **Join Call**. It appears for an idle join and hides while joining, leaving, moving, already joined or showing **Move Call Here**. The popup opens beside the arrow and stays within the phone viewport. It reuses the **Poll Votes** header, body, footer, animation and close control, with the **Voice Message** microphone icon.

**Input Device** lists **Default** and detected microphones. **Record Sample** requests access on demand. It is disabled while waiting and while **Recording…** appears with the **Input Volume** meter. Recording stops after three seconds and releases the microphone. **Play Sample** switches to **Stop Playback** while playing. **Record Again** replaces the previous sample. Tests remain local and do not join a call or send a message.

Changing input clears the sample. Losing a selected microphone restores **Default**. The X (**Close Test Microphone**), outside tap, Escape or Back returns to the preview. Escape or Back first closes an open input list. Closing the preview or losing eligibility also releases the sample. The app defers a restart during recording or playback. Errors appear only as needed — **Microphone Access Denied**, **Microphone Unavailable**, **No Audio Recorded** or **Could Not Play Sample**.

### 6. Photo Pickers

Each existing **Choose** button opens the device’s image picker. These controls keep their existing permissions, crop preview, drag, zoom and reset behavior on desktop and phone.

| Screen | Where to choose an image | Finish |
| --- | --- | --- |
| Create Account | Expand **Add a Profile Picture (Optional)** beside the avatar editor | **Create Account** |
| Settings → Profile | Use **Choose** next to **Profile Picture** or under the **Banner** preview | Existing automatic save |
| Rooms | Use **Room Icon** below **Room Password** during creation, or **Edit → Icon** on a room you can edit | **Create** or **Save** |
| Music | Use the artwork block in **Create Playlist**, **Edit Playlist**, **Upload Audio** or **Edit Track** | **Create**, **Upload** or **Save**, with Music editing access |

The picker accepts `image/*`. PNG, JPEG, GIF and WebP retain their original bytes, including animation. Other formats the browser or WebView can decode are flattened to a still PNG for compatibility. Music may use WebP to fit its existing artwork limit. HEIC and TIFF support depends on the device’s decoder.

Where a form has a submit button, it waits for image decoding. A newer selection or reset supersedes an unfinished read. Canceling the picker keeps the preview. Invalid files leave the previous picture in place and show **Could Not Open Image**. Music keeps **Choose an Image Under 6 MB** for oversized artwork.

---

## Archived Releases

Earlier instructions and test results below apply to their original versions only.

# Chat App 2026.12.13-1 · File Transfers and HTML Hub

Prepared locally on December 13, 2026 at 9:45:29 p.m. EST (2026-12-14T02:45:29Z). Shared revision `20261213-file-transfers-1`, mobile revision `2026121301`. Existing Windows 2.10.1 and Android 2026.12.07 hosts remain in place. This release includes a storage Worker deployment and a shared web update. Neither has been published.

## What changed

- Chat and HTML Hub send the original bytes. The supplied version already used binary B2 storage for new files. The new client overlaps signing, hashing and upload, limits concurrent transfers across files and retries failed parts. The Worker provides eight part URLs at a time. A 2 GiB upload needs 31 additional signing requests for 256 parts under normal conditions. Older Workers can still sign one at a time.
- A pending card appears as soon as the room receives the upload record. A small still can arrive with it. A send finishes only after the storage receipt and the app's record are saved. The sender can then remove the local original. A progress reading alone is insufficient.
- The sender and receiver both read the stored object. Full downloads validate range boundaries, object consistency and byte count. With Web Crypto, new uploads also record a SHA-256 digest of ordered 8 MiB block hashes. A mismatch triggers one clean read before a failure. Legacy content retains its original reader. Streaming playback and partial text previews do not wait for a full-file hash.
- Room cards display a small raster still, where available. Opening a room does not start downloading every large original. Videos can stream on demand. Long plain text loads in sections as you scroll. A thumbnail never substitutes for a downloaded file.
- HTML Hub keeps the original encoded bytes. The viewer runs self-contained pages in a sandbox and reserves the new tab within the original click. Confirmed deletion hides the entry immediately. The shared deletion record survives interrupted storage cleanup so cleanup can resume.
- New uploads try B2 first. On eligible failures they can use the existing Cloudflare KV backup for files up to 100 MiB, then a configured private Firebase Storage bucket if KV is unavailable or the file exceeds its limit. Each successful object lives in one store. This is upload failover. There is no automatic second copy. Keep every used backend available for older files. If the only copy is missing or its provider blocks reads, a different provider cannot supply it.

---

## Earlier releases

The following historical entries describe previous builds. Use the current release instructions above or in RELEASE-INSTRUCTIONS.md.

# Shared 2026.12.08-2 · ExpressTURN Call Relay

Prepared December 8, 2026 at 7:57:14 p.m. EST (2026-12-09T00:57:14Z). Shared revision `20261208-expressturn-2`. Windows 2.10.1 and Android 2026.12.07 use the existing shared updater.

Calls now gather backup relay candidates from the supplied ExpressTURN account on `free.expressturn.com:3478` over UDP and TCP. The primary Metered TURN routes and STUN discovery through Metered, Cloudflare and Google stay available. WebRTC automatically selects a working route for each pair of participants. Users join and move calls using the existing controls.

Both UDP and TCP carried two-way audio through the public backup in relay-only Chrome tests. See [Validation](VALIDATION.md).

## Earlier Release

# Shared 2026.12.08-1 · Call Audio, Reactions and Emoji Favorites

Prepared December 08, 2026 at 7:50:00 PM EST (2026-12-09T00:50:00Z). Shared asset revision `20261208-calls-reactions-1`. Windows host `2.10.1` and Android host `2026.12.07` load these changes through the existing shared updater.

- Repaired the single-button **Move Call Here** layout and audio recovery on joining, foregrounding and network changes. Independent STUN servers can find a direct route even when Metered rejects allocations. An independent TURN service is supported for pairs that require a relay.
- Emoji and sticker reactions now update the existing message in place immediately on the acting device. The shared React picker includes searchable animated stickers, account-synced favorite emojis, and global emoji search.
- Music now follows the measured level of other call participants and eases back during silence.
- Signed-in UI copy now uses the semibold text treatment of the Output Device selector.

[Control behavior](UI-CONTROLS.md) · [Publication and relay setup](RELEASE-INSTRUCTIONS.md) · [Verification and limits](VALIDATION.md)

## Earlier Release

# Shared 2026.12.07-4 | Popup text selection

Built December 7 at 10:04:17 p.m. Eastern (2026-12-08T03:04:17Z). Windows 2.10.1 and Android 2026.12.07 use this shared update.

When a popup opens, its title, instructions, names, buttons, results and status text resist drag selection. This includes Clear Messages from a room's menu and the room toolbar's Pinned and Saved Messages, as well as composer popups such as Create Poll, Stickers and Voice Message. The rule applies on desktop and touch layouts. Editable fields retain normal caret placement, selection and editing. Existing actions, wording and dismissal controls are preserved.

Publish the extracted contents of chat.zip directly to the shared repository root. Upload the 23 loose files together and each complete top-level folder separately. No native release, backend deployment or admin edit is required.

Chrome checks at 1440 and 390 pixels dragged across the Clear Messages title and body, checked for an empty selection and exercised popup editing, dismissal and the Pinned/Saved empty states. Seven Windows migration-policy tests passed. No physical phone, native replacement or antivirus scan was used for this CSS release.

Upload audit counts: loose root 23, activities 21, activity-modules 9, android 19, assets 16, backend 8, call-modules 20, css 45, desktop 100, js 93, music 14, scripts 7, tests 98, tests-music 7, tests-release 63 and vendor 3.

## Earlier release

# Shared 2026.12.07-3 · Anchored confirmations and empty message lists

Built December 7, 2026 at 9:58:25 p.m. Eastern. Windows 2.10.1 and Android 2026.12.07 use the shared update.

- In a room's sidebar menu, Clear Messages opens against the selected room row. In the Admin Panel it opens against that room's Clear button. The popup asks which room's unpinned messages to clear. Only Clear confirms.
- Delete Room in the Admin Panel opens against the selected room's Delete button. Delete HTML File opens against the file's options button. Delete Sticker opens against its tile in the picker or its Delete button in the sticker viewer.
- These confirmations use the existing anchored editor placement on desktop and phone, fitting below or above the control with viewport margins. The background stays undimmed. X, an outside tap, Escape or Android Back dismisses the confirmation. The action is disabled during submission. An anchor disappearing closes the popup.
- In the room toolbar's Pinned and Saved Messages popup, the Pinned and Saved tabs now use the same paragraph spacing, typography and muted color for No Pinned Messages and No Saved Messages. Neither label can be selected by dragging.

Publish the contents of chat.zip directly to the shared repository root, including hidden root files and every complete folder. No Windows or Android release uploads, backend deploy or admin edit are required.

## Earlier release

# Shared 2026.12.07-2

Shared source built December 7, 2026 at 9:35:06 p.m. Eastern (2026-12-08T02:35:06Z). Asset revision `20261207-chat-corrections-2`, mobile revision `2026120702`. The supplied Windows host is 2.10.1. Android is 2026.12.07 (version code 20261207).

- The Add to Calendar and View Note links in a finished poll share the vote count’s text glow.
- Hovering an existing emoji reaction shows Reacted and the people who chose that emoji, including a single reactor.
- Saved Messages places each preview below its room name. Jump and Unsave form a compact right-hand column matching Pinned.
- Eastern Time in Set Timer stays unselected when dragged or double-clicked.
- The composer camera and its capture workflow have been removed.
- Back to My Place disappears when manual scrolling reaches the original reading position.
- Profile pictures show a display-name tooltip only when the person’s name is absent from that identity’s visible context.
- In shared Calendar Note cards and Calendar, selecting Decline displays an X. Selecting Accept displays a check.

See [UI changes](UI-CONTROLS.md) for controls, states and dismissal behavior.

## Previous release

# Six-Person Feature Guide release

Shared **2026.12.07-1**, Windows **2.10.1**, Android **2026.12.07** (version code **20261207**). Shared asset revision **20261207-feature-guide-1**, mobile revision **2026120701**. Build metadata recorded at **2026-12-08 01:16:18 UTC** (December 7 at 8:16:18 p.m. Eastern).

| Area | Changes |
| --- | --- |
| Existing interfaces · pp. 5–17 | Anchored HTML title, room name, password and timer editors. Explicit item deletion and unpinned-message confirmations. Single HTML upload percentage, sticker editor cleanup, shorter composer panels, consistent search and sign-in copy, playlist actions, Bopl controls. |
| Chat and media · pp. 18–25 | Room drafts, reactions, private Saved Messages, Recent Links conversation jump, voice clip trimming, camera attachment, attachment-specific replies and Back to My Place. |
| Calls · pp. 26–29 | Presenter-controlled pointers, a local microphone test, same-account voice-call transfer and Hide Screen. |
| Music and games · pp. 30–34 | Up Next, Jam requests, optional local Music volume reduction during speech, Merge Party checkpoints and swappable Bopl touch controls. |
| Plans and tools · pp. 35–38 | Overlapping schedule comparison, duration and bell timers, a calendar note from a winning poll and one-step Notepad recovery. |
| Windows · pp. 39–40 | A configurable global mute shortcut during a call and application-only audio for a selected supported window. |
| Android and supported installed web apps · pp. 41–42 | Opt-in alerts for a normally closed app with a configured provider, plus a share destination that stages incoming images or links in a joined room for review before sending. |
| Additional requested refinements | A narrow profile-picture hover ring, display-name tooltips, contextual field placeholders and frame-coalesced zoom up to 2,000% in the media and call viewers. |

[Screen-by-screen control descriptions](UI-CONTROLS.md) · [Publishing steps](RELEASE-INSTRUCTIONS.md) · [Test results and limits](VALIDATION.md)

## Prior release

# Shared web 2026.11.30-4 · Windows 2.10.0

- Mobile users keep the phone indicator. The status beside it reads Online, Idle, Do Not Disturb or Offline.
- A slow call join can complete after the previous 15-second deadline. The app reuses its room roster and gives each signaling step time to finish. Leave still cancels a pending join, and a stalled connection returns the controls for another attempt.
- Saving an edited screenshot preserves the source dimensions unless cropped. The editor keeps compact PNGs lossless, compresses JPEG and WebP attachments against the source size and sends only the flattened image. Detailed edits on small originals can add a few KiB.
- The Music Back button and Android Back return to the preceding Music screen. Opening a playlist from a user’s Music profile and pressing Back returns to that user. Closing Music clears its navigation history.
- Edit Name and Edit Icon each have one manager-only toggle labeled **Allow Others to Edit**. Saving a permission affects only its field.
- The entire sidebar call summary shows live connection details on hover, including its phone icon, text, timer and padding. The tooltip works with the menu open or closed. Clicking the status still opens the detailed connection report.

Packaged 2026-12-01T03:48:19Z. Shared asset revision `20261130-call-editor-navigation`. Mobile revision `2026113004`.

## Earlier release notes

---

# Windows 2.10.0 · Shared web 2026.11.30-3

- Owners can enable a one-time Windows download for EXEs below 2.10.0. The prompt waits for active work to finish and includes the installed version. Previously the shared app exempted 1.7.8 and many other older EXEs solely because they exposed an updater interface.
- From 2.10.0 onward, click the title-bar update icon to go directly to the latest signed Windows release. The running version appears in the title bar. An available update identifies the target version and shows download progress. Restarting from the same file opens the installed version.
- The release publisher checks the Windows file and product versions on the final portable before signing. The signed manifest identifies a specific full EXE. A successful update changes that file's Windows version on disk.
- The updated Admin Panel distinguishes the stable signed feed from the one-time EXE download. The minimum stays at 2.10.0 across future native releases.

## Previous release notes

---

# November 30 update · Shared web 2026.11.30-2 and Windows 2.0.9

- Attendance shows a tooltip only when the chosen response has voters. The heading, names and avatars open together. Your current response has a checkmark and a solid theme accent in Calendar and in chat.
- Deleting a calendar note, original audio or playlist changes its existing chat cards into disabled placeholders using the deleted-sticker style. Deleted notes lose their voting controls and stop contributing to the attendance badge. An audio removed from a playlist still plays from its library while the original exists.
- Pasted composer cards now use the file box's entrance and exit animations. Adding or removing a second item leaves the other box in place. Rapidly restoring a closing draft reopens its existing box.
- The Windows title bar is four pixels shorter. The title, update icon, window buttons, colors and actions retain their existing design.

---

# Shared web 2026.11.30-1, Windows 2.0.8 and Android 2026.11.30

- Drag rooms or use Move Up and Move Down below Leave. Each account's order syncs across its devices. Rooms without a saved position start in join order. Message activity leaves the order intact. Old room preferences are retired automatically. Pinned messages remain available.
- Room owners and Vinny can enable member editing of the icon and name independently. Both start disabled. The room menu reflects the current permissions, and saving a toggle works with the original name. Saving rechecks current room settings. The app uses the existing database identity model. The supplied repository contains no identity-bound RTDB rules for enforcing room roles outside the app.
- Room read progress advances for visible messages. HTML Hub titles use the in-app name editor. Weekly schedules stay accessible on No School days. Profile and member presence show a handset for the active phone, including Online, Do Not Disturb and Idle. Heartbeats renew a session without claiming input from another device.
- Attendance is optional on calendar notes and repeating occurrences. People can change their answer through the event day and inspect both lists afterward. The calendar badge tracks unseen requests. The day indicator tracks unanswered requests. The Windows taskbar combines unseen requests and unread messages. Month cells give the note text the space previously used for counts.
- Copy a calendar note, audio or playlist from its menu, then paste into a room draft. The composer accepts one note and one music item alongside text, a sticker, files and a poll. Shared note cards open the date and support attendance. Playlist cards open Music. Audio cards play the song. A sticker still sends immediately from an empty composer.
- Music mounts visible rows with a buffer and retains library entries when removed from a playlist. Jam reduces connection round trips and unlocks playback on the join gesture. Mobile playback and calls request the appropriate audio session and handle interruptions.
- Screen and camera senders target motion at 720p30. On Windows, ordinary captured frames reach WebRTC directly. Active drawings switch to the composited track. Android screen capture now follows a 30 fps cadence with bounded pending work. Actual delivery depends on sender, viewer and network.
- Windows loads its tray Music UI from the active shared revision. Artwork menus, the player and tooltips reuse the same shared modules. The host preloads the tray and uses a short opacity transition. Game recognition adds Zenless Zone Zero, Valheim, HELLDIVERS 2, Sekiro, the Subnautica games and other process signatures.

---

# November 24, 2026 · Shared web 2026.11.24-2 · Windows 2.0.7

- Windows keeps the uploaded wallpaper tint across the title bar and removes the thin line beneath it.
- A reply to a poll shows its question in the composer and the conversation. Previously sent replies recover the question when the original is available. The vote count uses the Music song-title glow on hover and keyboard focus.
- The video viewer uses the app's theme, speaker button and volume slider. Its playback-speed menu offers eight presets and a typed custom rate. Tap the speaker in the viewer, Music controller or Windows Music tray to mute at 0%. Tap again to restore the previous level, or raise the slider to unmute.
- On a focused mobile screen share, In Call With is aligned with the other controls. Tap it to see participants, tap again to dismiss it, or tap Viewers to switch lists.
- When sharing a screen with audio in the Windows app, viewers can hear external system playback, supported HTML Hub audio and files playing in chat or its media viewer. Call voices and Music stay on the sharer's side. Browser restrictions on protected media and foreign embedded players still apply.
- A room begins fetching its newest 50 messages immediately. Reopening a room can use its current account's verified recent messages while the live query catches up. Expensive rows render in batches. A continuous upward swipe requests one older page and keeps the message under your finger in place.
- Mobile drawer swipes can begin over room and member rows. Page switches avoid repeated cleanup and layout work. The Schedules account list stays available across visits and recovers from a canceled network subscription.

---

# November 24, 2026 · Shared web 2026.11.24-1 · Windows 2.0.6

- The Windows title bar follows the tint sampled from the uploaded background. Changing or removing the image updates the title bar and window controls. Existing installs receive this part through the native updater.
- Screen sharing avoids repainting stationary desktop content continuously. The calling code also reduces repeated presence work, handles backpressure in the Android frame bridge and coordinates track changes on source switches. Voice, screen audio, camera, the existing source picker and ICE configuration use the same user-facing controls.
- The Windows host now ships Electron 45.5.0, including Chromium 156.0.8078.109. Spotify credentials use Electron's asynchronous encrypted storage with support for existing saved credentials. The embedded shared bundle includes the small-window layout's Chat App logo.
- The shared client now uses Firebase Web SDK 13.4.0. Existing Realtime Database paths and the compatible browser API are retained. PDF and PowerPoint previews use updated renderers. The backend now targets Node.js 24 with Firebase Admin 14.5.1 and Functions 7.4.0.
- Built-in games load their document, script and stylesheet with the same release revision as the app. Three missing bytes in the Bopl tan ball artwork's JPEG quantization table were restored. The compressed picture data was preserved.
- Clipboard actions use one implementation across the app. Copy failures now report what happened and selection-based copying restores focus. A live renderer that schedules itself yields to the next frame. Calendar cleanup aborts unchanged transactions and recurring notes skip directly between matching weekdays.

---

# Shared web 2026.11.21-7

The HTML activity menu now says **Download**. It saves the selected activity as an HTML file.

# Shared web 2026.11.21-6

Icon editors, artwork menus and file previews use Download and Copy Address where applicable. Room menus retain Download Icon and Copy Icon Address. Clear opens the existing message-removal confirmation. Sound settings, sticker creation and other single-purpose controls use shorter verbs.

# Shared web 2026.11.21-5

- The installed Android app can receive Music through its existing shared updater. Open the navigation drawer and tap the music note beside Settings.
- Dragging the Music playhead previews the selected time immediately. Releasing it performs one seek. If the destination audio is still downloading, the player silences the old position until the new one can play.
- Mobile chat keeps the reader's position while older messages load. Changing direction during a swipe or continuing to scroll after a pause works without snapping back.
- Room messages use available profile pictures on first paint. The members list reuses a recently visited room's index and fills in new members as their identities arrive. A short class name with no classmates has no tooltip. A clipped name expands on hover, classmates appear beside a group icon, and the overflow list always identifies hidden classes.
- The profile preview in Settings follows playback as songs change. Background controls use title case, and the image preview supports drag and arrow-key positioning without a caption. Password, Spotify and other clearly labeled settings use shorter action names.
- Vinny can edit another person's room message from its actions menu. The message keeps its author, original timestamp and reactions. In the mobile Update Log editor, Return inserts a new line and Save publishes the edit.

# Shared web 2026.11.21-4

- An uploaded wallpaper now supplies colors for navigation, message controls, media and audio previews, Home, Music, profiles, calls, settings, the screenshot editor and other shared app surfaces. The editor's drawing colors and uploaded artwork keep their own colors.
- Settings → Appearance supports dragging the image to choose the crop and adjusting dimming, image saturation, accent strength and panel opacity alongside blur and zoom. Adjustments preview during the gesture. The selected values follow the account.
- Music can request the bytes at the selected playhead on supported hosts. Completed tracks can be replayed from a bounded local cache after a reload. Dragging the playhead updates the player directly, and the final position synchronizes with the Jam.

# Shared web 2026.11.21-3

Call microphone, output, participant and screen-share volume sliders move in five-percentage-point steps. The same spacing applies to media and activity volume bars and zoom sliders.

# Shared web 2026.11.21-2

The sign-in and account creation screens show GradeSort. Both screens and the default browser tab use the A+ artwork in `assets/gradesort.svg`. The default tab title is **Sign in to GradeSort**. To publish, upload the extracted source to the existing shared web repository. The existing Windows 2.0.5 host receives this release through its shared web updater. No admin change is required.

# Shared web 2026.11.21-1 and Windows 2.0.5

- Escape keeps the call preview and the joined call menu open, including the expanded layout. It can still dismiss a control's popover or leave a focused screen share.
- Incoming call cards pass clicks through to the app underneath, with dedicated clickable Join and Decline regions. Incoming calls and mentions can appear without taking keyboard focus. Clicking a mention brings Chat App forward and opens its room at the referenced message. The call overlay follows the active call and its settings.
- Home Audio collects uploads from all Music profiles. Each profile keeps its own library. Vinny can upload for another person or edit their audio. Drag a playlist track across multiple positions and scroll at the edge while dragging.
- The member list uses consistent listening information between roster updates. Every Jam participant controls their own volume. The Windows tray uses current player controls, title glow and a Jam roster with profile pictures.

Release owner instructions and actual checks are recorded in RELEASE-INSTRUCTIONS.md and VALIDATION.md.

## Earlier releases

# Shared web 2026.11.18-3

Music owner links and player titles glow around the letters on hover and keyboard focus. Publish the extracted source to the existing shared GitHub repository. Windows 2.0.4 receives the stylesheet through its shared updater. No admin changes are required.

---

# Shared web 2026.11.18-2 and Windows 2.0.4

- Repeat begins Off for a new listener. Existing saved settings carry forward. Repeat One and Repeat All work on standalone uploads in both Music players and the Windows tray. Either mode loops only the selected upload.
- Uploaded playlist covers now offer Download Icon and Copy Icon Address in the playlist grid, playlist heading and icon editor. The rest of a playlist card retains its playlist menu.
- Music titles and owner names use a tinted hover and focus state. The Music screen suppresses selection of display text and ordinary artwork drags. Search, editing, scrolling and intentional playlist reordering remain available.
- Participant, camera and screen tiles no longer show a tooltip when hovered. The viewer eye and individual call controls remain available. The class tooltip uses five pixels on either side of its divider.
- The package timestamp is in build-info.json. See RELEASE-INSTRUCTIONS.md for publication and VALIDATION.md for results.

---

## Prior release

# Shared web 2026.11.18-1 and Windows 2.0.3

- Each Music profile and the Music home screen now have a searchable, alphabetical Audio section. Upload directly or inside a playlist. Audio plays one track at a time. Right-click tracks to add them to an eligible playlist of your own.
- Uploaded covers appear beside listening details. Right-click an audio cover to download the original or copy its address. The sidebar, Music screen and Windows tray share a seek timeline and 5% volume steps. The loading spinner sits next to the title.
- The player fetches chunks in parallel, streams supported formats as playable bytes arrive and preloads the next playlist track. See MUSIC.md for cache and format behavior.
- Jam controls show Start Jam, End Jam or In Jam With based on membership. Message timestamps and Jam tooltips use the shared hover and exit motion. Ordinary sliders across the app use the sidebar Music timeline style.
- Avatar menus respond to schedule assignments and available music. In the schedule strip, clicking a picture selects that schedule. Schedule class tooltips list classmates. Member rows use one schedule or group icon, reveal clipped class names, and show classmates when present.
- Windows tray playback supports scrubbing, uploaded artwork, Jam status and the shared player’s control restrictions. The existing combined update icon delivers the Windows and shared revisions.

The package timestamp is recorded in build-info.json. Publication steps are in RELEASE-INSTRUCTIONS.md.

---

## Archived release record

# Shared web 2026.11.17-1

- Music sits between Admin Panel and Settings in the account dock. Avatar menus and profile actions offer **Schedule** and **Music**. Music controls and profile Play icons are centered.
- Listening status uses the Music note, track title and optional artist in the member list and activity tooltip.
- Start a Jam beside Stop in either player. Join from the profile of the host or a listener, including while paused. The host controls playback. **In Jam With** lists the other participants. Switching Jams asks for confirmation, and ending one stops playback for its guests.
- Playlist owners and Vinny can order playlists. Vinny can also create, upload, edit and delete items in other people's libraries while preserving their ownership.
- **In Call With** and **Viewers** show a display name beside each picture.

Windows native version **2.0.2** receives this release through the shared web updater.

---

# Shared web 2026.11.16-2 / native 2.0.2

Prepared locally, not published. The native build is necessary for the requested tray Music controls. The app remains based on shared web source and existing shared updates continue across Windows, mobile and browsers.

- Added the bottom-rail Music button and full-screen Music surface, six-playlist preview with View All, and live A–Z user discovery by display name.
- Added public playlists, ownership-gated editing, the existing icon crop pattern, RTDB-only audio uploads, track metadata/icons, relative added dates, duration, right-click actions, deletion and reorder controls.
- Added one persistent player with sidebar/footer controls, shuffle, repeat, seek, Previous's four-second behavior, immediate local pause/stop, 0–200% gain, Media Session controls and next-track prefetch.
- Added profile listening progress and public Music profile entry. Connected Spotify and playing chat media interrupt Music; calls and navigation do not.
- Added native tray Music controls with validated IPC, stable user-data locations and unchanged updater verification/installation behavior.

See [MUSIC.md](MUSIC.md) for maintenance and practical playback/auth limits. No live account data, shared GitHub source, native release assets or production Firebase rules were changed.

---

## Historical content from the supplied package

The following statements apply only to their named older releases. Current release instructions and validation are above.

# Shared web 2026.11.16-1 / native 2.0.1 unchanged

Prepared locally, not published. See [VALIDATION.md](VALIDATION.md) for the current package timestamp, completed checks and final upload counts.

- Replaced the GradeSort landing, login and creation presentation with the video-reference sign-in card: Segoe UI, the four-color Microsoft mark plus Chat App wordmark, the supplied unchanged photo with a CSS dark overlay, sliding step transitions and loading dots. This continues to authenticate only Chat App passwords.
- Require one of the six configured addresses before entering an app password. All six are interchangeable local UI values; they do not prove ownership or grant server authorization, are not sent or persisted, and never choose the account. Existing saved sessions deliberately retain their normal automatic restoration.
- Show **Password not found** beneath the password field for an unknown app password. Route “Can't access your account?” to the matching account-creation screen. Remove the separate start-page marketing content, sign-in options and forgot-password text; no passkey/account suggestion is supplied by the app.
- Keep generated-password and other pre-login notices in a separate auth-only renderer, with a source maintenance note forbidding its use inside the regular app. Preserve normal in-app toasts. Suppress regular custom tooltips and popups on auth screens.
- Set the default browser tab title to **Sign in to your account** and use the requested favicon. Preserve account tab preferences after sign-in and the existing native window identity.
- Make Home Recent Links rows expand and wrap long domains/paths on narrow, desktop and short landscape layouts. Preserve the complete destination and copied URL.
- Simplify contextual labels to Pin/Unpin, Leave, Edit and Copy, with Name/Icon in the room Edit group. Keep distinct asset and destructive actions explicit.

This release changes shared web source only. All 98 supplied desktop files, including the native public key, are byte-identical. Native version remains 2.0.1. No EXE was launched, rebuilt or repackaged, no signed native manifest was created or changed, and no native-device or antivirus tests were performed. No shared source or native assets were published by this work. Existing desktop/mobile/browser update paths and admin update URLs remain unchanged.

Maintenance: keep the six-address gate and auth notices in `js/accounts/sign-in-ui.js`; keep auth styling scoped in `css/auth-refresh.css`; preserve the existing password/session logic and main-app toast boundary. See [UPLOAD-AUTH-TABS.md](UPLOAD-AUTH-TABS.md) for detailed ownership and regression instructions.

---

## Historical release notes retained from the supplied source

The release descriptions and test/publication statements below apply only to their named older versions.

# Native 2.0.1 / shared web 2026.11.13-5

Prepared locally November 13, 2026. Publication remains the release owner's step.

This release fixes the remaining taskbar bug demonstrated in the full 28.17-second recording. Windows had registered Chat App's AppUserModelID to a Start Menu shortcut targeting the old 1.7.2 runtime. Pinning the running 2.0.0 window could reuse that registration and later launch 1.7.2, whose lack of in-app updating correctly triggered the shared Update Required screen. Version 2.0.0 repaired existing taskbar links but missed this Start Menu registration.

Version 2.0.1 repairs recognized Start Menu registrations and existing taskbar pins before acquiring the single-instance lock or displaying a window, and maintains a shortcut to the real portable EXE. It preserves calls/drafts in any already-running instance rather than terminating it. Cached-runtime recovery, the stable app ID, profile paths, sign-in, preferences, verification and the combined update icon remain intact. The latest 2026.11.13-4 Home poll and Update Log features are retained. New migration links saved by this shared version record native minimum 2.0.1; the migration gate is not suppressed.

Open 2.0.1 once from a permanent writable folder to repair the registered app entry. If an older host is still open, finish its work and Quit it before the next cold launch. Future native updates replace the same portable EXE through the combined icon. See RELEASE-INSTRUCTIONS.md and VALIDATION.md.

---

## Previous release history

# Shared web 2026.11.13-4 / native 2.0.0 unchanged

Packaged 2026-11-14T01:15:24Z (November 13, 2026 at 08:15:24 PM EST). Prepared locally, not published.

- Home poll filters now read To Vote and All Open.
- Update Log uses native Shift + Enter newline editing, preserving text selection and undo. Plain Enter remains suppressed; Shift + Escape is no longer the newline shortcut.
- Preview sits immediately left of Save and displays the current saved or unsaved draft through the exact same modal renderer as delivered update logs. Closing returns to the retained Admin Panel draft and scroll position. Preview performs no save, release lookup or seen-receipt write.
- Headings # / ## / ###, small text -#, bold ** and italic * render identically in preview and delivery. HTML stays escaped.

Publish the complete ZIP contents through the existing shared GitHub release workflow, one top-level folder at a time followed by the loose root files. No enclosing folder, backend deployment, native release or admin URL change is required. Existing EXEs receive these changes through their shared web updater. To publish an Update Log, publish the shared source first, then save its text in Admin Panel. Preview does not publish it.

No EXE was launched, rebuilt or repackaged; no native manifest or verification key changed. No signing material was accessed. No native-device or antivirus tests were performed. No GitHub source/assets were published by this task.

| Selection | Files |
| --- | ---: |
| Loose root files | 21 |
| activities | 19 |
| activity-modules | 9 |
| assets | 11 |
| backend | 6 |
| call-modules | 19 |
| css | 44 |
| desktop | 98 |
| js | 89 |
| scripts | 5 |
| tests-release | 40 |
| tests | 98 |
| vendor | 3 |

---

## Previous release (historical)

# Shared web 2026.11.13-3 / native 2.0.0 unchanged

Packaged 2026-11-14T01:02:31Z (November 13, 2026, 08:02:31 PM EST). Prepared locally, not published. The existing EXE receives this release through its shared web updater. No native build, manifest or admin URL change is required.

- Home polls use live room-index and poll subscriptions, including new polls, edits, votes, deletion and expiry. Refresh Polls is removed. Clicking a poll opens its room and highlights the exact original message.
- Each Home collection scrolls independently with its position and keyboard focus retained during live updates. The dashboard still fits the available window and uses tabs in compact layouts. Removed card paging and the Today/Reminders subtitles. Headings now read Today, Reminders, Open Polls and Recent Links; the link-search placeholder is unchanged.
- Home labels use ordinary UI cursors and cannot be selected; the search field remains editable.
- Typing fields share the composer/search surface across login, admin, settings, schedules, notepad and screenshot tools. Manual resizing is disabled, including dynamically created fields. Annotation text retains its chosen on-image appearance. The maintenance rule is a comment in styles.css.
- Account preferences update across signed-in sessions without echo writes or loss of unfinished drafts/carets. Room membership and metadata listeners reject stale callbacks after account changes. Room search uses the next render frame.
- Both schedules labels now read Schedule. Existing calendar sizing, Update Log eligibility and reply formatting are retained.

Regular calendar, reminder, schedule, message, profile, membership and room metadata views already use database subscriptions. The technical Admin database inspector retains bounded 15-second shallow discovery for entirely new arbitrary branches; loaded scalar changes/deletions update live. Network availability still governs delivery.

See HOME-SCHEDULES-UPDATE-LOG.md for maintenance, RELEASE-INSTRUCTIONS.md for publication, and VALIDATION.md for checks and limits.

---

## Previous release (historical)

# Shared web 2026.11.13-2 / native 2.0.0 unchanged

Packaged 2026-11-14T00:22:21Z (November 13, 2026, 07:22:21 PM EST). This release is prepared locally. It has not been published. The existing EXE receives these changes through its shared web updater; no EXE or native manifest is generated for this package.

- Home is an app hub for today's shared calendar notes, personal reminders, open polls and recent shared links. It replaces the secondary room list and removes New Room. Its layout follows the available workspace; compact layouts use tabs and paging instead of a scrolling dashboard.
- Schedules uses a persistent person picker, weekday tabs and a clean agenda. The day-type badge has no Admin Panel tooltip.
- The entire month calendar fits the visible workspace, including four-, five- and six-week months. Day pages and editors retain their normal scrolling.
- Vinny can save formatted release notes at the bottom of the Admin Panel. A verified, updated account sees Update Log once, after login. Empty logs show nothing.
- Reply previews render bold/italic safely in both the composer and sent replies. The retained-pin divider cannot be selected by dragging.

See HOME-SCHEDULES-UPDATE-LOG.md for behavior and maintenance, RELEASE-INSTRUCTIONS.md for publication, and VALIDATION.md for actual checks and limits.

---

## Previous release history

# Native 2.0.0 / shared web 2026.11.13-1

Prepared locally on November 13, 2026. Publication is a separate release-owner step.

The Windows host now retains the real portable EXE as its taskbar relaunch and native-update target. A direct launch of a 2.0.0 cached runtime recovers that EXE before taking the single-instance lock. Existing taskbar shortcuts that identify this app's legacy versioned runtime are repaired when 2.0.0 opens normally. The taskbar icon references the shell-readable EXE. Sign-in, preferences, shared web updater, user-data paths, calls and the single combined update button are retained.

The Admin Panel's Older EXE download help now describes the 2.0.0 taskbar and updater repair. A newly changed migration URL records native minimum 2.0.0. Working 1.7.8+ hosts continue updating in-app. An old pin still executes its old code until 2.0.0 has opened once; open the existing portable EXE and update in-app, or open the new 2.0.0 EXE once for migration.

See RELEASE-INSTRUCTIONS.md for publication order and settings, VALIDATION.md for evidence and limits, and NATIVE-UPDATES.md before maintaining the updater. Keep the portable EXE in a writable folder at a stable path after pinning it. No Google Drive download is required for routine signed native releases.

---

## Previous release history

# Shared web 2026.11.10-1 / native 1.7.11 unchanged

Packaged 2026-11-10T22:45:11Z (November 10, 2026, 05:45 PM EST). Prepared locally; not published.

- Spotify's sidebar player uses the shared blue progress accent, shared control colors, and refined spacing/artwork corners.
- Pending uploads have a centered filename, top-right percentage/bar, and one heavily blurred still. Removed the old preparing-preview surface and center percentage overlay.
- Upload progress and thumbnails synchronize through the room database for receivers. Updates are coalesced; no repeated capture or video playback is used.
- Home, create-workspace and login have new responsive GradeSort layouts, no blue dot, and consistent shared controls and branding across screen sizes.
- Reader receipts say exactly `Seen by`.
- Browser title/icon share one lifecycle: cached account identity applies at startup/login, navigation cannot overwrite it, stale async responses are ignored, and logout immediately restores GradeSort defaults. Native window handling is excluded.

This is a shared-web-only release. Existing Windows, mobile and browser clients receive it through their existing shared web update systems after publication. The supplied EXE reports product version 1.7.11.0; desktop/package.json remains 1.7.11. No EXE was built, repackaged or launched. All 96 desktop files and the public verification key remain byte-identical. No private signing key was opened, copied or packaged. No native manifest or admin setting change is required.

Maintenance: `UPLOAD-AUTH-TABS.md`. Publishing: `RELEASE-INSTRUCTIONS.md`. Actual checks/limitations: `VALIDATION.md`.

---

## Previous release documentation (historical)

# Shared web 2026.11.09-5 / native source 1.7.11 unchanged

Packaged 2026-11-10T03:26:02.568Z (November 09, 2026, 10:26 PM EST). Prepared locally; not published.

- Screenshot editor zoom now says “Scroll to Zoom · Click to Reset,” using the shared tooltip.
- Chat file/sticker surfaces and close/dismiss/X controls no longer show tooltips. Accessible labels remain; file-download and playback controls keep their tooltips.
- Room plus and arrow controls match. Highlighted room-toolbar, composer-tool and admin/settings buttons have transparent resting backgrounds and retain hover feedback. Send stays blue. The ordinary call icon matches adjacent icons; green call states stay green.
- Sidebar navigation uses equal centered targets and block SVGs to fix uneven icon placement.

Shared web only: the existing EXE receives this release through its shared web updater after publication. No EXE, native manifest, native version, signing key or admin setting change is needed.

Maintenance: see UI-CONTROLS.md; run npm run test:ui-refinements and npm run test:ui-consistency.

---

## Previous release documentation (historical)

# Shared web 2026.11.09-4 / native source 1.7.11 unchanged

Package timestamp: 2026-11-10T03:05:30.765Z (November 09, 2026 at 10:05 PM EST). Prepared locally; not published.

- Unified the shared app's action buttons around one font, 10px shape, border, hover, pressed, disabled and keyboard-focus treatment.
- Removed the blue/green button glow and gradients; preserved primary, destructive, saved, selected and call-state meanings.
- Extended the existing composer tooltip portal across app controls. Icon actions receive meaningful labels; self-explanatory text buttons lose redundant tooltips and native title duplicates.
- Matched ordinary and rich tooltip surfaces while keeping classmates, member status and timestamp behavior.
- Standardized app-owned short labels to natural Title Case, preserving acronyms, small connecting words, sentence descriptions and all user-written content.
- Added future-maintenance guidance and desktop/mobile regression checks for controls, states, tooltip behavior and accessibility.

This is shared web only. The existing EXE receives the changes after publication through its existing shared web updater. No EXE build, native version bump, signed manifest, backend deployment or admin setting change is required. All 96 supplied desktop files remain byte-identical. No private signing key was opened.

## Maintenance

Read `UI-CONTROLS.md` for the shared style tokens, component conventions, tooltip policy and label casing rules. Keep `css/ui-controls.css` after feature styles and before `css/scrollbars.css`; keep `ui/tooltips` immediately after `ui/sidebar` in the module manifest. Add controls to the shared system rather than introducing feature-specific visual overrides. Test selected, disabled, danger, call, saved and compact states as well as default appearance.

Run `npm run test:ui-consistency`, `npm test`, `npm run test:browser`, the affected feature's browser tests and `npm run audit:upload`. Tests use isolated fixtures. Source packaging excludes dependencies, build output, captures and private material. Read `NATIVE-UPDATES.md` before future updater work.

---

## Previous release documentation (historical)

# Shared web 2026.11.09-3 / native 1.7.11 unchanged

Package timestamp: 2026-11-10T02:38:57.585Z. Prepared locally; not published.

- Day details are left aligned with the same modest page gutter as the month calendar.
- Each saved note card fits its own text and controls, stays within the viewport, and resizes after edits.
- Short note lists use normal native page scrolling, with no one-frame scripted scroll jumps.
- Overflowing lists contain scrolling at both boundaries; only the note list scrolls while the pointer is over it.
- Month title and controls align with the calendar edges, including compact/short windows. The grid itself is unchanged.

This is shared web only. No EXE, native manifest, updater code, backend deployment or admin setting change is required. Existing desktop/mobile/browser clients receive the update through their existing shared update systems.

## Maintenance

Calendar maintenance: keep the shared gutter on .calendar-page. Day cards use intrinsic width, bounded for readable long text and narrow screens; never center the day column or stretch saved cards across it. Editing has a usable bounded editor width, and saved cards recalculate their own width from content/actions. The final .calendar-page .calendar-toolbar rule cancels horizontal compact-mode padding without moving the grid. Preview ResizeObserver measurements add is-scrollable only for real overflow. Nonoverflowing previews use overflow:clip and native ancestor scrolling; overflowing previews use overflow-y:auto and overscroll-behavior-y:contain. Do not reintroduce a wheel handler or assign scrollTop for page handoff. Observe new previews, unobserve removed month cells and disconnect on page teardown. Keep css/scrollbars.css last for shared scrollbar defaults. Run npm run test:calendar-layout, npm run test:calendar, npm run test:calendar-order and npm run audit:upload after relevant changes.

---

## Historical release notes

# Shared web 2026.11.09-2 / native 1.7.11 unchanged

Package timestamp: 2026-11-10T02:18:23.571Z. Prepared locally; not published.

- Repeat replaces Repeat Event and uses the identical compact checkbox switch as Remind me. It still resets off after adding a note. Repeating Notes uses the same switch style.
- The calendar, Add Notes and Repeating Notes share a modest responsive 10–20 px gutter on each side, retaining calendar information space.
- Day details use a centered, bounded content column with aligned headings, note cards and actions. Order controls sit beside the author, and long note text wraps within the card.
- A shared slim rounded blue-gray scrollbar replaces per-panel variants, including the Windows arrow buttons. It is the default for current and future shared app scrollers and bundled first-party game documents. Standard scrollbar styling provides a fallback for browsers without WebKit pseudo-elements; touch platforms retain their platform rendering where custom scrollbars are unsupported.
- Short note lists pass wheel input to the calendar page. Overflowing lists scroll only over their previews; their boundaries pass scrolling back to the page. The day heading and remaining cell space scroll the page normally. Ctrl/Shift/horizontal wheel gestures retain their existing behavior.

The missing marked storage-worker appendix has also been restored verbatim to README.md from the earlier supplied source so its existing integration tests and maintenance source remain available. No storage service was redeployed.

This is entirely a shared-web release. No EXE, native manifest, native source, updater behavior, account storage, Firebase data or recurrence scheduling changes are required. Upload the complete source through the existing shared GitHub update workflow. The existing EXE receives this release through its shared web updater. No admin setting needs changing.

See README.md for maintenance, RELEASE-INSTRUCTIONS.md for upload details, and VALIDATION.md for current checks. The previous release record below is historical, not a claim that its native or backend artifacts have been published.

---

# 2026.11.09-1 / native 1.7.11

Build/package timestamp: 2026-11-10T01:33:49.092Z. Prepared locally for the release owner.

## Messages, unread badges and presence

- Web badges and the Windows taskbar use the same actual unread incoming-message set. Deleted messages, old retained pins and stale sender-maintained counters no longer inflate it. A bounded existing message stream serves normal reads, with an exact query for larger unread gaps.
- Read updates require a visible, active session and an acknowledged online presence write. Idle/background windows cannot advance seen markers. Reactivating and reading clears unread without sending a message.
- Every tab/device owns its connection record and disconnect cleanup. Reconnects arm cleanup before publishing presence. Server-adjusted expiry removes abandoned sessions; active/native leases expire after 45 seconds, background-web/legacy leases after 90 seconds. Normal closes use immediate best-effort removal and server disconnect cleanup. Crash/network detection is bounded, not instantaneous.
- DND is available only in the EXE. Displayed DND requires a live native session; a stale account setting cannot make a browser-only user DND. Remote policy changes and deadlines refresh the roster. Existing DND expiry behavior is preserved.
- Pins retained from before the latest clear are grouped above a thin labeled blue divider. New pins stay in their normal timeline positions until a later clear. Removing the last retained pin removes the divider.

## Calendar and library

- Repeat Event uses the Settings toggle and resets off after an addition. It creates the selected weekday's remaining occurrences through the real current month. Future months are generated as they begin, using the creator's saved time zone.
- Repeating Notes shows original authors and supports pause/resume, current-month series editing, deleting all linked occurrences, and viewing/editing/deleting individual current-month occurrences. Individual deletion records an exclusion so it stays deleted. Pause preserves existing notes; resume generates from today forward.
- Atomic per-day duplicate checks normalize capitalization, Unicode and whitespace. Concurrent clients cannot create the same normalized note twice.
- Calendar, Add Notes and Repeating Notes share a full-width layout. Day cells show scrollable note previews instead of the previous two-note cutoff. Truncated text uses the existing custom tooltip and dismisses on scroll.
- The HTML library removes the redundant sidebar heading, adopts Settings-style buttons and places search beside the modal title.

## Windows host

- Online native rings and pings are delivered even when their room is focused. DND suppresses them. Existing push-notification preference is respected for pings.
- Nonactivating top-right popup windows maintain topmost placement, use disjoint ring/ping areas, recover crashed renderers, and retain unseen burst overflow. No high-frequency mouse polling or runtime shell scripts were added.
- Ring body hover animates to 30% opacity; Join/Decline buttons restore full opacity. Pings have an accessible SVG close button and app-matching layout. Tray labels are Open and Quit.
- Windows secure desktop and exclusive-fullscreen applications can prevent ordinary desktop overlays. Ordinary fullscreen placement and no focus theft are tested; universal coverage and zero performance impact cannot be guaranteed.

## Delivery

Native changes require 1.7.11. Shared GitHub updates still reach the browser, mobile and native hosts. Original update verification key, verification and safe native-first replacement/restart remain intact. The new Firebase scheduled calendar function is prepared but must be deployed to generate new months while every client is closed; active clients also reconcile automatically.
