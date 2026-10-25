# Set up the Promenade application script

The website saves each application in Redis and shows the form when that store is available. This script is an optional extra copy. Set `PROMENADE_SCRIPT_URL` only if you also want a row in the Google Sheet and the applicant email.

Do this while you are signed in to Google as shaunsmith@conington.org.

The spreadsheet and the photos folder are already in your CONington 2027 Drive folder. You do not need to create them, and you do not need to paste their ids. They are already in the script.

1. Open https://script.new
2. If you see sample code, select it all and delete it.
3. Open `scripts/promenade-vendor-application.gs` from this project, select the whole file, and paste it into the script editor.
4. Click the gear icon, **Project settings**.
5. Under **Script properties**, click **Add script property**.
   - Property: `SCRIPT_SECRET`
   - Value: the secret you were sent. Paste it exactly.
6. Click **Save script properties**.
7. Click **Deploy**, then **New deployment**.
8. Click the gear next to "Select type" and choose **Web app**.
9. Set **Execute as** to **Me**.
10. Set **Who has access** to **Anyone**.
11. Click **Deploy**.
12. If Google asks you to authorize, choose your shaunsmith@conington.org account and click **Allow**. It needs permission to use the spreadsheet, save photos in Drive, and send email.
13. Copy the **Web app URL**. It ends in `/exec`.

Send that URL back. That is the only thing we need from you. Do not send the secret back.
