/** Only deployments may enroll products. A request or editable product setting cannot opt a product out. */
export function requiresProductContinuity(projectId: string, configured: string | undefined): boolean {
  return !!configured?.split(",").some(id => id.trim().toLowerCase() === projectId.toLowerCase());
}
