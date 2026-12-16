# 🌸 Floral Fusion

A complete online shop for **handmade crafts and personalised gifts**, with an **AI-powered gift matchmaker** and a **separate admin panel** where you add/delete products and manage stock.

Visual style: based on the *Pa'lais* design from Refero — warm cream paper, deep plum, hand-drawn botanical shapes.

---

## What's inside

| Part | What it does |
|---|---|
| **The shop** (`index.html`, `shop.html`, `product.html`) | Home page, browse/filter/sort products, product pages with personalisation (initials, dates, messages…) |
| **Cart & checkout** (`cart.html`, `checkout.html`) | Customers add items, enter their details and place an order. Stock is checked on the server so you never oversell. |
| **Gift Matchmaker** | Customer picks occasion + vibe (+ budget) and gets 3 in-stock suggestions. Works instantly with built-in rules, or uses **real AI (Claude)** if you add a key. |
| **Admin panel** (`admin.html`) | Password-protected. **Add / edit / delete products**, **upload photos**, **update stock**, and **see & manage orders**. |
| **The server** (`server.js`) | The "brain" behind it all. Saves products and orders in a file (`data/db.json`). |

12 sample products are included so it looks full on day one. Replace them any time from the admin panel.

---

## PART 1 — Put it on GitHub (one time only)

GitHub is a free website that stores your project safely online, so you can download it from anywhere.

1. Go to **github.com** and create a free account (or log in).
2. Click the **+** at the top-right → **New repository**.
3. Name it `floral-fusion`. Leave everything else as it is. Click **Create repository**.
4. On the next page click the link **"uploading an existing file"**.
5. On your computer, **unzip** the `floral-fusion.zip` file. Open the unzipped folder, select **everything inside it** (Ctrl+A on Windows / Cmd+A on Mac) and **drag it into the GitHub page**.
   - ⚠️ Drag the *contents*, not the folder itself — you want `server.js` and `package.json` to appear at the top level.
   - Mac tip: press **Cmd + Shift + .** in the folder first so hidden files (like `.gitignore`) are visible and get uploaded too.
6. Wait for the upload to finish, then click the green **Commit changes** button.

**Already have Git installed?** Even easier — open a terminal inside the unzipped folder and run these lines one by one (replace `YOUR-NAME`):
```
git init
git add .
git commit -m "Floral Fusion"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/floral-fusion.git
git push -u origin main
```

Done! Your project now lives at `https://github.com/YOUR-NAME/floral-fusion`.

> **Tip:** Your admin password and shop data are *not* uploaded — they're deliberately left out, so it's safe even if the repository is public.

---

## PART 2 — Download it from GitHub and run it on your computer

### Step A — Install Node.js (one time only)
Node.js is the free engine that runs the shop.
1. Go to **nodejs.org**.
2. Click the big **LTS** button, run the installer, and keep clicking **Next**.

### Step B — Download the project
1. Open your repository on GitHub.
2. Click the green **`< > Code`** button → **Download ZIP**.
3. Find the ZIP in your Downloads folder and **unzip it** (right-click → *Extract All* on Windows, double-click on Mac).

### Step C — Start the shop

**The easy way (recommended):**
- **Windows:** open the unzipped folder and double-click **`start-windows.bat`**
- **Mac:** double-click **`start-mac.command`**
  *(If your Mac says it "can't be opened", right-click the file → **Open** → **Open**.)*

The first time, it sets itself up (takes about a minute) and then your browser opens the shop automatically. **Leave the black window open** — that's the shop running. Close it to stop the shop.

