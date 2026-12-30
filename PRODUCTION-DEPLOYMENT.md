# 2cqr production deployment guide

This guide describes the production workflow currently defined in `.github/workflows/deploy-production.yml`. It is a deployment plan, not confirmation that production hosting, credentials, or the first launch are configured or tested.

## Important: first launch

The current live site uses WordPress. Uploading the rebuilt static site into the same web root can affect the existing site and its dashboard. Before the first production release, the site owner and hosting administrator must:

1. Back up and verify the WordPress files, media, database, and server configuration, and establish a tested restore process.
2. Decide whether WordPress will remain available, and confirm the hosting location and access needed for it. Do not assume `/wp-admin` will remain accessible after the switch.
3. Confirm the production FTPS account's exact login root maps to the intended production directory. The upload script writes relative to that root. Test this with the hosting administrator without exposing credentials.
4. Check the production server's routing, `.htaccess`, HTTPS, redirects, and existing files. The deployer does **not** upload `.htaccess`, remove the old WordPress installation, or automatically configure the server.
5. Check search-engine settings: the current static templates include `noindex,nofollow`, and the repository's `public/robots.txt` and server headers may also restrict indexing. Decide and implement the intended production settings before launch.
6. Arrange and test production enquiry handling separately. The normal production upload excludes `api/`, `enquiries/`, private configuration, and PHP files. A successful static upload does not establish that forms or enquiry reports work.
7. Agree on a launch window and rollback procedure. The uploader writes files individually, so visitors can briefly see a mixture of old and new files. It is not an atomic release.

Do not enable or run production deployment until these items are resolved and the owner approves the launch. The staging site is a separate environment and does not prove production is ready.

## How the workflow works

- Repository: https://github.com/nileshk16/2cqr-website
- Production branch: `main`
- Workflow: `.github/workflows/deploy-production.yml`
- Actions page: https://github.com/nileshk16/2cqr-website/actions/workflows/deploy-production.yml
- GitHub environment: `production`

A push to `main`, or a manual workflow run on `main`, starts the workflow. The job runs only when the repository variable `PRODUCTION_DEPLOY_ENABLED` is exactly `true`. It checks out the selected commit, generates document-based content, and uploads eligible files from `public/` over explicit FTPS on port 21. The configured account is `production-deploy@2cqr.in`; the server host and password are configured in GitHub. The upload script uses TLS certificate verification.

The workflow file on `main` is authoritative for a particular run. Local changes, including the generated-file cleanup feature if it has not yet been merged, do not take effect on GitHub until they are committed and pushed to that branch.

## One-time GitHub and hosting setup

A repository and hosting administrator should set up and verify:

- Under **Settings → Secrets and variables → Actions → Variables**, repository variable `PRODUCTION_DEPLOY_ENABLED`. Leave it disabled until launch is approved; set it to `true` only when ready.
- A `production` environment under **Settings → Environments**, restricted to the `main` branch. Configure required reviewers if the team wants a release approval there.
- Variable `PRODUCTION_FTPS_HOST` with the verified production FTPS endpoint, available to the workflow through the GitHub Actions `vars` context. The workflow does not contain a default production host.
- Environment secret `PRODUCTION_FTPS_PASSWORD` for the production account. Do not put passwords, API keys, or other secrets in commits, documents, chat, or screenshots.
- The `production-deploy@2cqr.in` FTPS account, its permissions, and its exact login root with the hosting administrator. Limit its access to the intended deployment directory.

Confirm that the GitHub repository, Actions, branch restrictions, environment rules, server paths, and account are correct before enabling deployment. Do not assume the staging FTPS account or staging password can be reused for production.

## Normal release

1. Make changes on `test` and verify the staging Actions run, website pages, images, and any affected functionality. For document publishing, see [Publishing website content from Word](PUBLISHING-WORD-CONTENT.md).
2. Review the exact commits and files that will be merged from `test` into `main`. The merge includes **all** changes in that range, not just the page being released. Resolve differences and obtain the site owner's release approval using the team's process.
3. Merge the reviewed changes into `main` and push to the correct repository. A push triggers the workflow if it is enabled. If using the manual workflow, choose the `main` branch and the intended commit.
4. Open the [production Actions page](https://github.com/nileshk16/2cqr-website/actions/workflows/deploy-production.yml). Confirm the run matches the intended commit and that the job, document generation, and FTPS upload all succeeded. Complete any configured GitHub environment approval.
5. Check the live site: affected listings and pages, navigation, images, direct URLs and redirects, and affected forms. Check indexing headers and `robots.txt` against the agreed launch configuration. Record the commit, Actions run, and results.

A skipped job, successful merge, or successful upload alone does not confirm the site works correctly for visitors.

## What is uploaded and removed

The uploader reads eligible static files from `public/`, including HTML, CSS, JavaScript, supported image files, fonts, PDF, MP4, text, and XML. It excludes hidden paths, `api/`, `enquiries/`, and `private/`; PHP and `.htaccess` are not uploaded. It uses a checksum manifest on the server to skip unchanged files. Uploads are visible as they happen.

If the generated-file cleanup changes have been merged into `main` and deployed, production maintains its own generated-file tracking. Its first successful deployment establishes tracking without removing older untracked files. Later deployments can remove tracked generated pages and images whose documents were removed, provided the server files still match the recorded version and are not part of the current build. This does not clean up arbitrary old WordPress files or untracked assets. The earlier sample redirects are ordinary static files and remain until managed separately.

## Troubleshooting

- **No run or skipped job:** Confirm the commit is on `main`, Actions is enabled, and repository variable `PRODUCTION_DEPLOY_ENABLED` is `true`. Check environment restrictions and pending approvals.
- **Document generation failed:** Open the generation step and check document metadata, slug collisions, and unsupported inputs. Correct the source and release again; no upload should have started from that failed generation step.
- **FTPS failed:** Read the first error in the upload step. Verify the host, port, TLS certificate, account, secret, and exact server root with the administrator. Do not disable certificate verification.
- **Cleanup refused to delete a file:** Check whether that server file was changed outside the deployment process. Resolve the discrepancy with the site owner before deleting or overwriting anything.
- **Run succeeded but the site is wrong:** Check the deployed commit, browser caching, server directory and routing, affected files, and any WordPress or server configuration still serving the request. A successful upload does not validate the public result.
- **Partial or failed upload:** Files may already have changed. The checksum baseline can be invalidated during an upload, so a retry may upload many files. Inspect the site and coordinate the next step; a rerun is not a rollback.

## Rollback

Coordinate with the site owner before rolling back. Revert the relevant release commit on `main` and deploy the resulting version when a code rollback is appropriate; confirm the resulting Actions run and the public site. Generated files may be cleaned up only under the tracking conditions above, and unrelated or untracked old files are not generally deleted.

If the first launch disrupted the old WordPress site, a Git revert of the static repository alone may not restore its files, database, routing, or server configuration. Use the verified WordPress and hosting backup/restore procedure agreed before launch, then verify the dashboard and public site.
