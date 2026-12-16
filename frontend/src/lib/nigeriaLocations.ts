import naijaStates from "naija-state-local-government";

const PRIORITY_STATES = ["Cross River", "Lagos", "FCT Abuja"];

const rawStates = naijaStates
  .states()
  .map((st) => (st === "Federal Capital Territory" ? "FCT Abuja" : st));

export const ALL_NIGERIAN_STATES: string[] = [
  ...PRIORITY_STATES.filter((st) => rawStates.includes(st)),
  ...rawStates.filter((st) => !PRIORITY_STATES.includes(st)).sort((a, b) => a.localeCompare(b)),
];

function toPackageStateName(displayState: string): string {
  const clean = displayState.trim().toLowerCase();
  if (clean === "fct abuja" || clean === "abuja" || clean === "fct") {
    return "Federal Capital Territory";
  }
  return displayState.trim();
}

export function getLgasForState(displayState: string): string[] {
  if (!displayState.trim()) return [];
  const pkgName = toPackageStateName(displayState);
  try {
    const info = naijaStates.lgas(pkgName);
    if (info && Array.isArray(info.lgas)) {
      return info.lgas.map((name) => name.replace(/-/g, " "));
    }
  } catch {
    // Unknown custom state
  }
  return [];
}

export function resolveMatchingLga(displayState: string, preferredLga: string): string {
  const options = getLgasForState(displayState);
  if (options.length === 0) return preferredLga;
  const target = preferredLga.trim().toLowerCase().replace(/-/g, " ");
  const exact = options.find((opt) => opt.toLowerCase() === target);
  if (exact) return exact;
  const partial = options.find(
    (opt) => opt.toLowerCase().includes(target) || target.includes(opt.toLowerCase())
  );
  return partial || options[0];
}
