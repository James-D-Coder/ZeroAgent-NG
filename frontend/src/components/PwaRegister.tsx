"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __zeroagentPromptInstall?: () => Promise<void>;
  }
}

export function PwaRegister() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__zeroagentPromptInstall = async () => {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") {
          window.__zeroagentPromptInstall = undefined;
          window.dispatchEvent(new CustomEvent("zeroagent:install-state", { detail: false }));
        }
      };
      window.dispatchEvent(new CustomEvent("zeroagent:install-state", { detail: true }));
    };

    const onAppInstalled = () => {
      window.__zeroagentPromptInstall = undefined;
      window.dispatchEvent(new CustomEvent("zeroagent:install-state", { detail: false }));
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("zeroagent:network-ok", handleOnline);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("zeroagent:network-ok", handleOnline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="bg-slate-900 text-slate-100 text-xs font-medium px-4 py-1.5 flex items-center justify-center gap-2 border-b border-slate-800">
      <WifiOff className="w-3.5 h-3.5 text-amber-400" />
      <span>Offline mode active — showing cached verified listings</span>
    </div>
  );
}
