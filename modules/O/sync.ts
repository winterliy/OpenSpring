// Coalesce same-account tab updates without interrupting a form or a read.
export function refreshQueue(
  refresh: () => void,
  canRefresh: () => boolean,
  delay = 300,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending = false;
  function resume() {
    if (!pending || timer !== undefined || !canRefresh()) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (!pending || !canRefresh()) return;
      pending = false;
      refresh();
    }, delay);
  }
  function clear() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pending = false;
  }
  return {
    request() {
      pending = true;
      resume();
    },
    resume,
    clear,
  };
}
