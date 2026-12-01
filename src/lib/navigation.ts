const privateUuidPage = /^\/(?:invitation|adhesion|association|tontine|gestion)\/[0-9a-f-]{36}$/i;

export function safePostLoginPath(value: string | null | undefined) {
  if (value === "/admin") return value;
  return value && privateUuidPage.test(value) ? value : null;
}
