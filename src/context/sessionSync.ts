// Other tabs of this browser must reload when this tab logs in or out.
// A duplicated admin tab keeps its access token in memory until that reload.
const STORAGE_KEY = "grandstay.auth.session";
const CHANNEL_NAME = "grandstay-auth";

// A new document gets its own id. A BroadcastChannel message is heard by every
// channel in this tab, so this id keeps a login from reloading the tab that sent it.
const tabId = Math.random().toString(36).slice(2);
let acknowledgedStamp: string | null = null;

function readStamp(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function reloadStaleTab(): void {
  // Unit tests must not navigate the jsdom window.
  if (import.meta.env.MODE === "test") {
    return;
  }

  window.location.reload();
}

function noteForeignStamp(stamp: string | null): void {
  if (!stamp || stamp === acknowledgedStamp) {
    return;
  }

  acknowledgedStamp = stamp;
  reloadStaleTab();
}

export function notifyOtherTabs(): void {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  acknowledgedStamp = stamp;

  try {
    localStorage.setItem(STORAGE_KEY, stamp);
  } catch {
    // Other tabs can still hear the broadcast channel.
  }

  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ tabId, stamp });
    channel.close();
  } catch {
    // localStorage is the fallback when BroadcastChannel is unavailable.
  }
}

export function watchOtherTabs(): () => void {
  acknowledgedStamp = readStamp();

  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) {
      return;
    }

    noteForeignStamp(event.newValue);
  };

  const onVisible = () => {
    if (document.visibilityState === "hidden") {
      return;
    }

    noteForeignStamp(readStamp());
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener("focus", onVisible);
  document.addEventListener("visibilitychange", onVisible);

  let channel: BroadcastChannel | null = null;

  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const data = event.data;
      if (
        typeof data !== "object" ||
        data === null ||
        !("stamp" in data) ||
        !("tabId" in data)
      ) {
        return;
      }

      const message = data as { tabId?: unknown; stamp?: unknown };
      if (message.tabId === tabId || typeof message.stamp !== "string") {
        return;
      }

      noteForeignStamp(message.stamp);
    };
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("focus", onVisible);
    document.removeEventListener("visibilitychange", onVisible);
    channel?.close();
  };
}
