# Publishing Word documents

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

Removing or renaming a document stops generating that page but the current FTPS deployer does not delete old server files. Old listing entries disappear on the next deployment, but old article and image URLs may remain accessible until an administrator removes them or sets redirects. Coordinate removal separately; do not assume a deleted document removes a published URL.