**The manual way (if you prefer typing):**
1. Open the folder, then open a terminal there
   (Windows: click the folder's address bar, type `cmd`, press Enter. Mac: right-click the folder → *New Terminal at Folder*).
2. Type these two lines, pressing Enter after each:
   ```
   npm install
   npm start
   ```
3. Open your browser and go to **http://localhost:3000**

### Step D — Visit your shop
| What | Address |
|---|---|
| The shop | http://localhost:3000 |
| The admin panel | http://localhost:3000/admin.html |

---

## PART 3 — Using the admin panel

1. Go to **http://localhost:3000/admin.html** (or click *Store Admin* at the bottom of any page).
2. Log in. The starting password is **`floral2026`** — see "Change your password" below.
3. **Products & Inventory tab**
   - **+ Add Product** — fill in the form, upload a photo, tick *personalised* if customers can add initials/messages.
   - **Edit** — change anything about a product, including its photo.
   - **Delete** — removes it from the shop.
   - **Stock** — click the number in the Stock column, type the new amount, press Enter/Tab. Saved instantly. Orange = running low.
4. **Orders tab**
   - Every customer order appears here. Click **Details** to see what they ordered, personalisation and shipping address.
   - Change the status as you go: `new` → `paid` → `shipped` → `completed`.
   - Choosing `cancelled` automatically puts the items back in stock.

### Change your password (important!)
1. In the project folder find the file **`.env`** (the launcher creates it for you; or make a copy of `env.example` and rename the copy to exactly `.env`).
2. Open it in Notepad / TextEdit and change `ADMIN_PASSWORD=floral2026` to your own password.
3. Stop the shop (close the black window) and start it again.

---

## PART 4 — Turn on the real AI gift matchmaker (optional)

Out of the box the Gift Matchmaker uses smart built-in rules — free, instant. To make it use **Claude AI**:
1. Get an API key at **console.anthropic.com** (this is a paid service — usage is billed to you).
2. Open your `.env` file and paste it after `ANTHROPIC_API_KEY=`.
3. Restart the shop. The server will say *"AI mode (Claude)"* when it starts, and results on the home page will show an "AI" label.

If the AI is ever unavailable, the shop quietly falls back to the built-in rules — customers never see an error.

---

## PART 5 — Putting it on the real internet (when you're ready)

Running on your laptop is perfect for building and testing. To let customers use it, you need a host that runs Node.js apps (for example **Render**, **Railway** or **Fly.io**) — most can deploy straight from your GitHub repository. Two things to know:

1. **Keep your data safe:** the shop saves data in `data/db.json` and photos in `public/uploads`. Choose a host plan with a **persistent disk** and point `DATA_DIR` (and keep uploads) there, otherwise data can be wiped when the host restarts.
2. **Set your own `ADMIN_PASSWORD`** in the host's "Environment Variables" settings, and make sure the site uses **https**.

---

## Honest limitations (read before launching for real)

- **No online payments yet.** Checkout records the order and reserves the stock; you contact the customer to arrange payment. To take cards you'd add a payment provider such as **Stripe** — that's the natural next step.
- **No automatic emails** (order confirmations etc.) yet.
- **Simple file storage.** Perfect for a small shop. If you grow to thousands of orders a day, move to a proper database.
- **One admin password** (no separate staff accounts).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| *"node is not recognized"* / *"Node.js is not installed"* | Install Node.js from nodejs.org, then **close and reopen** the terminal / launcher. |
| *"Port 3000 is already in use"* | Another copy is running. Close its black window, or add `PORT=3001` to `.env` and use `http://localhost:3001`. |
| Browser shows "This site can't be reached" | The black window was closed. Start the shop again. |
| Forgot admin password | Open `.env` and look at (or change) `ADMIN_PASSWORD`. |
| Want to start fresh | Close the shop, delete `data/db.json`, start again — the 12 sample products come back. |

---

## For developers

- Node.js ≥ 18, single dependency (`express`). `npm start` runs `server.js`.
- API: `GET /api/products`, `POST /api/orders`, `POST /api/matchmaker`; admin routes under `/api/admin/*` (cookie session, rate-limited login).
- Frontend: plain HTML/CSS/JS in `public/` (no build step). Shared code in `public/js/`.
- Sample catalog: `data/seed.json`. Runtime data: `data/db.json` (git-ignored).
- Environment variables: see `env.example`.

Made with care. 🌿
