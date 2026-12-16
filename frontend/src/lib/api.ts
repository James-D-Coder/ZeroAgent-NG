import type {
  AdminFraudQueuePayload,
  AgreementResponse,
  AuthResponse,
  BenchmarksPayload,
  BuyerAuthResponse,
  BuyerProfile,
  DealType,
  DraftAnalysisResponse,
  FraudReasonCode,
  HealthPayload,
  Listing,
  SearchResponse,
  SellerProfile,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

const LISTINGS_CACHE_KEY = "zeroagent_cached_listings_v1";
const SELLER_TOKEN_KEY = "zeroagent_seller_token_v1";
const SELLER_PROFILE_KEY = "zeroagent_seller_profile_v1";
const BUYER_TOKEN_KEY = "zeroagent_buyer_token_v1";
const BUYER_PROFILE_KEY = "zeroagent_buyer_profile_v1";

function emitBuyerAuthChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("zeroagent:buyer-auth-change"));
  }
}

export function getStoredBuyerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(BUYER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredBuyerProfile(): BuyerProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(BUYER_PROFILE_KEY);
    return raw ? (JSON.parse(raw) as BuyerProfile) : null;
  } catch {
    return null;
  }
}

export function saveBuyerSession(auth: BuyerAuthResponse): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BUYER_TOKEN_KEY, auth.access_token);
    localStorage.setItem(BUYER_PROFILE_KEY, JSON.stringify(auth.buyer));
    emitBuyerAuthChange();
  } catch {
    // Ignore storage quota errors
  }
}

export function clearBuyerSession(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(BUYER_TOKEN_KEY);
    localStorage.removeItem(BUYER_PROFILE_KEY);
    emitBuyerAuthChange();
  } catch {
    // Ignore
  }
}

function buyerAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getStoredBuyerToken();
  if (!token) return extra;
  return { ...extra, Authorization: `Bearer ${token}` };
}

export function getStoredSellerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(SELLER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredSellerProfile(): SellerProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SELLER_PROFILE_KEY);
    return raw ? (JSON.parse(raw) as SellerProfile) : null;
  } catch {
    return null;
  }
}

export function saveSellerSession(auth: AuthResponse): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SELLER_TOKEN_KEY, auth.access_token);
    localStorage.setItem(SELLER_PROFILE_KEY, JSON.stringify(auth.seller));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSellerSession(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SELLER_TOKEN_KEY);
    localStorage.removeItem(SELLER_PROFILE_KEY);
  } catch {
    // Ignore
  }
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getStoredSellerToken();
  if (!token) return extra;
  return { ...extra, Authorization: `Bearer ${token}` };
}

async function parseErrorAndHandleAuth(res: Response, fallback: string): Promise<string> {
  if (res.status === 401) {
    clearSellerSession();
  }
  try {
    const text = await res.text();
    if (!text) return fallback;
    try {
      const parsed = JSON.parse(text) as {
        detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>;
      };
      if (parsed && typeof parsed.detail === "string") {
        return parsed.detail;
      }
      if (parsed && Array.isArray(parsed.detail) && parsed.detail.length > 0) {
        return parsed.detail
          .map((item) => {
            const field = item.loc?.slice(-1)[0] ?? "field";
            return `${String(field)}: ${item.msg || "Required"}`;
          })
          .join("; ");
      }
    } catch {
      // Plain text error body
    }
    return text;
  } catch {
    return fallback;
  }
}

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

export async function registerSeller(payload: {
  full_name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Could not create seller account"));
  }
  const data = (await res.json()) as AuthResponse;
  saveSellerSession(data);
  return data;
}

export async function loginSeller(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Invalid email or password"));
  }
  const data = (await res.json()) as AuthResponse;
  saveSellerSession(data);
  return data;
}

