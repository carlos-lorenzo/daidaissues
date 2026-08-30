import "server-only";
import { getGraphAccessToken } from "./graph-auth";

/**
 * Microsoft Graph API client for SharePoint integration.
 * All functions are server-only and throw on error.
 */

interface SharepointFolderInfo {
  siteId: string;
  driveId: string;
  itemId: string;
  name: string;
  webUrl: string;
}

interface GraphDriveItem {
  id: string;
  name: string;
  eTag: string;
  webUrl: string;
}

/**
 * Resolves a SharePoint folder sharing link to its siteId, driveId, and itemId.
 * Throws if the link is invalid, unreachable, or does not resolve to a folder.
 */
export async function resolveSharingLink(
  shareUrl: string
): Promise<SharepointFolderInfo> {
  const token = await getGraphAccessToken();

  // Encode the sharing link per Graph's u! convention: base64url encode the URL and prefix with "u!"
  const urlBuffer = new TextEncoder().encode(shareUrl);
  const base64url = btoa(String.fromCharCode.apply(null, Array.from(urlBuffer)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  const encodedUrl = `u!${base64url}`;

  const response = await fetch(
    `https://graph.microsoft.com/v1.0/shares/${encodedUrl}/driveItem?$expand=sharepointIds`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Failed to resolve sharing link (${response.status}): ${body}`
    );
  }

  const data = (await response.json()) as Record<string, unknown>;

  // Validate it's a folder.
  if (typeof data.folder !== "object" || data.folder === null) {
    throw new Error("Resolved item is not a folder");
  }

  const sharepointIds = data.sharepointIds as Record<string, unknown> | undefined;
  if (!sharepointIds || typeof sharepointIds.siteId !== "string" || typeof sharepointIds.driveId !== "string") {
    throw new Error("Invalid sharepointIds in response");
  }

  const id = data.id as string | undefined;
  const name = data.name as string | undefined;
  const webUrl = data.webUrl as string | undefined;

  if (!id || !name || !webUrl) {
    throw new Error("Missing id, name, or webUrl in Graph response");
  }

  return {
    siteId: sharepointIds.siteId,
    driveId: sharepointIds.driveId,
    itemId: id,
    name,
    webUrl,
  };
}

/**
 * Lists all `.pdf` files in a SharePoint folder.
 * Handles pagination automatically, returns file metadata for sync reconciliation.
 * Throws on error.
 */
export async function listFolderChildren(
  driveId: string,
  itemId: string
): Promise<GraphDriveItem[]> {
  const token = await getGraphAccessToken();

  const items: GraphDriveItem[] = [];
  let nextLink: string | null = `https://graph.microsoft.com/v1.0/drives/${driveId}/items/${itemId}/children`;

  while (nextLink) {
    const response = await fetch(nextLink, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Failed to list folder children (${response.status}): ${body}`
      );
    }

    const data = (await response.json()) as Record<string, unknown>;
    const values = data.value as Record<string, unknown>[] | undefined;

    if (!Array.isArray(values)) {
      throw new Error("Invalid response structure: value is not an array");
    }

    // Filter to PDF files only.
    for (const item of values) {
      const name = item.name as string | undefined;
      const id = item.id as string | undefined;
      const eTag = item.eTag as string | undefined;
      const file = item.file as Record<string, unknown> | undefined;
      const webUrl = item.webUrl as string | undefined;

      if (
        id &&
        name &&
        eTag &&
        file &&
        webUrl &&
        name.toLowerCase().endsWith(".pdf")
      ) {
        items.push({ id, name, eTag, webUrl });
      }
    }

    // Handle pagination.
    nextLink = (data["@odata.nextLink"] as string) || null;
  }

  return items;
}

/**
 * Gets a pre-authenticated download URL for a SharePoint drive item.
 * Returns null if the request fails (same contract as lib/supabase/signed-url.ts getSignedUrl).
 */
export async function getDriveItemDownloadUrl(
  driveId: string,
  itemId: string
): Promise<string | null> {
  try {
    const token = await getGraphAccessToken();

    const response = await fetch(
      `https://graph.microsoft.com/v1.0/drives/${driveId}/items/${itemId}?select=@microsoft.graph.downloadUrl`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as Record<string, unknown>;
    const downloadUrl = data["@microsoft.graph.downloadUrl"] as string | undefined;

    return downloadUrl || null;
  } catch {
    return null;
  }
}

/**
 * Downloads the raw bytes of a SharePoint drive item (transient, never written to storage).
 * Throws on error; used only during sync, and failures are caught and collected.
 */
export async function downloadDriveItemContent(
  driveId: string,
  itemId: string
): Promise<Uint8Array> {
  const token = await getGraphAccessToken();

  const response = await fetch(
    `https://graph.microsoft.com/v1.0/drives/${driveId}/items/${itemId}/content`,
    {
      headers: { Authorization: `Bearer ${token}` },
      redirect: "follow", // Follow redirects that Graph returns for /content.
    }
  );

  if (!response.ok) {
    throw new Error(
      `Failed to download item content (${response.status}): ${await response.text()}`
    );
  }

  return new Uint8Array(await response.arrayBuffer());
}
