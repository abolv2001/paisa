const redirectOrigin = "https://paisa.invalid";

export function getSafeRedirectPath(value: FormDataEntryValue | string | null | undefined) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  const url = new URL(value, redirectOrigin);
  if (url.origin !== redirectOrigin) {
    return "/";
  }

  return `${url.pathname}${url.search}${url.hash}`;
}
