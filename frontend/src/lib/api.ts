import type {
  AgreementResponse,
  BenchmarksPayload,
  DealType,
  DraftAnalysisResponse,
  HealthPayload,
  Listing,
  SearchResponse,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

const LISTINGS_CACHE_KEY = "zeroagent_cached_listings_v1";

const SAMPLE_PHOTO_MAP: Record<string, string> = {
  "/uploads/samples/calabar-scrap.svg": "/images/listings/calabar-fixer.jpg",
  "/uploads/samples/akpabuyo-land.svg": "/images/listings/akpabuyo-land.jpg",
  "/uploads/samples/ikorodu-flat.svg": "/images/listings/ikorodu-flat.jpg",
  "/uploads/samples/epe-land.svg": "/images/listings/epe-land.jpg",
  "/uploads/samples/marian-shared.svg": "/images/listings/marian-flat.jpg",
  "/uploads/samples/calabar-bungalow.svg": "/images/listings/calabar-bungalow.jpg",
};

export function assetUrl(path: string): string {
  if (!path) return "";
  if (SAMPLE_PHOTO_MAP[path]) {
    return SAMPLE_PHOTO_MAP[path];
  }
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:") ||
    path.startsWith("/images/")
  ) {
    return path;
  }
  return `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

export function dealTypeLabel(dealType: DealType): string {
  switch (dealType) {
    case "rent":
      return "Zero-Agent Rent";
    case "rent_to_fix":
      return "Scrap / Rent-to-Fix";
    case "buy_house":
      return "Direct House Sale";
    case "buy_land":
      return "Direct Land Sale";
  }
}

export async function fetchHealth(): Promise<HealthPayload | null> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { cache: "no-store" });
    if (!res.ok) return null;
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("zeroagent:network-ok"));
    }
    return res.json();
  } catch {
    return null;
  }
}

export async function fetchBenchmarks(): Promise<BenchmarksPayload> {
  const res = await fetch(`${API_BASE}/api/benchmarks`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Failed to load benchmarks");
  }
  return res.json();
}

export async function fetchListings(params?: {
  include_quarantined?: boolean;
  include_unavailable?: boolean;
  include_landlord_only?: boolean;
  state?: string;
  deal_type?: string;
  max_price_ngn?: number;
}): Promise<{ listings: Listing[]; fromOfflineCache: boolean }> {
  const sp = new URLSearchParams();
  if (params?.include_quarantined) sp.set("include_quarantined", "true");
  if (params?.include_unavailable) sp.set("include_unavailable", "true");
  if (params?.include_landlord_only) sp.set("include_landlord_only", "true");
  if (params?.state && params.state !== "All") sp.set("state", params.state);
  if (params?.deal_type && params.deal_type !== "all") sp.set("deal_type", params.deal_type);
  if (params?.max_price_ngn) sp.set("max_price_ngn", String(params.max_price_ngn));

  try {
    const res = await fetch(`${API_BASE}/api/listings?${sp.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error("API error");
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("zeroagent:network-ok"));
    }
    const data: Listing[] = await res.json();
    if (typeof window !== "undefined" && !params?.state && !params?.deal_type) {
      localStorage.setItem(LISTINGS_CACHE_KEY, JSON.stringify(data));
    }
    return { listings: data, fromOfflineCache: false };
  } catch {
    if (typeof window !== "undefined") {
      const cached = localStorage.getItem(LISTINGS_CACHE_KEY);
      if (cached) {
        return { listings: JSON.parse(cached) as Listing[], fromOfflineCache: true };
      }
    }
    throw new Error("Cannot reach ZeroAgent API and no offline cache is available yet.");
  }
}

export async function smartSearchListings(payload: {
  query: string;
  state?: string;
  deal_type?: DealType;
  max_price_ngn?: number;
  include_quarantined?: boolean;
}): Promise<SearchResponse> {
  const res = await fetch(`${API_BASE}/api/listings/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error("Smart search failed");
  }
  return res.json();
}

export async function analyzeDraft(payload: {
  raw_input: string;
  state?: string;
  lga?: string;
  neighborhood?: string;
  deal_type?: DealType;
  asking_price_ngn?: number;
}): Promise<DraftAnalysisResponse> {
  const res = await fetch(`${API_BASE}/api/listings/analyze-draft`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error("Draft analysis failed");
  }
  return res.json();
}

export async function verifyAndPublishListing(formData: FormData): Promise<Listing> {
  const res = await fetch(`${API_BASE}/api/listings/verify-and-publish`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || "Verification failed");
  }
  return res.json();
}

export async function generateAgreement(payload: {
  listing_id: string;
  buyer_or_tenant_name: string;
  buyer_or_tenant_phone?: string;
  proposed_repair_offset_ngn?: number;
  move_in_or_closing_date?: string;
}): Promise<AgreementResponse> {
  const res = await fetch(`${API_BASE}/api/agreements/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error("Agreement generation failed");
  }
  return res.json();
}

export async function updateListingStatus(
  listingId: string,
  status: "available" | "rented_or_sold"
): Promise<Listing> {
  const res = await fetch(`${API_BASE}/api/listings/${listingId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    throw new Error("Could not update property status");
  }
  return res.json();
}

export async function deleteListing(listingId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/listings/${listingId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error("Could not delete property");
  }
}

export async function reverifyListing(
  listingId: string,
  formData: FormData
): Promise<Listing> {
  const res = await fetch(`${API_BASE}/api/listings/${listingId}/reverify`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || "Re-verification failed");
  }
  return res.json();
}
