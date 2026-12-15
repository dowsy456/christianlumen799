/* core/start: methods register before ordered initialization. */
(function (App) {
  "use strict";


App.register("core/start", function initializeFeature() {
(function init() {
  App.setDefaultPfp();
  App.syncEye();
  App.showView("home");
  App.applyScrollFixes();
  App.startAccountCreationListener();
  const saved = App.getStoredAccountCode();
  const startupGeneration = App.accountSessionGeneration;
  const startupTabRevision = App.browserTabSettingsRevision || 0;
  const startupAlignmentRevision = App.ownMessagesRevision || 0;
  const startupCurveRevision = App.cursorCurveRevision || 0;
  if (saved) {
    App.applyResolvedSettings(App.readCachedSettings(), {
      persistCache: false
    });
    const cachedUser = App.readCachedUserBootstrap(saved);
    if (cachedUser) {
      App.currentUser = cachedUser;
      if (App.browserTabIdentityEnabled?.()) {
        App.syncBrowserTabIdentity?.({ resume: true, tab: cachedUser.settings.tab });
        App.applyResolvedSettings(cachedUser.settings, { persistCache: false });
      } else {
        App.currentSettings.ownMessagesOnLeft = cachedUser.settings.ownMessagesOnLeft;
        App.applyOwnMessagesAlignment(cachedUser.settings.ownMessagesOnLeft);
        App.currentSettings.curvedUIOnCursor = cachedUser.settings.curvedUIOnCursor;
        App.applyCursorCurve(cachedUser.settings.curvedUIOnCursor);
      }
      App.ensureLiveUserListener(cachedUser.code);
      App.startScheduleViewersListener();
      App.setMeHeader();
      App.applyScrollFixes();
      App.showView("chat");
      App.syncPanelButtonVisibility();
      document.querySelector(".side-foot")?.remove();
      const cachedRoomsReady = (() => {
        try {
          return App.hydrateRoomsListFromCache();
        } catch {
          return false;
        }
      })();
      const cachedPlace = App.getStoredPlace() || "home";
      let restoredCachedPlace = false;
      if (cachedPlace === "calendar" || cachedPlace.startsWith("calendar:")) {
        restoredCachedPlace = true;
        if (cachedPlace.startsWith("calendar:")) App.showCalendarDay(cachedPlace.slice(9));
        else App.showCalendarPage();
      }
      if (cachedPlace.startsWith("room:")) {
        const cachedRoomId = App.sanitizeRoomCode(cachedPlace.slice(5));
        if (cachedRoomId && (!cachedRoomsReady || App.membershipMap.has(cachedRoomId))) {
          restoredCachedPlace = true;
          App.openRoom(cachedRoomId, {
            quiet: true
          });
        }
      }
      if (!restoredCachedPlace) App.showLoggedInHome();
    }
    App.loginWithCode(saved).then(async user => {
      if (startupGeneration !== App.accountSessionGeneration) return;
      if (!user) {
        App.stopCalendarSession();
        App.resetCalendarUI();
        await App.syncMySchedulePresence(false);
        if (startupGeneration !== App.accountSessionGeneration) return;
        App.stopScheduleViewersListener();
        App.clearStoredPlace(saved);
        App.clearStoredAccountCode(saved);
        App.clearBootstrapCaches();
        App.resetVisualSettingsToDefaults();
        App.stopAppPresence();
      App.currentUser = null;
        App.showView("home");
        App.syncPanelButtonVisibility();
        return;
      }
      // Cached sessions are interactive during verification. Preserve a tab edit
      // made since this remote read began instead of replaying its older value.
      if (App.browserTabIdentityEnabled?.() && App.currentUser?.code === user.code &&
          (App.browserTabSettingsRevision || 0) !== startupTabRevision) {
        user.settings = { ...user.settings, tab: { ...App.currentSettings.tab } };
      }
      // The room can already be interactive while the account is verified.
      // Keep a newer switch choice and reconcile it with the verified baseline.
      const alignmentEdited = App.currentUser?.code === user.code &&
        (App.ownMessagesRevision || 0) !== startupAlignmentRevision;
      if (alignmentEdited) user.settings.ownMessagesOnLeft = App.currentSettings.ownMessagesOnLeft;
      if (App.currentUser?.code === user.code && (App.cursorCurveRevision || 0) !== startupCurveRevision) {
        user.settings.curvedUIOnCursor = App.currentSettings.curvedUIOnCursor;
      }
      App.currentUser = user;
      App.syncBrowserTabIdentity?.({ resume: true, tab: user.settings.tab });
      if (App.browserTabIdentityEnabled?.()) App.applyResolvedSettings(user.settings);
      App.startCalendarSession();
      App.startAppPresence();
      App.prepareStickerPicker?.();
      App.ensureLiveUserListener(user.code);
      App.startScheduleViewersListener();
      void App.migrateLegacyHtmlLibrariesToHub();
      App.writeCurrentUserBootstrapCache();
      await App.leaveStaleCallFromPreviousSession();
      if (startupGeneration !== App.accountSessionGeneration) return;
      if (!App.browserTabIdentityEnabled?.()) App.applyResolvedSettings(user.settings);
      App.setMeHeader();
      App.applyScrollFixes();
      App.showView("chat");
      App.syncPanelButtonVisibility();
      document.querySelector(".side-foot")?.remove();
      App.attachMemberships();
      App.attachPingsInbox();
      App.startScheduleTypeListener();
      App.startUpdateLogSession?.();
      App.startAccountSettingsSync?.();
      if (cachedUser?.code === user.code && ((App.ownMessagesRevision || 0) !== startupAlignmentRevision ||
          (App.cursorCurveRevision || 0) !== startupCurveRevision)) App.queueCurrentSettingsSave();
      if (!cachedUser) {
        App.showToast({
          title: "Welcome Back",
          body: `Signed in as ${user.username}.`,
          duration: 2200
        });
      }
    }).catch(() => {
      if (startupGeneration !== App.accountSessionGeneration) return;
      App.stopCalendarSession();
      App.resetCalendarUI();
      void App.syncMySchedulePresence(false);
      App.stopScheduleViewersListener();
      App.clearStoredPlace(saved);
      App.clearStoredAccountCode(saved);
      App.clearBootstrapCaches();
      App.resetVisualSettingsToDefaults();
      App.stopAppPresence();
      App.currentUser = null;
      App.showView("home");
      App.syncPanelButtonVisibility();
    });
    return;
  }
  App.resetVisualSettingsToDefaults();
  App.syncPanelButtonVisibility();
})();
});
})(globalThis.ChatApp);
