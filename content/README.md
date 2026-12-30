# Publishing Word documents

For step-by-step instructions, see [Publishing website content from Word](../PUBLISHING-WORD-CONTENT.md).

Add a `.docx` file to `content/blog/`, `content/case-studies/`, or `content/portfolio/` on the `test` branch. The staging action generates static pages and uploads them. Review on staging, then merge to `main`; production generates the pages again from the same documents. Builds fail before upload if an input is invalid. Existing deployment environment settings still apply.

Use a descriptive filename: `rfid-conveyor-systems.docx` becomes `/rfid-conveyor-systems/`. The first text paragraph is the title. Add these separate paragraphs in the document (they are not displayed in the article):

```
Date: 2026-12-30
Meta Description: A brief search description of the article.
Category: Technology
Img Alt Tag: Description of the first image
Slug: rfid-conveyor-systems
```

Date must use YYYY-MM-DD; meta description is required. Category is required for blog posts and must be Business, Knowledge, Retail, or Technology. Slug and image alt text are optional; the filename and title are the defaults. Use Word's Heading 1/2/3 styles and embedded PNG, JPEG, GIF, or WebP images. Paragraph text, bold and external hyperlinks are supported. Review output: tables, lists, complex formatting, image placement, internal bookmarks and non-embedded images are not fully supported. Word metadata keywords are not published. Existing template pages currently carry a noindex directive; generated pages retain it.

If changing the document itself is inconvenient, place a matching `.json` file next to it, for example `rfid-conveyor-systems.json`, containing `{"date":"2026-12-30", "description":"Short description", "category":"Technology"}`. JSON values override document metadata. Optional fields are `slug`, `title`, and `image_alt`. Keep the slug stable when editing to avoid changing URLs.

Run `python tests/test_document_import.py` to test the importer. Run `python scripts/generate_content.py` only in a clean copy of the repository: it writes generated pages and modifies listing files under `public/` and deliberately refuses to overwrite existing paths. Generated files are build output, not committed back to Git. For the supplied sample, add the missing date and category and apply heading styles before uploading; the first embedded image is used on the listing.

After generated-file tracking has been established by a successful deployment, removing a document removes its listing card and its tracked generated page and images on the next deployment. Renaming a slug removes the old page; add a redirect separately if the old URL must continue working. Cleanup only removes previously tracked generated files whose server contents still match the last successful deployment, and never removes a file included in the current site build. If a tracked server file has been changed separately, deployment stops for review.

On the first deployment with tracking enabled, existing files are recorded but no older untracked files are deleted. The three earlier sample URLs are explicit redirect files, so they are retained. Tracking is maintained separately for staging and production. A failed deployment may leave partially updated files; rerun it after resolving the error.
