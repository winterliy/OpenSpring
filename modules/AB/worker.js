// Register only after opt-in. Ignore push payload and notification data entirely.
(() => {
  const tag = "openspring-inbox";
  const target = new URL("#notifications", self.registration.scope);

  self.addEventListener("push", (event) => {
    event.waitUntil(
      self.registration.showNotification("OpenSpring", {
        tag,
        body: "알림함에서 새 알림을 확인하세요.",
        lang: "ko",
      }),
    );
  });

  async function openInbox() {
    const windows = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    });
    // Never navigate away from an unsaved editor or another app on this origin.
    const inbox = windows.find((client) => client.url === target.href);
    if (inbox) {
      try {
        await inbox.focus();
        return;
      } catch {
        // The window may have closed after matchAll.
      }
    }
    await self.clients.openWindow(target.href);
  }

  self.addEventListener("notificationclick", (event) => {
    if (event.notification.tag !== tag) return;
    event.notification.close();
    event.waitUntil(openInbox());
  });
})();
