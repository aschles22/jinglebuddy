const INSTALLATION_ID_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

export function getInstallationId(storageKey: string) {
  const saved = window.localStorage.getItem(storageKey);
  if (saved && INSTALLATION_ID_PATTERN.test(saved)) return saved;

  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const binary = Array.from(bytes, (value) => String.fromCharCode(value)).join("");
  const generated = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  window.localStorage.setItem(storageKey, generated);
  return generated;
}