export async function fetchCurrentSeller(): Promise<SellerProfile> {
  const res = await fetch(`${API_BASE}/api/auth/me`, {
    headers: authHeaders(),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Seller session expired"));
  }
  const seller = (await res.json()) as SellerProfile;
  try {
    localStorage.setItem(SELLER_PROFILE_KEY, JSON.stringify(seller));
  } catch {
    // Ignore
  }
  return seller;
}

export async function fetchMyLandlordListings(): Promise<Listing[]> {
  const res = await fetch(`${API_BASE}/api/landlord/listings`, {
    headers: authHeaders(),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Could not load your properties"));
  }
  return res.json();
}

export interface VerificationProgressEvent {
  stage: "blacklist" | "video" | "photos" | "documents" | "pricing" | "complete" | "error";
  label?: string;
  percent: number;
  listing?: Listing;
  detail?: string;
}

async function consumeListingStream(
  url: string,
  formData: FormData,
  onProgress: (ev: VerificationProgressEvent) => void
): Promise<Listing> {
  const res = await fetch(url, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Verification failed"));
  }
  if (!res.body) {
    throw new Error("Streaming not supported by browser response.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalListing: Listing | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const ev = JSON.parse(trimmed) as VerificationProgressEvent;
      onProgress(ev);
      if (ev.stage === "error") {
        throw new Error(ev.detail || "Verification failed");
      }
      if (ev.stage === "complete" && ev.listing) {
        finalListing = ev.listing;
      }
    }
  }

  if (buffer.trim()) {
    const ev = JSON.parse(buffer.trim()) as VerificationProgressEvent;
    onProgress(ev);
    if (ev.stage === "error") {
      throw new Error(ev.detail || "Verification failed");
    }
    if (ev.stage === "complete" && ev.listing) {
      finalListing = ev.listing;
    }
  }

  if (!finalListing) {
    throw new Error("Verification stream ended before returning a listing.");
  }
  return finalListing;
}

export async function verifyAndPublishListingStream(
  formData: FormData,
  onProgress: (ev: VerificationProgressEvent) => void
): Promise<Listing> {
  return consumeListingStream(`${API_BASE}/api/listings/verify-and-publish-stream`, formData, onProgress);
}

export async function reverifyListingStream(
  listingId: string,
  formData: FormData,
  onProgress: (ev: VerificationProgressEvent) => void
): Promise<Listing> {
  return consumeListingStream(
    `${API_BASE}/api/listings/${listingId}/reverify-stream`,
    formData,
    onProgress
  );
}

export async function verifyAndPublishListing(formData: FormData): Promise<Listing> {
  const res = await fetch(`${API_BASE}/api/listings/verify-and-publish`, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Verification failed"));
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
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Could not update property status"));
  }
  return res.json();
}

export async function deleteListing(listingId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/listings/${listingId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Could not delete property"));
  }
}

export async function googleBuyerSignIn(credential: string): Promise<BuyerAuthResponse> {
  const res = await fetch(`${API_BASE}/api/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Google buyer sign-in failed"));
  }
  const data = (await res.json()) as BuyerAuthResponse;
  saveBuyerSession(data);
  return data;
}

export async function fetchLandlordChallengeCode(): Promise<{
  challenge_code: string;
  seller_id: string;
  instruction: string;
}> {
  const res = await fetch(`${API_BASE}/api/landlord/challenge-code`, {
    headers: authHeaders(),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Could not generate challenge code"));
  }
  return res.json();
}

export async function submitFraudReport(payload: {
  listing_id: string;
  reason_code: FraudReasonCode;
  details: string;
  reporter_name?: string;
  reporter_email?: string;
}): Promise<{
  recorded: boolean;
  already_reported: boolean;
  auto_quarantined: boolean;
  report_id: string;
  message: string;
}> {
  const res = await fetch(`${API_BASE}/api/fraud/report`, {
    method: "POST",
    headers: buyerAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Could not submit fraud report"));
  }
  return res.json();
}

export async function fetchAdminFraudQueue(adminKey: string): Promise<AdminFraudQueuePayload> {
  const res = await fetch(`${API_BASE}/api/admin/fraud-queue`, {
    headers: { "X-Admin-Key": adminKey },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Unauthorized moderator key"));
  }
  return res.json();
}

export async function adminBanSeller(
  adminKey: string,
  sellerId: string,
  reason: string,
  listingId?: string
): Promise<{ banned: boolean; seller: SellerProfile; blacklist_count: number }> {
  const res = await fetch(`${API_BASE}/api/admin/ban-seller/${sellerId}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Key": adminKey,
    },
    body: JSON.stringify({ reason, listing_id: listingId || null }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Could not ban seller"));
  }
  return res.json();
}

export async function adminClearSeller(
  adminKey: string,
  sellerId: string
): Promise<{ restored: boolean; seller: SellerProfile }> {
  const res = await fetch(`${API_BASE}/api/admin/clear-seller/${sellerId}`, {
    method: "POST",
    headers: { "X-Admin-Key": adminKey },
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Could not clear seller"));
  }
  return res.json();
}

export async function reverifyListing(
  listingId: string,
  formData: FormData
): Promise<Listing> {
  const res = await fetch(`${API_BASE}/api/listings/${listingId}/reverify`, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorAndHandleAuth(res, "Re-verification failed"));
  }
  return res.json();
}
