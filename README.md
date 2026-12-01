# Jack's Portfolio

A one-page portfolio site: animated dusk city skyline (stars, lit windows, parallax)
behind glassy 3D project cards. Plain HTML, CSS and JavaScript — no build step,
no dependencies.

```
index.html    the page + your links
styles.css    all the styling
script.js     the animated skyline
```

## Changing your links

Open `index.html` and look for the comment `EDIT YOUR LINKS HERE`.
Each card is one `<li class="card">` block. In it you change:

| What | Where |
|---|---|
| The link | `href="https://..."` |
| The name | `<h2>...</h2>` |
| The line under it | `<p>...</p>` |
| The little label | `<span class="tag">...</span>` |

Card 3 is a panel with **no** link. To turn it into one, swap its
`<span class="panel">` / `</span>` for `<a href="YOUR-LINK" target="_blank" rel="noopener">` / `</a>`.

To add a card, copy a whole `<li class="card">` block, paste it after the last one,
and bump the `--i` number (it controls the fade-in order).

## Previewing it locally

Just double-click `index.html` — it opens in your browser with no server needed.

## Putting it on GitHub

```bash
git remote add origin https://github.com/YOUR-USERNAME/jacks-portfolio.git
git branch -M main
git push -u origin main
```

(Create the empty repo on github.com first — no README, no .gitignore.)

## Deploying to Vercel

**From GitHub (recommended):**

1. Go to [vercel.com/new](https://vercel.com/new) and sign in with GitHub.
2. Pick the `jacks-portfolio` repo and click **Import**.
3. Leave every setting at its default — framework **Other**, no build command,
   no output directory. It is a static site.
4. Click **Deploy**.

You get a URL like `jacks-portfolio.vercel.app`. Every `git push` to `main`
redeploys it automatically.

**Or straight from this folder:**

```bash
npx vercel
```

Answer the prompts, then `npx vercel --prod` when you want it live.

## Renaming the site

In Vercel: **Project → Settings → Domains** to change the `.vercel.app` name
or add your own domain.
