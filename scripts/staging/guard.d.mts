export const PROD_PROJECT_REF: string;
export function assertNotProduction(target: {
  url?: string;
  projectRef?: string;
  label?: string;
}): void;