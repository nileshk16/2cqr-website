# AI handover: deploying the 2cqr website

Give your AI assistant access to the website repository and sign in to GitHub using your own authorized account. The assistant should read the existing deployment guide for each task. The guides do not grant access or configure GitHub by themselves. Never paste passwords, tokens, or FTPS credentials into an AI chat.

## Make a change and deploy to staging

Copy this prompt and replace the description:

```text
Read STAGING-DEPLOYMENT.md and follow it. Make this change: [describe the change].
Test it, then commit and push the intended changes to the test branch of the
configured deployment repository. Check the matching GitHub Actions run and
verify the result on test.2cqr.in. Report the commit, deployment result, what
you verified, and anything you could not verify. Preserve unrelated changes.
```

For a Word document, add: `Read PUBLISHING-WORD-CONTENT.md and use the attached document for [blog/case study/portfolio].`

## Deploy approved changes to production

Use this only after reviewing staging and obtaining the site owner's approval:

```text
Read PRODUCTION-DEPLOYMENT.md and follow it. The changes on staging have been
approved for production. Check the first-launch requirements and compare test
with main; show me the exact commits and files that would be released. Prepare
the release and ask me to approve that specific merge before pushing to main.
After approval, merge the reviewed changes, check the matching production
Actions run, and verify the live site. Report the commit, run, checks, and any
remaining issues. Preserve unrelated work.
```

The agent should stop if the first-launch requirements are unresolved, the release contains unexpected changes, or access is missing. A successful Git push is not proof of a successful deployment. Production may be disabled or require an environment approval in GitHub.

## Check a failed deployment

```text
Read the relevant staging or production deployment guide. Investigate the
failed GitHub Actions run for [branch or commit]. Explain the cause and prepare
a fix. Do not change production or deploy again without my instruction.
```

## Guides

- [Staging deployment](STAGING-DEPLOYMENT.md)
- [Production deployment](PRODUCTION-DEPLOYMENT.md)
- [Publishing Word documents](PUBLISHING-WORD-CONTENT.md)
