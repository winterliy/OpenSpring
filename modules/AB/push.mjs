// A manager may survive a panel remount. Never share an authenticated callback
// across accounts; reject overlapping changes even from a second panel.
const pending = new WeakSet();

async function unsubscribe(sub) {
  if (!(await sub.unsubscribe())) throw Error("브라우저 구독 해제 재시도 필요");
}

// Inject a dedicated registration and authenticated server callbacks.
// Call enable only from a deliberate user action. No automatic registration.
export function pushControls({ registration, applicationServerKey, save, remove } = {}) {
  const manager = registration?.pushManager;

  async function exclusive(fn) {
    if (typeof manager?.getSubscription !== "function" || typeof remove !== "function")
      throw Error("푸시 연결 설정 필요");
    if (pending.has(manager)) throw Error("푸시 설정 처리 중");
    pending.add(manager);
    try {
      return await fn();
    } finally {
      pending.delete(manager);
    }
  }

  return {
    enable: () => exclusive(async () => {
      if (!applicationServerKey || typeof save !== "function" ||
          typeof manager.subscribe !== "function")
        throw Error("푸시 등록 설정 필요");
      const previous = await manager.getSubscription();
      const sub = previous || await manager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
      try {
        if (await save(sub.toJSON()) === false) throw Error("푸시 등록 실패");
      } catch (error) {
        if (!previous) {
          try {
            await unsubscribe(sub);
          } catch (rollbackError) {
            throw new AggregateError([error, rollbackError],
              "푸시 등록 실패 후 브라우저 구독을 해제하지 못했습니다. 해제를 다시 시도하세요.");
          }
        }
        throw error;
      }
    }),
    disable: () => exclusive(async () => {
      const sub = await manager.getSubscription();
      // remove must be idempotent and scoped to the current account/device.
      // Preserve the endpoint for retry if server removal fails.
      if (await remove(sub?.endpoint) === false) throw Error("푸시 철회 실패");
      if (sub) await unsubscribe(sub);
    }),
  };
}
