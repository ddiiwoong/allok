# Allok — Chrome Web Store listing (English)

English copy for the store listing. The Korean original is `store/LISTING.md`; it stays the primary
listing. In this locale the item is called **Allok (알록)**: the Latin spelling leads so English
readers can find and type it, with the Korean name kept in parentheses. The product's canonical name
is the Korean `알록` in the default locale, and lowercase `allok` remains the spelling used in URLs,
repository and file names.

## How this locale is enabled

A second listing locale is only offered when the uploaded package ships that locale: each locale in
the dashboard corresponds to a `_locales/LOCALE_CODE` directory inside the extension
([listing docs](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)).

That is in place now. The package carries `_locales/ko` and `_locales/en`, the manifest declares
`"default_locale": "ko"` and reads its name and description from message keys, so the dashboard shows
an English locale and the copy below goes there.

`extName` carries the Korean `알록` in **every** locale, and only the order follows the reader:
`알록` for Korean, `Allok (알록)` for English. Since the manifest's `name` is `__MSG_extName__`, this
is also the name shown on the store listing for each locale. Everything else — summary, description,
and the extension's own UI — follows the reader's language too.

The extension's own UI is translated too: the popup and the options page read every string from
`_locales`, so a browser set to English shows an English UI. Only the name keeps its Korean form.

## Product details

### Name

Comes from the manifest, not from this tab — it is `extName` in `_locales/en/messages.json`.

```
Allok (알록)
```

### Summary (132 character limit; the line below is 130)

```
Highlights the words you choose on every page you visit. Seven colors, whole word, regex, per-site off. Never edits the page HTML.
```

### Detailed description

```
Allok highlights the words you choose on every web page you visit.
Add a keyword once and it is already painted the next time you open a page.
Jump between the hits with a keyboard shortcut.

■ Good for
· Skimming a long article or document for the words you are actually after
· Checking the same keywords across many pages — research, job posts, listings, filings
· Spotting error codes or IDs in logs and dashboards

■ Features
· Many keywords, seven colors. Each word gets its own color
· Per keyword: whole word, case sensitive, regular expression
· Whole word works for Korean too — 서울 does not match 서울시
· Alt+Shift+K next hit, Alt+Shift+J previous hit, Alt+Shift+H toggle everything
· The hit you are looking at is painted orange so you can tell it apart
· The number of hits shows on the toolbar icon badge
· Select text on a page and right-click to add it as a keyword
· Choose where it runs — all sites / all but a list / only a list
· Export and import your settings as one JSON file

■ It does not break pages
Older highlighters wrap every hit in a <mark> tag, which edits the page's HTML. That
desynchronizes the DOM that React or Vue manages, and the highlights vanish the moment
the page re-renders.

Allok uses the CSS Custom Highlight API. It collects only the positions of the text and
hands them to the browser, so the HTML is never touched. Painting four hits inside one
paragraph leaves that paragraph as a single text node.

Two trade-offs come with that:
· Chrome 105 or newer is required
· Text inside input and textarea fields is not covered

■ Data
There are no outgoing network requests. No analytics, no ads, no remote code. Your
keywords and settings live only in Chrome's extension storage, and text read from a page
is used on the spot and dropped.

Privacy policy: https://ddiiwoong.github.io/allok-privacy/
Source: https://github.com/ddiiwoong/allok (MIT)
```

## Privacy practices

### Single purpose

```
Finds the words a user has chosen on web pages, highlights them, and lets the user move between the
places it found.
```

### Permission justifications

| Permission | Justification |
| --- | --- |
| `storage` | Stores the user's own keywords, colors, per-keyword options and site scope settings, and reads them back. Only values the user typed are stored, and nothing is sent anywhere. |
| `activeTab` | Lets the toolbar popup ask the active tab's content script for the current match count and send "go to next / previous match" commands. |
| `contextMenus` | Adds one context-menu item that turns the text selected on a page into a keyword. |
| Access to all sites (`<all_urls>` in `content_scripts`) | To find the user's keywords on any page, the content script has to run on the pages they visit. It only reads text nodes, collects match positions and paints them with the CSS Custom Highlight API. No page content is stored or transmitted, and the extension makes no network requests at all. Users can narrow where it runs with the block list or allow list in the options page. |

### Data usage

Every data category is answered **"not collected"**.

| Category | Answer |
| --- | --- |
| Personally identifiable information, health, financial, authentication | Not collected |
| Personal communications, location, web history, user activity | Not collected |
| Website content | Not collected (page text is read, never stored or transmitted) |

All three certifications are checked: data is not used or transferred for purposes unrelated to the
item's single purpose, it is not sold to third parties, and it is not used or transferred to
determine creditworthiness or for lending purposes.

Remote code: **No.** All code ships inside the package.

### Privacy policy URL

```
https://ddiiwoong.github.io/allok-privacy/
```

An English copy of the policy is published at
<https://ddiiwoong.github.io/allok-privacy/en/>, and the two pages link to each other. The store
takes one policy URL per item, so the Korean page stays the one in the dashboard field.

Sources are `store/privacy.html` and `store/privacy.en.html`; `bash store/publish-privacy.sh`
publishes both. Never edit the published copies.
