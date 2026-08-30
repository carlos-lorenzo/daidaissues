import "server-only";

/**
 * Acquires an access token for Microsoft Graph API using the client-credentials OAuth2 flow.
 * Uses module-level in-memory caching to avoid redundant token requests within the same request lifecycle.
 */

interface CachedToken {
  token: string;
  expiresAt: number;
}

let cachedToken: CachedToken | null = null;

export async function getGraphAccessToken(): Promise<string> {
  const now = Date.now();

  // Return cached token if still valid (refresh 30 seconds before expiry for safety).
  if (cachedToken && cachedToken.expiresAt > now + 30_000) {
    return cachedToken.token;
  }

  const tenantId = process.env.AZURE_TENANT_ID;
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error(
      "Missing Azure configuration: AZURE_TENANT_ID, AZURE_CLIENT_ID, or AZURE_CLIENT_SECRET"
    );
  }

  const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
    scope: "https://graph.microsoft.com/.default",
  });

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `Token acquisition failed (${response.status}): ${text}`
    );
  }

  const data = await response.json() as { access_token: string; expires_in: number };

  if (!data.access_token || !data.expires_in) {
    throw new Error("Invalid token response: missing access_token or expires_in");
  }

  // Cache the token, valid for expires_in seconds.
  cachedToken = {
    token: data.access_token,
    expiresAt: now + data.expires_in * 1000,
  };

  return cachedToken.token;
}
