/* chat/notifications: methods register before ordered initialization. */
(function (App) {
  "use strict";
const roomListeners = new Map();
const desktopPingKeys = new Set();
const pendingDesktopPings = new Map();
const notificationTimers = new Set();
const pingEpochReads = new Map();
let pingInboxGeneration = 0;
let desktopPingOpenSequence = 0;
let desktopPingNavigation = Promise.resolve();
App.getDesktopNotificationRoomId = function () {
  if (!App.currentUser || App.views?.chat?.dataset?.active !== "true") return "";
  return String(App.currentRoomId || "");
};
App.isDesktopNotificationRoomActive = function (roomId) {
  if (!roomId || App.getDesktopNotificationRoomId() !== String(roomId) || document.hidden) return false;
  // Native focus includes the enclosing BrowserWindow, even when an embedded
  // activity owns keyboard focus. Also reject an observed renderer blur while
  // the asynchronous native focus update is still crossing the bridge.
  return App.desktopPresenceFocused !== false && document.hasFocus?.() !== false;
};
App.openMentionMessage = App.openDesktopPingMessage = async function (command) {
  const roomId = String(command?.roomId || ""), messageKey = String(command?.messageKey || "");
  const code = App.currentUser?.code;
  if (!code || !roomId || !App.membershipMap.has(roomId)) return false;
  const sequence = ++desktopPingOpenSequence;
  const current = () => sequence === desktopPingOpenSequence && App.currentUser?.code === code && App.membershipMap.has(roomId);
  // Room entry may await activity teardown before changing currentRoomId.
  // Serialize entry so an older click cannot finish after a newer destination.
  // Recheck the room here, so consecutive pings never reopen the same room.
  const navigation = desktopPingNavigation.then(async () => {
    if (current() && App.currentRoomId !== roomId) await App.openRoom(roomId, { quiet: true });
  });
  desktopPingNavigation = navigation.catch(() => {});
  await navigation;
  if (!current() || App.currentRoomId !== roomId) return false;
  if (App.views?.chat?.dataset?.active !== "true") App.showView?.("chat");
  App.syncDesktopNotificationPolicy?.();
  // Use exactly the Filters/Pins jump: wait for the room's initial render,
  // fetch the bounded history window around an old message, then highlight it.
  if (!messageKey) {
    App.showToast?.({ title: "Mention Opened", body: "This Older Notification Has No Message Link. The Room Is Open So You Can Search for It.", duration: 5000 });
    return false;
  }
  const found = await App.jumpToRoomMessage(messageKey, { roomId });
  return found !== false && current() && App.currentRoomId === roomId;
};
const pingTimestamp = (record, pingId) => Number(record?.at) || App.firebasePushKeyTimestamp?.(pingId) || 0;
const readPingClearEpoch = roomId => {
  if (pingEpochReads.has(roomId)) return pingEpochReads.get(roomId);
  // The room-list bootstrap cache may predate a clear performed while this
  // recipient was offline. Read only its small epoch leaf, never memberships
  // or message history, and share an in-flight read across inbox callbacks.
  const pending = Promise.resolve().then(() => App.db.ref(`rooms/${roomId}/messagesClearedAt`).once("value"))
    .then(snap => Number(snap.val()) || 0)
    .catch(() => Number(App.roomsMetaCache?.get(roomId)?.messagesClearedAt) || 0)
    .finally(() => { if (pingEpochReads.get(roomId) === pending) pingEpochReads.delete(roomId); });
  pingEpochReads.set(roomId, pending);
  return pending;
};
App.notificationRoomHeads = new Map();
App.notificationRoomTails = new Map();
App.getLiveRoomOpeningTail = function (roomId) {
  const listener = roomListeners.get(roomId), session = App.appPresenceSession;
  if (!session?.connected || !listener || listener.session !== session || listener.generation !== session.generation ||
      listener.userCode !== App.currentUser?.code || listener.accountGeneration !== App.accountSessionGeneration ||
      !App.membershipMap.has(roomId)) return null;
  return App.getRecentRoomMessages(roomId);
};
App.getRoomDisplayMeta = function (roomId, meta = App.roomsMetaCache?.get(roomId)) {
  const tail = App.notificationRoomTails.get(roomId);
  if (!tail) return meta || {};
  let latest = null;
  for (const [key, message] of tail) {
    if (!message || message.deleted) continue;
    const candidate = { ...message, _key: key };
    if (!latest || (App.compareMessagesChronologically ? App.compareMessagesChronologically(candidate, latest) > 0 : key > latest._key)) latest = candidate;
  }
  if (!latest) return { ...meta, lastMessageKey: "", lastMessageAt: 0, lastMessagePreview: "" };
  const authorCode = latest.userCode || latest.system?.userCode || "";
  if (authorCode) App.ensureLiveUserListener?.(authorCode);
  const text = App.getMessagePreviewText?.(latest) || String(latest.text || "");
  const preview = latest.t === "system" ? text : App.formatRoomLastMessagePreview?.(text, App.getUserDisplayName?.(latest.userCode, latest) || latest.displayName || latest.username) || text;
  return { ...meta, lastMessageKey: latest._key, lastMessageAt: App.getMessageSortTimestamp?.(latest, latest._key) || Number(latest.createdAt) || 0, lastMessagePreview: preview, lastMessageAuthorCode: authorCode };
};
App.messagePingsCurrentUser = function (message) {
  const username = String(App.currentUser?.username || "").toLowerCase();
  if (!username) return false;
  const mentions = String(message?.text || "").matchAll(/(^|\s)@([A-Za-z0-9_]{1,32})\b/g);
  for (const match of mentions) {
    const name = match[2].toLowerCase();
    if (name === username || name === "everyone" || name === "all" || name === "a") return true;
  }
  return false;
};
App.handleRoomNotificationMessage = function (roomId, key, message) {
  if (!App.currentUser || !App.membershipMap.has(roomId) || !message || message.deleted || message.t === "system") return;
  const isSelf = String(message.userCode || "") === String(App.currentUser.code);
  if (isSelf) return;
  const ping = App.messagePingsCurrentUser(message);
  const code = App.currentUser.code;
  const soundIfUnseen = () => {
    if (App.currentUser?.code !== code || !App.membershipMap.has(roomId)) return;
    if (!App.canSeeMessage?.(roomId, key)) App.playNotificationSound?.(ping ? "Ping" : "Message");
  };
  // Firebase's notification listener can run before the renderer's frame queue.
  // Give the active room a short paint window, then test this exact message.
  if (App.currentRoomId === roomId && !document.hidden) {
    const timer = setTimeout(() => { notificationTimers.delete(timer); soundIfUnseen(); }, 160);
    notificationTimers.add(timer);
  } else soundIfUnseen();
  if (App.mobileNativeAvailable && App.pushNotifsEnabled && !App.isDoNotDisturb?.() &&
      (document.hidden || App.currentRoomId !== roomId)) {
    const roomName = App.roomDisplayName?.(roomId, App.roomsMetaCache?.get(roomId)) || roomId;
    const nativeKey = `${roomId}/${key}`;
    if (!desktopPingKeys.has(nativeKey)) {
      App.mobilePost?.("notify", { id: nativeKey, roomId, messageKey:ping?key:"", code:App.currentUser.code, silent: true,
        title: ping ? `${App.getUserDisplayName?.(message.userCode, message) || message.displayName || message.username || "Someone"} mentioned you` : roomName,
        body: String(message.text || "New attachment").slice(0, 200) });
      desktopPingKeys.add(nativeKey);
    }
  }
  if (ping) App.showDesktopPingNotification({ roomId, fromCode: message.userCode, fromUsername: message.username || message.displayName, messageKey: key, message });
};
App.detachRoomMessageNotifications = function () {
  App.stopUnreadRoomSubscriptions?.();
  for (const listener of roomListeners.values()) {
    listener.ref.off("child_added", listener.cb);
    listener.headRef?.off("value", listener.headCb);
  }
  roomListeners.clear();
  App.notificationRoomHeads.clear();
  App.notificationRoomTails.clear();
  desktopPingKeys.clear();
  pendingDesktopPings.clear();
  for (const timer of notificationTimers) clearTimeout(timer);
  notificationTimers.clear();
  App.lastTaskbarUnreadCount = 0;
  App.publishUnreadBadge?.(0);
};
App.syncRoomMessageNotifications = function () {
  const userCode = String(App.currentUser?.code || "");
  const accountGeneration = App.accountSessionGeneration;
  for (const [roomId, listener] of roomListeners) {
    if (listener.userCode === userCode && listener.accountGeneration === accountGeneration && App.membershipMap.has(roomId)) continue;
    listener.ref.off("child_added", listener.cb);
    listener.headRef?.off("value", listener.headCb);
    App.notificationRoomHeads.delete(roomId);
    App.notificationRoomTails.delete(roomId);
    roomListeners.delete(roomId);
  }
  if (!userCode || !App.db) return;
  for (const roomId of App.membershipMap.keys()) {
    if (roomListeners.has(roomId)) continue;
    // Messages use chronological push keys, as does the room's live history.
    // Keys are indexed by Firebase automatically; cap the initial download
    // without requiring a createdAt index in every room's security rules.
    const since = App.appPresenceNow?.() || Date.now();
    const ref = App.db.ref(`messages/${roomId}`).orderByKey().limitToLast(50);
    const listener = { ref, userCode, accountGeneration, ready: false, seen: new Set(), cb: null };
    roomListeners.set(roomId, listener);
    // A tiny head query prevents a metadata update from marking a message read
    // while that message is still waiting for its renderer frame.
    // Reuse the notification tail already downloaded by the SDK. Its value
    // fence is a complete current window, so closed rooms can open from memory
    // before a new subscription has to cross the network.
    listener.headRef = ref;
    listener.headCb = snap => {
      if (roomListeners.get(roomId) !== listener || App.currentUser?.code !== userCode || App.accountSessionGeneration !== accountGeneration) return;
      let head = "";
      const tail = new Map();
      snap.forEach(child => { head = String(child.key || ""); tail.set(head, child.val()); });
      listener.session = App.appPresenceSession;
      listener.generation = listener.session?.connected ? listener.session.generation : null;
      App.cacheRecentRoomMessages?.(roomId, tail);
      App.notificationRoomHeads.set(roomId, head);
      App.notificationRoomTails.set(roomId, tail);
      App.renderHomeDashboardData?.();
      App.reconcileUnreadRoomTail?.(roomId);
      // Render directly from the same authoritative message stream as chat.
      // Sender metadata and mention fan-out can be delayed independently.
      App.updateRoomListItem?.(roomId);
      App.syncUnreadTaskbarBadge?.();
      App.queueReadReceiptSync?.();
    };
    listener.headRef.on("value", listener.headCb, () => {
      if (roomListeners.get(roomId) !== listener) return;
      listener.session = null;
      App.invalidateRecentRoomMessages?.(roomId);
      App.notificationRoomTails.delete(roomId);
      App.notificationRoomHeads.delete(roomId);
      App.updateRoomListItem?.(roomId);
    });
    listener.cb = snap => {
      if (roomListeners.get(roomId) !== listener || String(App.currentUser?.code) !== userCode || App.accountSessionGeneration !== accountGeneration) return;
      const key = String(snap.key || "");
      if (!key || listener.seen.has(key)) return;
      listener.seen.add(key);
      const message = snap.val();
      // Keep history quiet even when deleting a tail entry brings an older
      // child back into the limited query. New arrivals before the initial
      // value fence must still notify, just as they do after it.
      const createdAt = Number(message?.createdAt || 0);
      if (!Number.isFinite(createdAt) || createdAt < since || !listener.ready && createdAt <= since) return;
      App.handleRoomNotificationMessage(roomId, key, message);
    };
    ref.on("child_added", listener.cb, error => console.warn("Room sound listener unavailable", error?.code));
    // Firebase delivers the initial child_added events before this value fence.
    // Later reconnects keep their seen keys, so they cannot replay an alert.
    ref.once("value").then(() => {
      if (roomListeners.get(roomId) === listener) listener.ready = true;
    }).catch(() => {});
  }
  App.syncUnreadRoomSubscriptions?.();
};
App.detachPingsInbox = function () {
  pingInboxGeneration += 1;
  pingEpochReads.clear();
  if (App.pingsInboxRef && App.pingsInboxCb) {
    try {
      App.pingsInboxRef.off("value", App.pingsInboxCb);
    } catch {}
  }
  App.pingsInboxRef = null;
  App.pingsInboxCb = null;
  App.pingsInboxFirstSnapshot = true;
  App.seenPingKeys.clear();
  App.closePingPopup(true);
};
App.supportsDesktopNotifications = function () {
  if (globalThis.chatDesktopNotifications?.showPing) return true;
  if (App.mobileNativeAvailable) return true;
  try {
    return typeof Notification !== "undefined";
  } catch {
    return false;
  }
};
App.ensureDesktopNotificationPermission = async function () {
  if (globalThis.chatDesktopNotifications?.showPing) return true;
  if (App.mobileNativeAvailable) return App.mobileRequestNotifications();
  if (!App.supportsDesktopNotifications()) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    const p = await Notification.requestPermission();
    return p === "granted";
  } catch {
    return false;
  }
};
App.showDesktopPingNotification = function ({
  roomId,
  fromUsername,
  fromCode = "",
  messageKey = "",
  pingId = "",
  message = null
} = {}) {
  if (!App.pushNotifsEnabled) return;
  if (fromCode) { App.ensureLiveUserListener?.(fromCode); fromUsername = App.getUserDisplayName?.(fromCode, { username: fromUsername }) || fromUsername; }
  if (globalThis.chatDesktopNotifications?.showPing) {
    const rid = String(roomId || ""), key = `${rid}/${String(messageKey || pingId || `${fromUsername}:${Date.now()}`)}`;
    if (!rid || desktopPingKeys.has(key)) return;
    const details = { roomId: rid, fromUsername, fromCode, messageKey, pingId, message };
    if (App.desktopNotificationPolicyReady?.() === false) { pendingDesktopPings.set(key, details); return; }
    pendingDesktopPings.delete(key);
    desktopPingKeys.add(key);
    // DND consumes this arrival quietly; returning Online must not replay it.
    if (App.isDoNotDisturb?.()) return;
    const code = App.currentUser?.code;
    const send = resolved => {
      if (App.currentUser?.code !== code || !App.pushNotifsEnabled || !App.membershipMap.has(rid)) return;
      if (App.desktopNotificationPolicyReady?.() === false) {
        desktopPingKeys.delete(key); pendingDesktopPings.set(key, { ...details, message: resolved }); return;
      }
      if (resolved?.deleted || App.isDoNotDisturb?.()) return;
      const meta = App.roomsMetaCache?.get(rid) || {};
      const doNotDisturb = !!App.isDoNotDisturb?.();
      App.syncDesktopNotificationPolicy?.();
      const payload = { id: key, roomId: rid, messageKey: String(messageKey || ""),
        roomName: App.roomDisplayName?.(rid, meta) || rid, roomIcon: meta.photoDataURL || App.defaultStickmanDataURL?.() || "",
        roomIconTransform: App.normalizeTransformToRel?.(meta.photoTransform, 132) || { x: 0, y: 0, scale: 1 },
        username: App.getUserDisplayName?.(fromCode, { username: fromUsername }) || fromUsername || "Someone",
        preview: doNotDisturb ? "" : String(App.getMessagePreviewText?.(resolved) || resolved?.text || "New attachment").slice(0, 300),
        doNotDisturb, silent: true };
      if (globalThis.chatDesktopNotifications.compactRoomPhotos && App.desktopPopupPhoto) {
        payload.roomIcon = App.desktopPopupPhoto(rid, payload.roomIcon, roomIcon => {
          if (App.currentUser?.code === code && App.pushNotifsEnabled && !App.isDoNotDisturb?.())
            void Promise.resolve(globalThis.chatDesktopNotifications.showPing({ ...payload, roomIcon, updatePhotoOnly: true })).catch(() => {});
        });
      }
      // A rejected IPC acknowledgement must not become a permanently "seen"
      // notification. Retry transport failures once while this account remains
      // eligible; native delivery de-duplicates the ID even after dismissal.
      const deliver = retry => {
        const failed = () => {
          if (!retry || App.currentUser?.code !== code || !App.pushNotifsEnabled || App.isDoNotDisturb?.() || !App.membershipMap.has(rid)) return;
          const timer = setTimeout(() => { notificationTimers.delete(timer); void deliver(false); }, 250);
          notificationTimers.add(timer);
        };
        try { return Promise.resolve(globalThis.chatDesktopNotifications.showPing(payload)).then(accepted => { if (accepted === false) failed(); }, failed); }
        catch { failed(); }
      };
      void deliver(true);
    };
    const cached = message || App.notificationRoomTails.get(rid)?.get(messageKey);
    if (cached || !messageKey || App.isDoNotDisturb?.()) send(cached);
    else void App.db.ref(`messages/${rid}/${messageKey}`).once("value").then(snap => send(snap.val())).catch(() => send(null));
    return;
  }
  if (App.mobileNativeAvailable) {
    if (App.isDoNotDisturb?.()) return;
    const key = `${String(roomId || "")}/${String(messageKey || pingId || `${fromUsername}:${Date.now()}`)}`;
    if (desktopPingKeys.has(key)) return;
    desktopPingKeys.add(key);
    App.mobilePost?.("notify", { id: key, roomId: String(roomId || ""), messageKey, code:App.currentUser?.code, silent:true,title:"You Were Mentioned",
      body: `${fromUsername || "Someone"} pinged you in ${App.roomDisplayName?.(roomId, App.roomsMetaCache?.get(roomId)) || roomId}` });
    return;
  }
  if (!App.supportsDesktopNotifications()) return;
  if (Notification.permission !== "granted") return;
  const rid = String(roomId || "").trim();
  const from = String(fromUsername || "Someone").trim() || "Someone";
  const key = `${rid}/${String(messageKey || pingId || `${from}:${Date.now()}`)}`;
  // A ping inbox event and its message can arrive in either order. Distinct
  // messages from the same sender are never throttled or folded together.
  if (desktopPingKeys.has(key)) return;
  desktopPingKeys.add(key);
  try {
    const roomName = App.roomDisplayName?.(rid, App.roomsMetaCache?.get(rid)) || rid;
    const title = `${from} pinged you in ${roomName}`;
    const n = new Notification(title, {
      silent: true,
      tag: `ping:${key}`
    });
    n.onclick = () => {
      try {
        window.focus();
      } catch {}
      try {
        if (rid) void App.openMentionMessage({ roomId: rid, messageKey }).catch(() => App.showToast?.({ title: "Message Unavailable", body: "Could Not Load This Mention. Check Your Connection and Try Again.", duration: 3500 }));
      } catch {}
      try {
        n.close();
      } catch {}
    };
  } catch {}
};
// Incoming mentions have no opener. Keep them separate from the current
// editor and from timed status notices, and never move focus on arrival.
let pingPopup = null;
App.closePingPopup = function (immediate = false) {
  const state = pingPopup;
  if (!state) return;
  pingPopup = null;
  state.controller.abort();
  state.layout?.disconnect();
  const {menu} = state;
  menu.inert = true;
  menu.classList.remove("open");
  menu.classList.add("closing");
  menu.style.opacity = "0";
  if (immediate) menu.remove(); else setTimeout(() => menu.remove(),150);
  for (const done of state.callbacks) { try { done(); } catch {} }
};
App.refreshPingPopup = function (openedRoom) {
  if (!pingPopup) return;
  const {menu} = pingPopup;
  for (const row of menu.querySelectorAll("[data-ping-room]")) {
    const id = row.dataset.pingRoom;
    if (id === openedRoom || !App.membershipMap.has(id)) row.remove();
  }
  if (!menu.querySelector("[data-ping-room]")) App.closePingPopup();
};
function showPingChoices(choices, onClose) {
  if (App.restoreDone) choices = choices.filter(choice => App.membershipMap.has(choice.roomId));
  if (!choices.length || !App.currentUser) { onClose?.(); return; }
  if (!pingPopup) {
    document.querySelector(".ping-popup.closing")?.remove();
    const menu = document.createElement("section");
    menu.className = "chat-popup poll-popover ping-popup";
    const state = pingPopup = {menu, callbacks:[], controller:new AbortController(), serial:0};
    App.fillChatPopup(menu, {
      title:"Mentions", titleId:"ping-popup-heading",
      icon:'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm0-4v6a2.5 2.5 0 0 0 5 0v-2a9 9 0 1 0-4.5 7.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
      bodyHTML:'<div class="mention-toast-list" aria-live="polite"></div>',
      close:() => App.closePingPopup()
    });
    const dismiss = event => {
      if (!menu.getClientRects().length) return;
      if (event.type === "keydown" && event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      App.closePingPopup();
    };
    const options = {capture:true,signal:state.controller.signal};
    const toast = App.$("toast");
    const position = () => {
      const rect = toast.getBoundingClientRect();
      const overlap = !toast.hidden && rect.right >= innerWidth - 384;
      const top = overlap ? toast.offsetTop + toast.offsetHeight + 8 : 12;
      menu.style.setProperty("--chat-popup-top",top+"px");
      menu.style.setProperty("--chat-popup-max-height",Math.max(80,innerHeight-top-12)+"px");
    };
    state.layout = new ResizeObserver(position);
    state.layout.observe(toast);
    window.addEventListener("resize",position,options);
    position();
    window.addEventListener("keydown",dismiss,options);
    window.addEventListener("chatapp:nativeback",dismiss,options);
    document.addEventListener("pointerdown",e => {
      if (!menu.contains(e.target) && menu.getClientRects().length) App.closePingPopup();
    },options);
    menu.style.opacity = "0";
    document.body.append(menu);
    void menu.offsetHeight;
    menu.classList.add("open");
    menu.style.opacity = "1";
  }
  if (onClose) pingPopup.callbacks.push(onClose);
  const list = pingPopup.menu.querySelector(".mention-toast-list");
  for (const {roomId, fromCode, fromUsername, messageKey, count} of choices) {
    if (fromCode) App.ensureLiveUserListener?.(fromCode);
    const author = App.getUserDisplayName?.(fromCode, {username:fromUsername}) || fromUsername || "Someone";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn tiny mention-toast-entry";
    button.dataset.pingRoom = roomId;
    const name = document.createElement("span"), room = document.createElement("span");
    name.textContent = count ? String(count) : author;
    if (fromCode) name.dataset.displayNameUsercode = fromCode;
    room.dataset.panelRoomName = roomId;
    room.textContent = App.roomDisplayName?.(roomId) || roomId;
    const action = document.createElement("span");
    action.textContent = messageKey ? "View Message" : "Open Room";
    button.append(name,room,action);
    const id = ++pingPopup.serial;
    name.id = "ping-author-" + id;
    room.id = "ping-room-" + id;
    button.setAttribute("aria-label",action.textContent);
    button.setAttribute("aria-describedby",name.id+" "+room.id);
    button.addEventListener("click", () => {
      App.closePingPopup(true);
      void App.openMentionMessage({roomId,messageKey}).catch(() =>
        App.showToast({title:"Message Unavailable",duration:3500}));
    });
    list.append(button);
  }
}
// Existing inbox entry points also serve older records without a message key.
App.showPingSummaryToast = function (countsByRoom, {onClose,events=[]} = {}) {
  showPingChoices(events.length ? events.map(({roomId,rec}) => ({
    roomId, fromUsername:rec?.fromUsername, fromCode:rec?.from, messageKey:rec?.msgKey
  })) : Object.entries(countsByRoom).map(([roomId,count]) => ({roomId,count})), onClose);
};
App.showPingToast = function (event) {
  showPingChoices([event],event.onClose);
};
App.handlePingsSnapshot = async function (v, {
  isInitial = false
} = {}) {
  const expectedCode = App.currentUser?.code, generation = pingInboxGeneration;
  if (!expectedCode) return;
  const newEvents = [];
  for (const [roomId, byId] of Object.entries(v || {})) {
    if (!byId || typeof byId !== "object") continue;
    for (const [pingId, rec] of Object.entries(byId || {})) {
      const key = `${roomId}/${pingId}`;
      if (App.seenPingKeys.has(key)) continue;
      App.seenPingKeys.add(key);
      newEvents.push({
        roomId,
        pingId,
        rec: rec || {}
      });
    }
  }
  if (!newEvents.length) return;

  const rooms = Array.from(new Set(newEvents.map(event => event.roomId)));
  const epochs = new Map();
  let nextRoom = 0;
  // A large offline inbox must not start an unbounded number of reads at once.
  await Promise.all(Array.from({ length: Math.min(4, rooms.length) }, async () => {
    while (nextRoom < rooms.length) {
      if (App.currentUser?.code !== expectedCode || generation !== pingInboxGeneration) return;
      const room = rooms[nextRoom++];
      epochs.set(room, await readPingClearEpoch(room));
    }
  }));
  if (App.currentUser?.code !== expectedCode || generation !== pingInboxGeneration) return;
  for (let index = newEvents.length - 1; index >= 0; index--) {
    const event = newEvents[index], epoch = epochs.get(event.roomId) || 0;
    const at = pingTimestamp(event.rec, event.pingId);
    // Keep boundary/unknown timestamps: a new ping can share the same
    // millisecond as the clear and must never be deleted as old history.
    if (!epoch || !at || at >= epoch) continue;
    newEvents.splice(index, 1);
    const ref = App.db.ref(`pings/${expectedCode}/${event.roomId}/${event.pingId}`);
    void Promise.resolve().then(() => ref.transaction(current => {
      if (App.currentUser?.code !== expectedCode || generation !== pingInboxGeneration) return;
      const currentAt = pingTimestamp(current, event.pingId);
      return current && currentAt > 0 && currentAt < epoch ? null : undefined;
    }, undefined, false)).catch(() => {});
  }
  if (!newEvents.length) return;
  const placeNow = App.getStoredPlace() || "home";
  const isHome = !App.currentRoomId && App.views.chat.dataset.active === "true" && placeNow === "home";

  // Desktop push notification (only for new pings, not the initial snapshot)
  if (!isInitial) {
    for (const ev of newEvents) {
      if (!App.membershipMap.has(ev.roomId)) continue;
      App.showDesktopPingNotification({
        roomId: ev.roomId,
        fromUsername: ev.rec?.fromUsername,
        fromCode: ev.rec?.from,
        messageKey: ev.rec?.msgKey,
        pingId: ev.pingId
      });
    }
  }

  // Keep pings in Firebase until the popup closes.
  // If the tab disconnects while the popup is visible, onDisconnect() removes them automatically.
  const handles = [];
  for (const ev of newEvents) {
    try {
      const ref = App.db.ref(`pings/${App.currentUser.code}/${ev.roomId}/${ev.pingId}`);
      const od = ref.onDisconnect();
      od.remove();
      handles.push({
        ref,
        od
      });
    } catch {}
  }
  const cleanup = () => {
    for (const h of handles) {
      try {
        h.od.cancel();
      } catch {}
      try {
        h.ref.remove();
      } catch {}
    }
  };
  let shown = false;
  if (isHome && isInitial || newEvents.length > 1) {
    const counts = {};
    for (const ev of newEvents) {
      counts[ev.roomId] = (counts[ev.roomId] || 0) + 1;
    }
    App.showPingSummaryToast(counts, {
      onClose: cleanup, events: newEvents
    });
    shown = true;
  } else {
    const ev = newEvents[0] || null;
    if (ev) {
      if (ev.rec?.from) App.ensureLiveUserListener?.(ev.rec.from);
      App.showPingToast({ roomId: ev.roomId, fromUsername: ev.rec?.fromUsername, fromCode: ev.rec?.from, messageKey: ev.rec?.msgKey, onClose: cleanup });
      shown = true;
    }
  }

  // If we decided not to show a popup for any reason, delete immediately.
  if (!shown) cleanup();
};
App.attachPingsInbox = function () {
  if (!App.currentUser) return;
  App.detachPingsInbox();
  App.pingsInboxRef = App.db.ref(`pings/${App.currentUser.code}`);
  App.pingsInboxFirstSnapshot = true;
  App.pingsInboxCb = snap => {
    const v = snap.exists() ? snap.val() || {} : {};
    const isInitial = App.pingsInboxFirstSnapshot;
    App.pingsInboxFirstSnapshot = false;
    void App.handlePingsSnapshot(v, {
      isInitial
    }).catch(error => console.warn("Ping inbox unavailable", error?.code));
  };
  App.pingsInboxRef.on("value", App.pingsInboxCb);
};

const alertsEndpoint='https://us-central1-chatappv6-e9da9.cloudfunctions.net/closedAlerts';
const bindingKey='chat.closed-alerts.v1';
let alertsCapability, alertGeneration=0;
const getBinding=()=>{try{return JSON.parse(localStorage.getItem(bindingKey));}catch{return null;}};
async function alertsRequest(body) {
  const res=await fetch(alertsEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error'});
  if(!res.ok)throw new Error('Closed Alerts Unavailable');
  return res.status===204?{}:res.json();
}
const alertCacheKey=()=>new URL('.chat-alert-binding',location.href).href;
const webAlertsSupported=()=>location.protocol==='https:' && !globalThis.ChatAppNative && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification!=='undefined' && Notification.permission==='granted';
function getPushToken(appId) {
  return new Promise((resolve,reject)=>{
    const requestId=crypto.randomUUID();
    const finish=token=>{clearTimeout(timer);window.removeEventListener('chatapp:native',onToken);if(token)resolve(token);else reject(new Error('Closed Alerts Unavailable'));};
    const onToken=e=>{if(e.detail?.action==='pushToken' && e.detail.requestId===requestId)finish(e.detail.token);};
    const timer=setTimeout(()=>finish(''),20000);window.addEventListener('chatapp:native',onToken);
    App.mobilePost('pushToken',{requestId,apiKey:alertsCapability.androidApiKey || App.firebaseConfig.apiKey,appId});
  });
}
App.revokeClosedAlerts=function(){
  ++alertGeneration;
  const binding=getBinding();if(!binding)return;
  try{localStorage.removeItem(bindingKey);}catch{}
  App.mobilePost?.('pushRevoke');
  if(!globalThis.ChatAppNative && navigator.serviceWorker){
    void caches.open('chat-closed-alerts-v1').then(cache=>cache.delete(alertCacheKey())).catch(()=>{});
    void navigator.serviceWorker.getRegistration().then(async reg=>{
      const sub=await reg?.pushManager?.getSubscription();await sub?.unsubscribe();
      for(const n of await reg?.getNotifications()||[]) if(n.data?.deviceId===binding.deviceId)n.close();
    }).catch(()=>{});
  }
  void alertsRequest({...binding,action:'revoke'}).catch(()=>{});
};
App.refreshClosedAlertsSetting=async function(){
  const row=App.$('closed-alerts-row'), toggle=App.$('settings-closed-alerts');
  const native=!!App.mobileNativeInfo?.backgroundPush && App.mobileNativeInfo.notificationsPermission==='granted';
  const eligible=!!App.currentUser && App.pushNotifsEnabled && (native || webAlertsSupported());
  if(!eligible && getBinding()) App.revokeClosedAlerts();
  if(!row || !toggle)return;
  row.hidden=true;
  if(!eligible)return;
  const user=App.currentUser;
  try {alertsCapability ||= await alertsRequest({action:'capability'});}catch{return;}
  if(!row.isConnected || App.currentUser!==user || !App.pushNotifsEnabled || (native?!alertsCapability.androidAppId:!alertsCapability.publicKey))return;
  row.hidden=false;toggle.checked=getBinding()?.code===user.code;
  toggle.onchange=async()=>{
    if(!toggle.checked){App.revokeClosedAlerts();return;}
    toggle.disabled=true;
    const generation=++alertGeneration;
    const current=()=>generation===alertGeneration && App.currentUser?.code===user.code && App.pushNotifsEnabled;
    const binding={code:user.code,deviceId:crypto.randomUUID(),secret:[...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,'0')).join('')};
    let subscription;
    try {
      let token;
      if(native) token=await getPushToken(alertsCapability.androidAppId);
      else {
        const reg=await navigator.serviceWorker.register(new URL('music-range-worker.js',location.href),{scope:new URL('.',location.href).href});
        await navigator.serviceWorker.ready;
        const key=Uint8Array.from(atob(alertsCapability.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
        subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      }
      if(!current())return;
      await alertsRequest({...binding,action:'register',password:user.password,token,subscription:subscription?.toJSON()});
      if(!current()){await alertsRequest({...binding,action:'revoke'});return;}
      localStorage.setItem(bindingKey,JSON.stringify(binding));
      if(native)App.mobilePost('pushBound',binding);
      else {
        const cache=await caches.open('chat-closed-alerts-v1');await cache.put(alertCacheKey(),new Response(JSON.stringify(binding)));
        if(!current())await cache.delete(alertCacheKey());
      }
    }catch{toggle.checked=false;if(current())App.showToast?.({title:'Closed Alerts Unavailable',duration:3200});}
    finally{toggle.disabled=false;if(!current() || !getBinding())void subscription?.unsubscribe().catch(()=>{});}
  };
};
App.openClosedAlertAction=async function(command){
  const binding=getBinding(),push=!!command.deviceId;
  if(push && (!binding || binding.deviceId!==command.deviceId))return;
  const end=Date.now()+25000;
  while(!App.currentUser || !App.membershipMap?.has(command.roomId)){
    if(Date.now()>=end || App.currentUser && command.code && App.currentUser.code!==command.code)return;
    await new Promise(resolve=>setTimeout(resolve,180));
  }
  const code=App.currentUser.code;
  const current=()=>App.currentUser?.code===code && (!command.code || code===command.code) && App.membershipMap.has(command.roomId) && (!push || getBinding()?.deviceId===command.deviceId);
  if(!current())return;
  if(command.action==='openMention'){await App.openMentionMessage(command);return;}
  if(command.action==='openRoom'){await App.openRoom(command.roomId);App.callSyncRoomPreview?.();return;}
  if(!['answer','decline'].includes(command.action))return;
  const id=command.ringId || command.eventId;
  while(current() && Date.now()<end){
    const ring=App.callGetActiveRings?.(command.roomId)?.find(r=>r.id===id && r.to===code);
    if(ring){await App.callHandleRingCommand({id,roomId:command.roomId,action:command.action==='answer'?'join':'decline'});return;}
    await new Promise(resolve=>setTimeout(resolve,180));
  }
};
function setupClosedAlertActions(){
  if(typeof navigator==='undefined' || typeof URL!=='function' || !globalThis.location?.href)return;
  navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='closed-alert-action')void App.openClosedAlertAction(e.data.action);});
  const url=new URL(location.href),action=url.searchParams.get('closedAlert');
  if(action){url.searchParams.delete('closedAlert');history.replaceState(null,'',url);try{void App.openClosedAlertAction(JSON.parse(action));}catch{}}
}

App.register("chat/notifications", function initializeFeature() {
  setupClosedAlertActions();
App.lastDesktopPingAt = 0;
App.lastDesktopPingKey = "";
globalThis.chatDesktopNotifications?.onPingCommand?.(command => {
  void App.openDesktopPingMessage(command).catch(() => App.showToast?.({ title: "Unable to Open Mention", body: "Please Open the Room and Try Again.", duration: 3500 }));
});
window.addEventListener("focus", () => App.syncDesktopNotificationPolicy?.());
window.addEventListener("blur", () => App.syncDesktopNotificationPolicy?.());
document.addEventListener("visibilitychange", () => App.syncDesktopNotificationPolicy?.());
window.addEventListener("app:status-changed", () => {
  if (App.desktopNotificationPolicyReady?.() === false) return;
  for (const [key, details] of pendingDesktopPings) { pendingDesktopPings.delete(key); App.showDesktopPingNotification(details); }
});
});
})(globalThis.ChatApp);
