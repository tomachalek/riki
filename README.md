# Riki

Riki is a Wiki-ish application intended to users who write their texts/knowledge bases/etc. in a form
of Markdown files stored in a local filesystem directory structure. The name stands for *read only
 wiki* which may sound strange but the truth is that Riki just presents your data via web.

## Recommended workflow

While it is perfectly OK to move and copy your files around, this may soon lead to
chaos. The best way to work with riki is to create a Mercurial or Git repository
in your Riki data directory and upload your files by pushing them via one of the versioning
systems. It will allow you to keep track of changes and also to automatize some data deployment tasks.

In Mercurial you can define a series of actions ('hooks') which trigger whenever you
push your changes. Following configuration ensures that your data are updated and indexed once
you push from your local repository.

```
[hooks]
changegroup =
changegroup.update_data = hg update
changegroup.fulltext = /var/www/riki/search.py --data-dir /var/opt/riki/data -x /var/opt/riki/srch-index
```

## Editing pages via web

Riki can optionally edit pages directly in a browser (raw Markdown). Each save is committed
to the Mercurial repository in the data directory and the page is re-indexed in the fulltext index.
New pages can be created by opening a non-existing page and clicking "create this page".

**Riki has no authentication** - enable editing only if the access is restricted otherwise
(e.g. by a proxy server or a local network). In the configuration:

```json
{
  "enableEditing": true,
  "hgCommitUser": "Riki <riki@localhost>"
}
```

If `hgCommitUser` is not set, Mercurial's own configuration (`ui.username`) is used. The process
running Riki must have write access to the data directory (including `.hg`) and to the search index.
Commits made via the web stay in the server repository - don't forget to `hg pull` them into your
local clones.

Note: the fulltext index requires a full rebuild (`search.py` without `-f`) once after upgrading
to this version. A single file can be re-indexed via `search.py -f path/to/file.md`.

### Uploading files

With editing enabled, the side panel of a page also contains an upload form which stores a file
(images, PDF, txt, json, xml, yaml) into the directory of the current page. Each upload is committed
to the Mercurial repository. Uploaded PDF (and txt) files are added to the fulltext index - PDF text
extraction requires the `pypdf` package (scanned PDFs without a text layer cannot be searched).
`search.py` indexes PDF files found in the data directory as well.

The maximum file size is set via `"uploadMaxSizeMb": 50` (default 50). When running behind
Nginx, raise its `client_max_body_size` (default 1 MB) accordingly.

## Tips

### Transforming a directory into a picture gallery

Put the following in the directory's `metadata.json` file:

```json
{"directoryType": "gallery"}
```

### Setting a directory's background color

Set `backgroundColor` in a directory's `metadata.json` to change the background of the main
content area for pages, the directory index or a gallery in that directory.

```json
{"backgroundColor": "#fff4de"}
```

Use a hex color in `#RGB` or `#RRGGBB` format. Missing or invalid values keep the default
background. Each subdirectory uses its own metadata. Restart Riki to reload cached metadata.

### Previews of external links

With `linkPreviewCacheDir` set in the configuration, hovering an external link shows a popup
with the target page's title, description and image (taken from its OpenGraph/meta tags).
Riki fetches each link once and caches the result (30 days; failures for 1 day) including
downscaled images, so browsers load everything from Riki itself.

```json
{
  "linkPreviewCacheDir": "/var/opt/riki/link-preview-cache"
}
```

By default, links pointing to loopback/private network addresses (e.g. a NAS or a router in
your LAN) are not previewed, as the preview service could otherwise be used to probe your local
network by anyone with access to Riki. If Riki is accessible only from your network,
you can enable them via `"linkPreviewAllowPrivate": true`.

### Link cards

A list of links can be rendered as a grid of cards (image, title, description, your note).
Just put the following comment right before the list:

```markdown
<!-- riki:link-cards -->
* [Some article](https://example.com/article) - my note about it
* <https://example.com/other>
* Tools
    * [Tool A](https://example.com/a): nested lists are supported
```

Items starting with an external link become cards (text after the link becomes the card's note,
a leading separator like ` - ` or `: ` is removed). Nested lists are rendered flat; items without
a leading external link (e.g. a group name like *Tools* above) are kept as full-width labels.
Link cards require `linkPreviewCacheDir` to be set.

### Emoji

Emoji shortcodes like `:worried:`, `:sunglasses:`, `:+1:` or `:tada:` are replaced by the
respective emoji characters (GitHub/Slack-style names work). They are rendered by the reader's
system emoji font, so no images or external services are needed.

### Directory index

There is no need to include `index.md` into each directory. In case Riki does not found one,
it automatically displays a list of containing files.


## Requirements


* Python 3.6+
* an HTTP proxy server

