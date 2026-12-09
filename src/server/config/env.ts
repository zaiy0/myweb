export const env = {
  get nodeEnv() {
    return process.env.NODE_ENV ?? "development";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  get port() {
    return Number(process.env.API_PORT ?? process.env.PORT ?? 4000);
  },
  get webOrigin() {
    return process.env.WEB_ORIGIN ?? "http://localhost:3000";
  },
  get databaseUrl() {
    return process.env.DATABASE_URL ?? "";
  },
  get authSecret() {
    const secret = process.env.AUTH_SECRET ?? process.env.GOOGLE_CLIENT_SECRET;
    if (this.isProduction) {
      if (!secret || secret.length < 32) {
        throw new Error(
          "AUTH_SECRET wajib diisi minimal 32 karakter di production.",
        );
      }
      return secret;
    }
    return secret || "kopi-kami-dev-secret-local-only";
  },
  get googleClientId() {
    return process.env.GOOGLE_CLIENT_ID ?? "";
  },
  get googleClientSecret() {
    return process.env.GOOGLE_CLIENT_SECRET ?? "";
  },
};
