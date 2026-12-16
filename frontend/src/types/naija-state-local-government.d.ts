declare module "naija-state-local-government" {
  export function states(): string[];
  export function lgas(state: string): {
    state: string;
    senatorial_districts?: string[];
    lgas: string[];
  };
}
