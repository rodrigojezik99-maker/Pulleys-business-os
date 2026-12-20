import "server-only";

export const STATE_COOKIE = "ig_oauth_state";

/** URL de vuelta registrada en Meta. Se puede fijar con INSTAGRAM_REDIRECT_URI; si no, la del dominio actual. */
export function redirectUriFor(request: Request) {
  return process.env.INSTAGRAM_REDIRECT_URI || `${new URL(request.url).origin}/api/instagram/callback`;
}
