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
   - Click **Add script property** again. Property: `REVIEW_TO`. Value: every reviewer's email, separated by commas. Without it, only you get the review emails.
6. Click **Save script properties**.
7. Click **Deploy**, then **New deployment**.
8. Click the gear next to "Select type" and choose **Web app**.
9. Set **Execute as** to **Me**.
10. Set **Who has access** to **Anyone**.
11. Click **Deploy**.
12. If Google asks you to authorize, choose your shaunsmith@conington.org account and click **Allow**. It needs permission to use the spreadsheet, save photos in Drive, and send email.
13. Copy the **Web app URL**. It ends in `/exec`.

Send that URL back. That is the only thing we need from you. Do not send the secret back.

## Instant team email

After an application is saved in Redis (and its photos are stored), the site can POST one JSON notice to an outside webhook so the team gets an email right away. The applicant still sees the same success message. If the webhook is unset, slow, or down, the application stays saved and the submit still succeeds.

Set these on the server only. Do not prefix them with `NEXT_PUBLIC_`, and do not commit the values.

- `PROMENADE_WEBHOOK_URL` — where to POST the notice. When this is unset, nothing is sent.
- `PROMENADE_WEBHOOK_KEY` — secret sent with the notice.
- `PROMENADE_WEBHOOK_KEY_HEADER` — optional header name. It defaults to `Authorization`. For `Authorization`, the value is `Bearer` plus the key. Any other header name receives the key as-is.

The notice goes out after the applicant's response, and it gives up after 5 seconds. A failure is logged without the key or the applicant's details. The JSON body is `{ type: "promenade-application", id, submittedAt, firstName, lastName, email, businessName, phone, whatYouSell, website, facebook, instagram, otherSocial, logoUrl, productPhotoUrls, vendorAgreement, promotion, spots }`, using the same stored text and public photo URLs as the saved record.
