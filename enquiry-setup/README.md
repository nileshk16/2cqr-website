# Bluehost staging: enquiry email

The code is prepared but has not been deployed or tested on Bluehost. It saves no enquiries. Gmail accepting a message does not guarantee final delivery. Keep the existing staging review in demo mode until a separate staging test is ready.

## Before installation

1. Revoke the exposed ICS Gmail app password, create a replacement and update ICS securely. Never put passwords in the repository or chat.
2. Confirm the staging document root in Bluehost/cPanel; do not assume it matches another site's root. Confirm PHP 7.4 or later, the PHP OpenSSL extension and outbound SMTP STARTTLS access to `smtp.gmail.com:587`. PHPMailer dependencies must support the installed PHP version.
3. The handler counts requests by `REMOTE_ADDR` and does not trust forwarded headers. If a reverse proxy makes all visitors appear to have the same address, the per-address limit will be shared. Arrange trusted client-IP handling at the web server or an edge rate limit before going live; do not simply trust public forwarded headers. The file-based limiter assumes a single server with a shared, lockable filesystem. It limits validly structured requests to 5 per address per 10 minutes and 100 overall per hour; reaching the limit blocks further submissions until the window resets.

## Install on staging

1. Create `2cqr-enquiry` beside (not inside) the document root. For a document root `/example/public`, the private directory is `/example/2cqr-enquiry`. Confirm it cannot be served by any website or alias. Restrict access to the hosting account and PHP process.
2. Download a compatible stable PHPMailer release ZIP from https://github.com/PHPMailer/PHPMailer/releases. In cPanel File Manager, upload it into the private `2cqr-enquiry` directory, extract it there, and rename the extracted release directory to `PHPMailer`. Confirm these three files exist: `2cqr-enquiry/PHPMailer/src/Exception.php`, `PHPMailer.php`, and `SMTP.php` in the same `src` directory. The handler loads them directly; Composer is not needed. Keep the downloaded library current, using official releases.
3. Copy `enquiry-setup/config.example.php` to that directory as `config.php`. Fill in the Gmail address and new app password. The initial recipient is `nileshkumark.2cqr@gmail.com`; add more to the recipients array later. Restrict file permissions and ensure PHP can read it. The private directory must also be writable by PHP for `rate-limit.json` and must support file locking. Do not make it publicly accessible.
4. The staging workflow explicitly uploads `public/enquiry.php` to the staging document root. It does not upload the private config or PHPMailer folder. The handler validates submissions server-side.
5. The staging workflow also uploads `enquiry-setup/test-enquiry.html` and a copy of `public/site.js` named `enquiry-test.js`. After a successful staging deployment, visit `/test-enquiry.html` over HTTPS to use this isolated test form. The review copy remains a demo. The separate production workflow does not enable these staging-only uploads.

## Test and troubleshoot

The active SMTP handler also supports an optional Cloudflare Turnstile check. To enable it, add the public site key as `data-check="SITE_KEY"` on the `<html>` element of every page that sends enquiries, then set the matching `turnstile_secret` in the private configuration. PHP's cURL extension and outbound HTTPS access are required. Enable both sides together: a configured secret rejects submissions without a valid token, and an unavailable verification service returns an error. The browser check is disabled when no public key is present. Test both successful and failed submissions before enabling it on staging.

- Enter test-only data and submit. Check the confirmation and the actual inbox, including spam. Check that the message includes name, phone, optional email, remarks, sector and page, and that Reply-To works when an email is supplied.
- Submit invalid fields and verify rejection.
- With only test traffic, make more than five validly structured attempts from one address within ten minutes and confirm HTTP 429 and the wait message. Wait for the window to expire; do not delete limiter state while live traffic is present.
- Temporarily configure an incorrect app password for staging only and verify the form reports failure, then restore it. Without a database or retry queue, failed submissions are not retained. Monitor server errors without logging passwords, tokens or customer information.
- A 503 can indicate missing private configuration/dependencies, unwritable rate-limit state, or SMTP failure. Check server logs without exposing secrets.
- Only prepare a production release after staging verification and user approval. Use a separate production config; do not copy staging credentials into publicly accessible files.

The honeypot and file-based limits provide basic protection only; automated spam can still reach the form.
