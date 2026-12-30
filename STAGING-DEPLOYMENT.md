# 2cqr website staging handover

This repository contains the static 2cqr website review copy. The enquiry forms are demos. The deployment described here is for https://test.2cqr.in. The live WordPress site has a separate release process.

## Start here

- Deployment repository: https://github.com/nileshk16/2cqr-website
- Deployment branch: test
- Team upstream, if configured: https://github.com/vikrant145/2cqr-website
- Actions: https://github.com/nileshk16/2cqr-website/actions
- Workflow: .github/workflows/deploy-staging.yml
- Upload script: .github/scripts/deploy_staging.py

For a new checkout:

```powershell
git clone --branch test https://github.com/nileshk16/2cqr-website.git
Set-Location 2cqr-website
```

For an existing checkout, run these checks before editing or pushing:

```powershell
git status -sb
git remote -v
git branch -vv
git ls-remote --heads origin test
```

Confirm that the current branch is test and both origin URLs point to nileshk16/2cqr-website. There have been multiple local clones, and one previously pointed at Vikrant's repository. Use the fork as origin. With a clean working tree on test, sync using git pull --ff-only origin test. If Git reports divergence or uncommitted changes, inspect them before proceeding. Preserve local work and avoid force pushes.

## Give the agent access

Open the fork's local checkout as the agent's workspace. The maintainer needs write access to the fork and must sign in to Git on that machine with their own GitHub account. The agent needs permission to edit the checkout, run Git, and reach GitHub. Never paste a GitHub token, FTPS password, or website password into the agent chat.

Ask the agent to read this guide and explicitly authorize the push when you want the change deployed. The agent can pull, edit, preview, commit, push to test, and check the Actions run. GitHub Actions performs the server upload using the existing staging secret. Routine deployments require no manual upload in cPanel. If the agent cannot sign in to the protected staging website, the maintainer can verify the pages and images in their browser while the agent checks the workflow result.

## Make and deploy a change

1. Make the requested edits and preview locally with python -m http.server 8000, then open http://localhost:8000. Check changed pages, images, and navigation.
2. Review git status and git diff. Stage the intended files by path, then inspect git diff --cached. This repository is public. Keep credentials, customer records, and assets that aren't approved for public release out of commits.
3. Commit with a descriptive message and run git push origin test. A local commit alone does not deploy. Never push staging work to main or upstream.
4. Find the Actions run for that commit. Wait for the deploy job and FTPS upload step to succeed, then sign in to the test site and check the changed pages. For an image check, open /i/9.webp (logo) and /i/524.webp (hero) directly. Record the commit, run link, and what you could verify.

## GitHub and Bluehost configuration

- In the fork's Settings → Secrets and variables → Actions → Variables, set repository variable STAGING_DEPLOY_ENABLED to true. The workflow checks this at job level. An environment variable or secret with the same name will not enable it.
- In Settings → Environments, use the staging environment and restrict its deployment branches to test. Store the current deployment password as environment secret STAGING_FTPS_PASSWORD. The recipient needs their own authorized GitHub access and separate staging website login. Transfer credentials through the team's secure channel.
- The staging-only FTPS account is staging-deploy@test.2cqr.in. It connects to cpanel-sh100.webhostingservices.com on port 21 using explicit TLS with certificate verification. Its login root maps to /home3/twocqrin/test-2cqr/public. The alternate name ftp.2cqr.in previously resolved through Cloudflare and did not accept the runner's FTPS connection.
- Keep one repository workflow responsible for this staging directory. Anyone who can change and run the staging workflow may gain access to its deployment credential.

## Understand the upload and diagnose failures

The script deploys i/, data/, style.css, site.js, report.js, and index.html in that order. It logs the number of changed files and the filename for each transfer. It stores file hashes in .2cqr-deploy-checksums.json on the server after a successful upload. The first run without a manifest uploads every file. Later runs skip matching hashes. A failed write after the manifest is invalidated can cause a full upload on the next run. The uploader does not clean up removed assets or change .htaccess, and files become visible as they arrive.

- **No run:** Verify the commit is on the fork's remote test branch and Actions is enabled.
- **Skipped job:** Check the repository variable and the branch. A fresh test push triggers another attempt after changing settings. To trigger without modifying the site, use git commit --allow-empty -m "Trigger staging deployment" followed by git push origin test.
- **Queued job:** Check for another staging deployment still running. The workflow serializes deployments.
- **FTPS failure:** Open the upload step and locate the first error. A connection error happens before login. A certificate error needs a valid hosting endpoint. An authentication error calls for checking the staging environment secret and account. Keep certificate verification enabled.
- **HTTP 401:** Sign in with the staging website login to verify rendering. A successful Actions upload and an unauthenticated 401 do not establish that the page or images render. If an image is still broken after a successful run, check its direct URL while signed in and compare the filename and case with the repo.
- **Rollback:** Coordinate with the site owner, then revert the relevant commit on test and push the revert. Files introduced by the reverted commit may still exist remotely because deployment does not delete assets.

Suggested first prompt for the receiving agent: "Read STAGING-DEPLOYMENT.md. Verify the checkout and remote, make the requested change on test, then report the commit, Actions result, and what you verified on test.2cqr.in."
