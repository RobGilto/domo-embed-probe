# domo-embed-probe

Test harness for Domo Support case 05942140: a custom (pro-code) app inside an App Studio page returns
**403** on its own AppDB calls when the page is embedded on a third-party site, while the same actions
succeed on a direct Domo login.

The page loads a Domo embed URL in an iframe on this origin — a genuine third-party context — and
renders what the app inside reports about its own AppDB calls. The app is served from
`<instance>.domoapps.<pod>.domo.com`, so the host page cannot read its DOM; the app posts its results
out with `postMessage` and this page listens.

## Use

Open the page and paste an embed URL, or link straight to one:

```
https://<user>.github.io/domo-embed-probe/?embed=<url-encoded embed url>
```

Run it twice — once normally, once with third-party cookies blocked (Safari's *Prevent Cross-Site
Tracking*, or Chrome's third-party cookie block). A difference between the two runs is the cookie
mechanism; no difference points elsewhere.

## Reading the result

| What you see | What it means |
|---|---|
| 403 + `DA0097 Resource not available` | the platform is deliberately refusing AppDB because the app is embedded |
| 403 + bare `{"status":403,"toe":"…"}` | an access denial — identity lacking app access, or blocked cookies. Not diagnostic alone |
| 404 | the collection does not exist in that instance's datastore |
| panel 4 stays empty | the app never loaded; look for a 403 on `/domoapps/apps/v2/<instance>/preload` |

## What is here

- `index.html` — the harness. No dependencies, no build, no analytics, no external requests beyond the
  embed you point it at.
- `app/` — source of the probe app published into the Domo test instance (`manifest.json` declares three
  AppDB collections; `app.js` runs read and write against each plus one that does not exist).

Nothing in this repo contains customer data, credentials, or instance tokens.
