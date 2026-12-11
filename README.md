# Service Ping

Service Ping tracks appliances, warranty documents, and service dates. The private beta signs in with Neon Auth and saves appliances and photos to the account’s Neon database. The standalone preview stores data in the browser.

## Run locally from GitHub

Clone the repository and run these commands from its root with Node.js installed.

~~~sh
npm ci
npm run dev
~~~

Open <http://localhost:5173/>. The standalone preview uses browser storage. In Windows PowerShell, use `npm.cmd` if `npm` is blocked by the local script policy.

## Run the Neon beta

Create `.env.beta` next to `package.json` with the Auth and Data API URLs from the same Neon branch. Apply [the database schema](db/Service-Ping-Neon-Schema.sql) when setting up a fresh database. Stop the standalone server with **Ctrl+C**, then start beta mode.

~~~dotenv
VITE_NEON_AUTH_URL=https://<auth-host>/app/auth
VITE_NEON_DATA_API_URL=https://<data-api-host>/app/rest/v1
~~~

~~~sh
npm run dev -- --mode beta
~~~

If signup is enabled on the branch, select **Create account**, then sign in with your email and password. Use **Forgot password?** for account recovery. Neon Auth supplies a session token to the Data API, and PostgreSQL row-level policies scope reads and writes to the signed-in account.

## Test appliance setup

1. Choose a few appliances, or use **Other** and enter an optional name. Save your selection and confirm that the same appliances appear after reloading.
2. Open an appliance to add a description, room or service date. Check the **Reminders** page. **Archive** keeps the appliance under **Archived**. **Delete** removes it after confirmation.
3. Open **Air Conditioner** and select **Scan photo → Upload photo**. Open **samples/warranty-card.jpg**. Check the highlighted purchase date **31 Jan 2026**, main warranty end **31 Jan 2027**, and compressor warranty end **31 Jan 2036**. Review the dates before saving.
4. In the same appliance, select **Scan barcode → Upload barcode photo**, then **samples/barcode.png**. The form should show **8901234567890**. Save and reopen the appliance to check the code and warranty photo. If an image has multiple codes, select the one you want to save.
5. In Chrome DevTools, enable the device toolbar and check 360, 390 and 412 px widths. On your Android test device, open the local app through port forwarding and try the camera in both scan modes.

Photo reading works from visible English text. Undetected fields remain editable. Dates inferred from a printed warranty term are highlighted for review. Barcode and QR reading runs in the browser. A scanned code is saved as text and the original warranty photo stays attached to the appliance. One reference photo is stored per appliance as a compressed JPEG.

If PowerShell cannot find `npm.cmd`, check that Node.js is installed under `C:\Program Files\nodejs` and run the commands from the new terminal. If Vite reports that port 5173 is in use, stop the earlier Vite terminal and rerun the command.
