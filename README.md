# Service Ping

Service Ping tracks appliances, warranty documents, and service dates. The private beta signs in with Neon Auth. Appliance records and photos in this build are saved in the current browser under the signed-in account.

## Run locally from GitHub

Clone the repository and run these commands from its root with Node.js installed.

~~~sh
npm ci
npm run dev
~~~

Open <http://localhost:5173/>. The standalone preview uses browser storage. In Windows PowerShell, use `npm.cmd` if `npm` is blocked by the local script policy.

## Run with Neon Auth

Create `.env.beta` next to `package.json` and set `VITE_NEON_AUTH_URL` to your branch's Neon Auth URL. Stop the standalone server with **Ctrl+C**, then start beta mode.

~~~sh
npm run dev -- --mode beta
~~~

After an administrator adds your email address, open the app and select **Create account** to activate your access. Use **Forgot password?** to recover it later. See [the database schema](db/Service-Ping-Neon-Schema.sql) for the planned cloud storage tables and policies.

## Test appliance setup

1. Choose a few appliances, or use **Other** and enter an optional name. Save your selection and confirm that the same appliances appear after reloading.
2. Open an appliance to add a description, room or service date. Check the **Reminders** page. **Archive** keeps the appliance under **Archived**. **Delete** removes it after confirmation.
3. Open **Air Conditioner** and select **Scan photo → Upload photo**. Open **samples/warranty-card.jpg**. Check the highlighted purchase date **31 Jan 2026**, main warranty end **31 Jan 2027**, and compressor warranty end **31 Jan 2036**. Review the dates before saving.
4. In the same appliance, select **Scan barcode → Upload barcode photo**, then **samples/barcode.png**. The form should show **8901234567890**. Save and reopen the appliance to check the code and warranty photo. If an image has multiple codes, select the one you want to save.
5. In Chrome DevTools, enable the device toolbar and check 360, 390 and 412 px widths. On your Android test device, open the local app through port forwarding and try the camera in both scan modes.

Photo reading works from visible English text. Undetected fields remain editable. Dates inferred from a printed warranty term are highlighted for review. Barcode and QR reading runs in the browser. A scanned code is saved as text and the original warranty photo stays attached to the appliance. One reference photo is stored per appliance as a compressed JPEG.

If PowerShell cannot find `npm.cmd`, check that Node.js is installed under `C:\Program Files\nodejs` and run the commands from the new terminal. If Vite reports that port 5173 is in use, stop the earlier Vite terminal and rerun the command.
