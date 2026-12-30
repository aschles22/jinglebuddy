export function getLocalParentSignInEmail(): string {
  if (process.env.NODE_ENV === "production") return "";
  const value = process.env.JINGLEBUDDY_LOCAL_PARENT_EMAIL?.trim() ?? "";
  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value) ? value : "";
}
