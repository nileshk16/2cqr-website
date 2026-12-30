# Publishing website content from Word

Use this guide to add, update, or remove blog posts, case studies, and portfolio projects on the rebuilt 2cqr website. The publishing process uses the repository's `test` branch for staging and the `main` branch for production.

> The automatic server cleanup described below is prepared in the project but must be pushed and deployed before it will work. Staging and production need a successful deployment with tracking enabled before either environment can clean up its own tracked pages.

## 1. Prepare the Word document

Save the file in **.docx** format. Use the first text paragraph as the page title. Add the following details as separate paragraphs near the beginning:

```text
RFID Conveyor Systems: Applications Across Industries
Date: 2026-12-30
Meta Description: Learn how RFID can help track items moving through conveyor systems.
Category: Technology
Slug: rfid-conveyor-systems-example
Img Alt Tag: RFID reader installed beside a conveyor
```

- **Date** is required for every content type. Use `YYYY-MM-DD`.
- **Meta Description** is required for every content type. It is a short description for search engines.
- **Category** is required for blog posts. Use exactly `Business`, `Knowledge`, `Retail`, or `Technology`. Case studies and portfolio projects do not need a category.
- **Slug** is optional. It determines the page address; for example, the slug above produces `/rfid-conveyor-systems-example/`. Use lowercase letters, numbers, and hyphens. If omitted, it is derived from the filename. Pick a unique slug that does not conflict with an existing page.
- **Img Alt Tag** is optional. It supplies alternative text for embedded images. Without it, the title is used.

These metadata paragraphs are not displayed in the article. Use Word's **Heading 1**, **Heading 2**, and **Heading 3** styles for headings. Normal paragraphs, bold text, external links, and embedded PNG, JPG, GIF, or WebP images are supported. The first embedded image is also used on the listing card. Check complex formatting, bullet lists, tables, image placement, and links in the preview; they may need adjustment. The converter does not publish metadata keywords.

## 2. Add a document to staging

1. Open [the website repository on GitHub](https://github.com/nileshk16/2cqr-website) and select the **`test`** branch.
2. Open the folder that matches the content:
   - `content/blog/` for blog posts
   - `content/case-studies/` for case studies
   - `content/portfolio/` for portfolio projects
3. Choose **Add file → Upload files**, select the `.docx`, and commit the upload to the `test` branch. You can also add the file with GitHub Desktop and push `test`.
4. Open [Actions → Deploy staging](https://github.com/nileshk16/2cqr-website/actions/workflows/deploy-staging.yml) and wait for the run for your commit to finish. It generates the pages and then uploads the site. A successful commit alone does not mean deployment succeeded.
5. Open [test.2cqr.in](https://test.2cqr.in/), visit the relevant listing, and open the new entry. Check its title, date, headings, text, image, links, and page address. Refresh the page if you see the previous version.

The workflow needs the existing staging deployment configuration to be enabled. A failed generation step stops deployment; open the failed step in Actions to read its error.

## 3. Edit an existing page

Edit the original Word document and upload it to the **same folder with the same filename** on `test`. Keep its slug unchanged to preserve the existing page address. Commit and push, check the Actions run, and review the updated page on staging. If you change the slug, the old URL will change; plan a redirect if people need the old link.

## 4. Remove a page

Delete the source `.docx` from its content folder on `test`, commit and push the change, and wait for staging deployment. The listing card disappears. With the new cleanup code deployed and tracking established for that environment, the deployer also deletes its tracked generated page and images. It checks the server file against its last recorded version before deletion; if it differs, the deployment stops for review.

The first deployment using cleanup establishes tracking and **does not delete older untracked files**. Files from before tracking may need separate removal. The three earlier sample URLs are intentional redirects and remain in place. Staging and production each maintain their own tracking record. If the cleanup code has not yet been deployed, deleting a document only removes its listing entry; the old page can remain accessible by its direct link.

## 5. Publish reviewed changes

Once the content looks right on staging, merge the reviewed changes from `test` into `main` using your team's normal Git workflow. Check the **Deploy production** Actions run, then verify the public site. Production deployment must be enabled and configured; merging alone does not prove that the upload succeeded. All changes included in the merge—not just the document—are part of the production update.

The current page template contains a `noindex` setting. Confirm the intended search-engine settings before publishing content to production.

## Troubleshooting

- **No new card:** Confirm the document is in the correct folder on `test`, then check that the staging Actions run succeeded and refresh the listing.
- **Build failed:** Open **Generate document content** in the Actions run. Check the required date, description, blog category, `.docx` format, and unique slug.
- **Formatting looks wrong:** Apply Word heading styles and review unsupported elements. Update the original document and deploy again.
- **Old page remains after deletion:** Confirm cleanup was deployed and tracking had already been established in that environment. Older untracked files and separately changed server files are not automatically removed.
- **Cleanup failed:** Read the deploy log. A changed server file requires review; do not manually alter or delete unrelated site files.

For technical details and optional JSON metadata, see [content/README.md](content/README.md).
