# SharePoint Setup for Project Documents

This guide walks you through configuring Microsoft Azure AD and SharePoint so the Lab Copilot app can sync project documents from a SharePoint folder.

## Step 1: Register an Azure AD Application

1. Go to [Microsoft Entra ID](https://entra.microsoft.com/) (formerly Azure AD).
2. Click **App registrations** (in the left sidebar) → **+ New registration**.
3. Fill in:
   - **Name**: "Lab Copilot Document Sync" (or similar)
   - **Supported account types**: "Accounts in this organizational directory only" (single tenant)
   - **Redirect URI**: Leave empty (not used for app-only auth)
4. Click **Register**.

You will now see your app's overview page. Copy and save:
- **Application (client) ID** → becomes `AZURE_CLIENT_ID` in `.env.local`
- **Directory (tenant) ID** → becomes `AZURE_TENANT_ID` in `.env.local`

## Step 2: Create a Client Secret

1. In your app's page, click **Certificates & secrets** (left sidebar).
2. Under "Client secrets", click **+ New client secret**.
3. Description: "Lab Copilot Sync" (optional).
4. Expires: Choose "24 months" or your preference.
5. Click **Add**.
6. **Copy the secret value immediately** (it's only shown once) → becomes `AZURE_CLIENT_SECRET` in `.env.local`.

⚠️ **Important**: If you lose the secret, you must create a new one. The old one cannot be recovered.

## Step 3: Add Microsoft Graph Permissions

1. In your app's page, click **API permissions** (left sidebar).
2. Click **+ Add a permission** → **Microsoft Graph**.
3. Select **Application permissions** (NOT delegated).
4. Search for and select one of:
   - **`Sites.Selected`** (recommended, least privilege) — the app can only access SharePoint sites you explicitly grant it.
   - **`Sites.Read.All`** (simpler, broader) — the app can read all SharePoint sites in your tenant.

   **Recommendation**: Use `Sites.Selected` for security. Using `Sites.Read.All` grants broader access but is simpler to set up if your tenant is small and fully trusted.

5. Click **Add permissions**.

## Step 4: Grant Admin Consent

1. In **API permissions**, look for the permission you just added.
2. Click **Grant admin consent for [Tenant Name]** (requires a Global Admin or SharePoint Admin role).
3. Confirm the consent prompt.

The permission status should now show a green checkmark.

## Step 5: Grant the App Access to Your SharePoint Site (if using `Sites.Selected`)

⚠️ **Only needed if you chose `Sites.Selected` in Step 3.** Skip if you chose `Sites.Read.All`.

When you first link a SharePoint folder in the Lab Copilot app, you will get back a `site-id` in the response. Run this one-time command to grant your app access to that specific SharePoint site:

```bash
curl -X POST \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  https://graph.microsoft.com/v1.0/sites/<site-id>/permissions \
  -d '{
    "roles": ["read"],
    "grantedToIdentities": [{
      "application": {
        "id": "<AZURE_CLIENT_ID>",
        "displayName": "Lab Copilot Sync"
      }
    }]
  }'
```

Where:
- `<ACCESS_TOKEN>`: Obtain by signing into [Microsoft Graph Explorer](https://developer.microsoft.com/graph/graph-explorer) and copying the access token from the auth header.
- `<AZURE_CLIENT_ID>`: Your app's Application (client) ID from Step 1.
- `<site-id>`: Returned by the Lab Copilot app when you link a folder.

Once this succeeds (HTTP 201), the app can read documents from that SharePoint site.

## Step 6: Fill in Environment Variables

Add these to your `.env.local` file (copy from `.env.local.example` if not already there):

```
AZURE_TENANT_ID=<your tenant id from Step 1>
AZURE_CLIENT_ID=<your app's client id from Step 1>
AZURE_CLIENT_SECRET=<your client secret from Step 2>
```

## Troubleshooting

### "No se pudo resolver el enlace de SharePoint" (Can't resolve sharing link)

- Verify the link is a **folder** sharing link (not a file).
- Check that your app has read access to the SharePoint site.
- If using `Sites.Selected`, ensure you ran Step 5 and the command succeeded.

### Permission errors in the app logs

- Confirm admin consent was granted in Step 4.
- If using `Sites.Selected`, verify the site permission grant from Step 5 completed.
- Check the client secret has not expired (Step 2); if expired, create a new one and update `.env.local`.

### Sync fails with "Failed to download item content"

- Ensure the PDF file is not corrupted or locked in SharePoint.
- Try syncing a simpler PDF first to rule out file-specific issues.

## Next Steps

1. Restart your development server (`npm run dev`) after adding env vars.
2. Open a project in the Lab Copilot app.
3. Paste a SharePoint folder link in the "Vincular carpeta" (Link Folder) panel.
4. Click "Sincronizar ahora" (Sync Now) to sync documents.
