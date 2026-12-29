# Test site deployment

The workflow uploads the static review site to the root of the staging-only FTP account using explicit FTPS, with TLS certificate and hostname verification and encrypted data transfers. It runs only for the test branch and stays disabled until configured. It overwrites matching site files but does not delete old files or upload .htaccess. Uploads are not atomic: visitors may briefly see a mixed version, and failed uploads may leave partial changes.

1. Rotate the FTP password if it was shared in chat. Do not put it in this repository.
2. Confirm the account staging-deploy@test.2cqr.in is restricted to the document root /home3/twocqrin/test-2cqr/public, that its login root maps to that folder, and that explicit FTPS at cpanel-sh100.webhostingservices.com:21 has a trusted certificate valid for that hostname. Test the restriction and connection before deployment.
3. Review all website files and images for secrets, customer information, and public-release suitability before uploading to the public repository.
4. Create a GitHub environment named staging in Settings > Environments. Add the environment secret STAGING_FTPS_PASSWORD there. Do not print or share its value.
5. Add repository variable STAGING_DEPLOY_ENABLED with value true under Settings > Secrets and variables > Actions > Variables only when ready to deploy. GitHub environment protections depend on plan and repository settings; verify access and protections.
6. Commit the reviewed site, workflow, and script on test and push only test. If enabled, the push deploys; otherwise enable the variable after pushing and use Actions > Deploy staging > Run workflow on test.
7. Check the Actions run and https://test.2cqr.in, including assets and pages. If TLS verification fails, ask the host for a valid matching hostname and certificate; do not disable verification. Confirm production remains unchanged.

The workflow uploads index.html, style.css, site.js, report.js, data/ and i/ only, with no deletion. Existing .htaccess and other server files are untouched. Keep a backup and use a staging-only credential: anyone able to modify workflow code on test and run it with the environment secret could misuse it. The current forms are demos and do not submit data. Production deployment is not configured.
