"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { getStoredBuyerToken, googleBuyerSignIn } from "@/lib/api";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
            auto_select?: boolean;
            use_fedcm_for_prompt?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          prompt: () => void;
          cancel: () => void;
          disableAutoSelect: () => void;
        };
      };
    };
  }
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

export function GoogleOneTap() {
  const pathname = usePathname();
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [welcomeName, setWelcomeName] = useState<string | null>(null);
  const initializedRef = useRef(false);

  // Security isolation: Google One Tap only signs in Buyers/Visitors on public routes,
  // never on Landlord Portal or Admin routes.
  const isPublicBuyerRoute =
    pathname !== "/landlord" && pathname !== "/list-property" && pathname !== "/admin";

  const triggerOneTap = useCallback(() => {
    if (!GOOGLE_CLIENT_ID || !isPublicBuyerRoute) return;
    if (getStoredBuyerToken()) return;
    const gsi = window.google?.accounts?.id;
    if (!gsi) return;

    if (!initializedRef.current) {
      initializedRef.current = true;
      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        auto_select: false,
        use_fedcm_for_prompt: true,
        cancel_on_tap_outside: true,
        callback: async (response) => {
          if (!response.credential) return;
          try {
            const auth = await googleBuyerSignIn(response.credential);
            setWelcomeName(auth.buyer.full_name.split(" ")[0] || auth.buyer.email);
            setTimeout(() => setWelcomeName(null), 5000);
          } catch {
            // Silently ignore transient verification failures so browsing isn't blocked
          }
        },
      });
    }

    try {
      gsi.prompt();
    } catch {
      // Browser privacy settings may suppress One Tap silently
    }
  }, [isPublicBuyerRoute]);

  useEffect(() => {
    if (scriptLoaded) {
      triggerOneTap();
    }
    const onAuthChange = () => {
      if (!getStoredBuyerToken() && scriptLoaded) {
        triggerOneTap();
      }
    };
    window.addEventListener("zeroagent:buyer-auth-change", onAuthChange);
    return () => {
      window.removeEventListener("zeroagent:buyer-auth-change", onAuthChange);
    };
  }, [scriptLoaded, triggerOneTap]);

  if (!GOOGLE_CLIENT_ID) {
    return null;
  }

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onLoad={() => setScriptLoaded(true)}
      />
      {welcomeName && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 shadow-lg text-xs font-semibold text-slate-900">
          <CheckCircle2 className="w-4 h-4 text-[#0b4f3a]" />
          <span>Signed in as {welcomeName} (Verified Buyer)</span>
          <button
            type="button"
            onClick={() => setWelcomeName(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
