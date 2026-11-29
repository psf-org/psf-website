# PSF VPS: The Existing Server, Its Data, and How to Move It

Written 23 Nov 2026 for the APEX revamp chat. Share this file there together with Step 8 (`claude/APEX-REV-STEP8-part1-complete.md`).

Sources:
- `PSF-KB-93-RUNTIME.txt` (server snapshot of 30 Oct 2026)
- `PSF-KB-90-DB-SCHEMA.txt` (database schema)
- `claude/APEX-REV-P0-SEC-incident.md`
- the June–September setup history

Anything marked **verify** comes from the October snapshot. Run `tools/server_inventory.sh` (§3) to get today's facts.

**Labels:**
- **[LAPTOP]** = EndeavourOS, repo `/gadir/psf-apps/psf-website`, branch `rev/revamp`
- **[VPS-admin]** = `ssh psf-new` (psfadmin)
- **[VPS-user]** = `sudo -iu psfuser` on the server

**Rules that always apply:**
- SSH port **2223**; never use 22.
- Never touch the old VPS 10.10.90.116.
- No inline comments after values in configs.
- Edit `.env` files with `nano`, never with a heredoc.
- Check that certificate files exist before reloading nginx.

---

## 0. Read first (for the revamp chat)

1. **The server already exists and is configured.** Users, nginx, PostgreSQL, Node, pnpm, PM2 and certificates are installed. Step 8 §6 ("Go live on the clean VM") assumes an empty machine. On this server, follow §7 of this file instead.
2. **The 30 Oct snapshot showed this server was broken into.** It had:
   - a root backdoor user `pakchoi`
   - a reverse tunnel to `45.153.34.148` named after accounts.psf.org.rw
   - hidden programs in `/var/tmp/.font-unix` and `/home/psfuser`
   - 20 unknown Docker containers
   - load 17 on 4 CPUs

   See `claude/APEX-REV-P0-SEC-incident.md`. Until it is reinstalled, treat this server as a **place to copy data out of**, not a place to go live. §1 checks whether the signs are still there.
3. **The safe way to keep "the same VPS":**
   - Export the data with §5.
   - Ask AOS to **reinstall Ubuntu 24.04 on the same VM**, keeping the IP. They can take a snapshot first for evidence.
   - Then run Step 8 §6 as written, on a clean system with new passwords.

   This keeps the address and the DNS, and nothing from the intruder survives.
4. **Data flow.** Your laptop database is the reference: it has the new schema and the staff import. The server holds the old content: articles, banners, pictures and newsletters.
   - So the order is: **server → laptop (export, clean, map into the new tables) → server (Step 8 `db_move.sh`)**.
   - Running `db_move.sh import` first would replace the server's old content with the laptop's.

---

## 1. Is the intrusion still there? (2 minutes, read-only)

[VPS-admin]:

```bash
id pakchoi
sudo ls -la /etc/sudoers.d/
sudo crontab -l -u psfuser
ls -la /var/tmp/.font-unix /home/psfuser/.tiktouk 2>/dev/null
pgrep -af 'core-sync|d1_.*_w1|wd_|dog.sh'
sudo docker ps -a 2>/dev/null | head
uptime
```

If any line shows `pakchoi`, `99-pakchoi`, `.font-unix`, `.tiktouk`, `core-sync` or `amco_` containers, the server is still compromised.
- Don't type new passwords on it.
- Don't put the AOS certificate key on it.
- Export (§5), then reinstall (§0.3).

---

## 2. Access from the laptop

| What | Value |
|---|---|
| VPN | Cisco Secure Client `/opt/cisco/secureclient/bin/vpn`, server `197.243.16.4`, PSF group 398. The certificate-mismatch prompt is expected (answer `y`). |
| Admin SSH | `ssh psf-new` → psfadmin@10.10.90.119, port 2223, key `~/.ssh/psf_account` |
| App SSH | `ssh psf-deploy` → psfuser@10.10.90.119, port 2223, same key |
| Public IP | Was 197.243.29.16. AOS announced a move to a new address block, so **verify** with `curl -s ifconfig.me` on the server. |
| Copy to server | `scp tools/content_export.sh psf-new:~/` |
| Copy from server | `scp 'psf-new:~/psf-export/psf-content-*.tgz*' ~/psf-private/export/` |
| Database from the laptop (tunnel) | `ssh -N -L 15433:127.0.0.1:5432 psf-new`, then connect DBeaver or psql to `127.0.0.1:15433` |

The aliases in `~/.ssh/config` already carry the port and key, so `scp` and `rsync` need no `-P`.

---

## 3. What is installed on the server

All of this is from the 30 Oct snapshot (**verify**). For today's full picture, run the inventory script.

[LAPTOP]:

```bash
scp tools/server_inventory.sh psf-new:~/
```

[VPS-admin]:

```bash
sudo bash ~/server_inventory.sh | tee ~/server-inventory-$(date +%F_%H%M).txt
```

[LAPTOP]:

```bash
scp 'psf-new:~/server-inventory-*.txt' ~/psf-private/
```

Upload that text file to the revamp chat. It lists:
- users, groups, sudo rules, SSH settings, firewall
- package versions, services, listening ports, PM2
- nginx sites and certificates
- PostgreSQL roles, databases and `pg_hba`
- app folders and upload counts
- app roles and privileges, admins
- cron jobs and timers
- the intrusion warning signs

### 3.1 System

| Item | Value |
|---|---|
| Hostname | `psf-prod` (was `psfb-new`) |
| OS | Ubuntu 24.04.5 LTS, kernel 6.8.0-142, **reboot required: yes** |
| Size | 4 vCPU, 12 GB RAM (+6 GB swap), 291 GB disk (106 GB used; high for these apps, likely the intruder's containers) |
| Network | `ens160` 10.10.90.119/28 |
| Timezone | Africa/Kigali |

### 3.2 Operating-system users and privileges

| User | Purpose | Privileges |
|---|---|---|
| `root` | — | No SSH login |
| `psfadmin` | System work: apt, nginx, certbot, systemd, PostgreSQL roles, firewall, sshd | Member of `sudo` |
| `psfuser` | Apps: git, pnpm, PM2, app `.env`, restarts | No sudo, except a narrow passwordless rule for `nginx -t` / reload / status. **Owns all the malware files.** |
| `postgres` | Database service | System account |
| `pakchoi` | **Intruder backdoor**: `ALL=(ALL) NOPASSWD:ALL` via `/etc/sudoers.d/99-pakchoi` | Must not exist |

Other users (for example a hidden admin account, if one was made in July) show up in the inventory script.

### 3.3 Software

| Software | Version / location |
|---|---|
| nginx | 1.24 (needs `listen 443 ssl http2;`) |
| PostgreSQL | 16.15, 127.0.0.1:5432 only, SSL on |
| Node.js | 20.20.2 system NodeSource (`/usr/bin/node`, no nvm), npm 10.8.2 |
| pnpm | 9.15.4 for psfuser at `/home/psfuser/.local/share/pnpm` |
| PM2 | Runs as psfuser, fork mode, service `pm2-psfuser` |
| Python | 3.12 (Ubuntu), app venv `/opt/apps/psf-site/api/.venv`. **Broken:** `bad interpreter: Permission denied`. |
| certbot | Webroot mode, `certbot.timer` active |
| PHP-FPM + phpMyAdmin | phpMyAdmin on `127.0.0.1:8088` only (legacy MySQL tooling; **verify** whether MySQL/MariaDB is still installed) |
| Docker | Present; the 20 `amco_*` containers are **not ours** |
| sysstat, UFW | UFW inbound 2223 / 80 / 443 (**verify**) |
| Redis | Used by booking; **verify** |

### 3.4 Apps, ports and PM2 processes

| Port | App | PM2 name | State on 30 Oct |
|---|---|---|---|
| 8000 | FastAPI `api` (`/opt/apps/psf-site/api`, started by `api/run.sh`) | `psf-api` | stopped, 1,733 restarts |
| 3000 | Next.js `web` (accounts.psf.org.rw) | `accounts-web` | online |
| 3001 | Next.js `web-apex` (psf.org.rw) | `psf-web` | online |
| 8002 | AI engine (ai.psf.org.rw) | `ai-engine` | stopped |
| 8001 / 5174 | Booking API / front end (booking.psf.org.rw) | not in the PM2 list (**verify**) | — |
| 8088 | phpMyAdmin (local only) | nginx + php-fpm | — |
| 5432 | PostgreSQL | systemd | — |

### 3.5 Folders and files

| Path | Contents |
|---|---|
| `/opt/apps/psf-site` | Old git checkout, HEAD `2557755` (25 Sep), plus untracked `vps_kb_snapshot.sh` and `web/a.env` |
| `/opt/apps/psf-site/api/uploads` | **All uploaded pictures and PDFs** (`UPLOAD_ROOT=./uploads`) |
| `/opt/apps/psf-site/*.dump`, `*.sql`, `admin_cookies.txt` | Old database dumps and a cookie file, readable by psfuser. Treat as leaked; delete after export. |
| `/opt/apps/deploy.sh` | Old deploy script, replaced by `tools/deploy.sh` in Step 8 |
| `/opt/apps/booking-suite/stand-booking-api` | Booking API (**verify**) |
| `/var/www/psf-landing` | Static landing/maintenance page; nginx default site and members.psf.org.rw |
| `/home/psfuser/.pm2/logs/` | PM2 logs |

### 3.6 nginx

Sites in `/etc/nginx/sites-enabled/`:

| File | Serves |
|---|---|
| `00-default.conf` | Catch-all, `/var/www/psf-landing`, `/health` |
| `05-psf-apex.conf` | psf.org.rw → :3001; www → 301 to psf.org.rw; port 80 → 301 |
| `10-accounts.conf` | accounts.psf.org.rw → :3000 |
| `10-ai.conf` | ai.psf.org.rw → :8002 |
| `10-booking.conf` | booking.psf.org.rw: `/api/` → :8001, `/` → :5174 |
| `10-members.conf` | members.psf.org.rw → static `/var/www/psf-landing` |
| `91-phpmyadmin.conf` | `127.0.0.1:8088` |

Shared files:
- Snippets in `/etc/nginx/snippets/`: `ssl-params.conf`, `security-headers.conf`, `letsencrypt-acme.conf`, `proxy-headers.conf`.
- DH params: `/etc/ssl/managed/dhparam/dhparam-2048.pem`.
- **Certificates:** `/etc/ssl/managed/live/<domain>/fullchain.pem` + `privkey.pem` for psf.org.rw, www.psf.org.rw, accounts, ai, booking and members. They are Let's Encrypt via webroot, symlinked to `/etc/letsencrypt/live/…`.
- The AOS-supplied certificate is **not installed yet**. Install it only on a clean server.

### 3.7 Databases and their users

| Database | Owner user | Password today | Used by |
|---|---|---|---|
| `psf_accounts` | `accounts_app` | `localdev` | api (staff, roles, privileges, timeline, sessions) |
| `psf_apex` | `apex_app` | `localdev` | api (articles, banners, events, galleries, newsletters, partners, Business Connect, page views) |
| `psf_book` | `book_app` | in the booking `.env` | booking app |

Notes:
- `localdev` was seen by the compromised server: **every new server gets new passwords** (Step 8 §6b).
- Connect on the server (or on the laptop with your local passwords):
  ```bash
  PGPASSWORD=localdev psql -h 127.0.0.1 -U accounts_app -d psf_accounts
  ```
- Laptop dumps use plain SQL or `-Fc`, both on PostgreSQL 16+ (the laptop runs 18; the server runs 16).

### 3.8 App roles and privileges (inside `psf_accounts`)

**Privilege model:**
- `accounts.role_code` → `roles` → `role_privileges` → `privileges`.
- 25 roles exist, 13 never used (audit file 92).
- Super admin `R01`: user 1 `gad` and user 31 `pacifique.ndayizeye`.
- `R02` admin: user 33 `rene.songa`, plus the archived `test_admin`.

See them live [VPS-admin or LAPTOP]:

```bash
PGPASSWORD=localdev psql -h 127.0.0.1 -U accounts_app -d psf_accounts -c "SELECT r.role_code, r.role_name, r.is_active, count(DISTINCT a.user_id) FILTER (WHERE a.status = 'active') AS active_users, count(DISTINCT rp.privilege_id) AS privileges FROM roles r LEFT JOIN accounts a ON a.role_code = r.role_code LEFT JOIN role_privileges rp ON rp.role_code = r.role_code GROUP BY 1, 2, 3 ORDER BY 1"
PGPASSWORD=localdev psql -h 127.0.0.1 -U accounts_app -d psf_accounts -c "SELECT rp.role_code, string_agg(p.privilege_name, ', ' ORDER BY p.privilege_name) AS privileges FROM role_privileges rp JOIN privileges p USING (privilege_id) GROUP BY 1 ORDER BY 1"
```

---

## 4. Look at what the server holds

Run these on the server [VPS-admin], or on the laptop through the tunnel by adding `-p 15433`. The column names are the **old server schema** (file 90). The laptop database is newer (migrations up to accounts 044 / apex 047), so check `\d articles` there before reusing a query.

Open a shell in each database:

```bash
PGPASSWORD=localdev psql -h 127.0.0.1 -U accounts_app -d psf_accounts
PGPASSWORD=localdev psql -h 127.0.0.1 -U apex_app -d psf_apex
```

**Row counts for every table** (run inside either database):

```sql
SELECT relname AS table_name, n_live_tup AS approx_rows FROM pg_stat_user_tables ORDER BY relname;
```

**Staff and their photos** (`psf_accounts`):

```sql
SELECT user_id, username, full_name, email, position_code, role_code, department_code, status, is_public_visible, join_date, profile_photo_path FROM accounts ORDER BY user_id;
SELECT photo_id, user_id, file_path, mime_type, file_size_bytes, is_active, uploaded_at FROM profile_photos ORDER BY user_id, uploaded_at;
SELECT user_id, position_code, department_code, role_code, started_at, ended_at, change_reason FROM employment_timeline ORDER BY user_id, started_at;
```

**Articles, with author and cover image** (`psf_apex`):

```sql
SELECT article_id, slug, title_en, status, published_at::date, author_user_id, author_name_cached, featured_image_path, category_id, view_count FROM articles ORDER BY published_at DESC NULLS LAST;
SELECT article_id, slug, (regexp_matches(body_en, '(/(?:api/)?uploads/[^\s)"'']+)', 'g'))[1] AS picture_inside_text FROM articles;
```

**Banners:**

```sql
SELECT banner_id, placement, title_en, image_path, is_active, starts_at, ends_at, display_order FROM banners ORDER BY placement, display_order;
```

**Galleries and their pictures:**

```sql
SELECT g.gallery_id, g.slug, g.title_en, g.status, g.cover_image_path, g.event_id, count(i.item_id) AS pictures FROM galleries g LEFT JOIN gallery_items i USING (gallery_id) GROUP BY g.gallery_id ORDER BY g.gallery_id;
SELECT item_id, gallery_id, image_path, caption_en, display_order FROM gallery_items ORDER BY gallery_id, display_order;
```

**Newsletters (PDF + thumbnail):**

```sql
SELECT newsletter_id, slug, title_en, publication_month, status, pdf_path, thumbnail_path, author_name_cached FROM newsletters ORDER BY publication_month DESC;
```

**Events, partners, clusters, trade missions:**

```sql
SELECT event_id, slug, title_en, starts_at::date, status, cover_image_path, gallery_images FROM events ORDER BY starts_at DESC;
SELECT partner_id, name, category, logo_path, website_url, is_active FROM partners ORDER BY category, display_order;
SELECT cluster_id, slug, name_en, cover_image_path, icon_image_path FROM clusters ORDER BY display_order;
SELECT mission_id, slug, title_en, departure_date, status, cover_image_path, gallery_images FROM trade_missions ORDER BY departure_date DESC;
```

**Save any query as CSV:**

```bash
PGPASSWORD=localdev psql -h 127.0.0.1 -U apex_app -d psf_apex -c "\copy (SELECT article_id, slug, title_en, featured_image_path FROM articles ORDER BY 1) TO '/home/psfadmin/articles.csv' WITH (FORMAT csv, HEADER true)"
```

### 4.1 Where the pictures are

**Every picture and PDF is one file.** Uploads live in `/opt/apps/psf-site/api/uploads/` on the server (`/gadir/psf-apps/psf-website/api/uploads/` on the laptop). The database stores only the **path**.

**Where the paths are stored:**

| Database | Columns |
|---|---|
| `psf_accounts` | `accounts.profile_photo_path`, `profile_photos.file_path` |
| `psf_apex` | `articles.featured_image_path` and pictures inside `body_*`; `banners.image_path`; `galleries.cover_image_path`; `gallery_items.image_path`; `newsletters.pdf_path`, `thumbnail_path`; `events.cover_image_path`, `gallery_images` (JSON list); `partners.logo_path`; `clusters.cover_image_path`, `icon_image_path`; `associations.leader_photo_path`; `cluster_leaders.staff_photo_path`; `trade_missions.cover_image_path`, `gallery_images`; `site_announcements.icon_image_path`, `background_image_path`; `bc_profiles.logo_path`, `cover_image_path`; `bc_profile_photos.image_path` |

**How a stored path becomes a file:**
- The value can look like `articles/x.jpg`, `/uploads/articles/x.jpg` or `https://psf.org.rw/uploads/articles/x.jpg`.
- Strip the domain, a leading `/`, `api/` and `uploads/`.
- What's left is relative to the uploads folder: `…/api/uploads/articles/x.jpg`.

**One file by hand:**

```bash
scp psf-new:/opt/apps/psf-site/api/uploads/articles/x.jpg ~/Downloads/
```

**Everything at once:** §5. The export script finds every path in every table, including pictures inside article text, and copies only those files. It also lists the files no row uses, so you can leave them behind.

---

## 5. Export the content for migration (server → laptop)

Three tested scripts, saved in the repo under `tools/`:

| Script | Runs on | Does |
|---|---|---|
| `content_export.sh` | Server (or laptop) | Exports each table to CSV (password hashes and generated columns left out). Writes plain `CREATE TABLE` files with no functions or triggers from the old server, and a loader for each database. Finds every stored file path and copies those files. Accepts only real JPEG/PNG/WebP/GIF/PDF content (by content, not by name). Reports missing, external, refused and unused files. Packs it all into one `.tgz` with SHA-256. Read-only. |
| `media_clean.py` | Laptop | Re-saves every picture with Pillow: hidden content and camera/GPS data removed, orientation fixed, longest side capped at 3000 px. Passes PDFs only if they have no JavaScript or launch actions; everything else is held for a manual look. |
| `server_inventory.sh` | Server | Read-only inventory (§3) |

**Tables exported:**
- **Accounts:** roles, departments, positions, privileges, role_privileges, accounts, employment_timeline, profile_photos, clusters, translations.
- **Apex:** article_categories, articles, banners, site_announcements, events, galleries, gallery_items, newsletters, newsletter_subscribers, partners, clusters, cluster_leaders, associations, trade_missions, trade_mission_registrations, all `bc_*` tables, inbox_messages, ai_inquiries, page_views.
- **Personal data** (`accounts_info`: NID, birthday, address) only with `WITH_PRIVATE=1`.
- **Never exported:** sessions, OTP codes, password resets, login attempts.

**5a. Commit the scripts [LAPTOP]**

```bash
cd /gadir/psf-apps/psf-website
cp ~/Downloads/content_export.sh ~/Downloads/media_clean.py ~/Downloads/server_inventory.sh tools/
chmod +x tools/content_export.sh tools/server_inventory.sh
git add tools/content_export.sh tools/media_clean.py tools/server_inventory.sh
git commit -m "chore(tools): content export with media, image re-encoding, read-only server inventory"
scp tools/content_export.sh psf-new:~/
```

**5b. Run the export [VPS-admin]**

```bash
bash ~/content_export.sh
```

If it prints `Permission denied` for files in uploads, run it again as `sudo -E bash ~/content_export.sh` (psfadmin's own password, nothing new typed).

The end of the output shows:
- rows per table
- `files copied`, `missing on disk`, `external links`, `REFUSED (type)`, `unreferenced`
- `Archive: /home/psfadmin/psf-export/psf-content-<date>.tgz`

**5c. Bring it back and check it [LAPTOP]**

```bash
mkdir -p ~/psf-private/export && chmod 700 ~/psf-private/export
scp 'psf-new:~/psf-export/psf-content-*.tgz*' ~/psf-private/export/
cd ~/psf-private/export && sha256sum -c psf-content-*.tgz.sha256
tar -xzf psf-content-*.tgz
cd psf-content-*/ && sha256sum -c SHA256SUMS | grep -v ': OK$' ; cat report.txt
```

`sha256sum -c` must say `OK`. The second check prints nothing when every file is intact.

**What's inside:**

| Path | Contents |
|---|---|
| `csv/<db>.<table>.csv` | One CSV per table |
| `legacy/<db>.ddl.sql`, `legacy/load_<db>.sql` | Table definitions and loaders for the staging schema |
| `media/…` | Same folder layout as `api/uploads` |
| `media-references.tsv` | Every path found: db, table, column, row id, value |
| `media-report.tsv` | What happened to each path |
| `uploads-unreferenced.txt` | Files no row uses (candidates to leave behind) |
| `counts.txt`, `report.txt` | Row counts and the summary |

**5d. Clean the pictures [LAPTOP]**

```bash
cd ~/psf-private/export/psf-content-*/
python3 /gadir/psf-apps/psf-website/tools/media_clean.py media media-clean
cat media-clean/_held.tsv
```

Use `media-clean/` from now on. Anything listed in `_held.tsv` stays out unless you have checked it yourself.

**5e. Load the old data next to the new tables [LAPTOP]**

The old rows go into separate schemas, `legacy_accounts` and `legacy_apex`, inside your local databases. The new `public` tables are not touched.

```bash
cd ~/psf-private/export/psf-content-*/
pg_dump -h 127.0.0.1 -U accounts_app -Fc psf_accounts -f ~/psf-private/db/accounts-before-legacy.dump
pg_dump -h 127.0.0.1 -U apex_app -Fc psf_apex -f ~/psf-private/db/apex-before-legacy.dump
psql -h 127.0.0.1 -U accounts_app -d psf_accounts -f legacy/load_accounts.sql
psql -h 127.0.0.1 -U apex_app -d psf_apex -f legacy/load_apex.sql
psql -h 127.0.0.1 -U apex_app -d psf_apex -c "SELECT article_id, slug, featured_image_path FROM legacy_apex.articles ORDER BY 1"
```

The last line of each loader prints `loaded | tables` with the number of tables. Run the `psql` lines from inside the export folder, because the loaders read `csv/…` relative to it.

**5f. Copy into the new tables: the revamp chat writes this part**

Give the revamp chat:
- `report.txt` and `counts.txt`
- the output of these two commands:

```bash
psql -h 127.0.0.1 -U apex_app -d psf_apex -c "\d legacy_apex.articles" -c "\d public.articles"
psql -h 127.0.0.1 -U apex_app -d psf_apex -c "\d legacy_apex.banners" -c "\d public.banners" -c "\d legacy_apex.galleries" -c "\d public.galleries" -c "\d legacy_apex.gallery_items" -c "\d public.gallery_items" -c "\d legacy_apex.newsletters" -c "\d public.newsletters" -c "\d legacy_apex.events" -c "\d public.events"
```

Ask it for `tools/legacy_import.sql`, following the shape below. **This is an example: the real column list must come from `\d public.articles` after migration 047.**

```sql
\set ON_ERROR_STOP 1
BEGIN;
INSERT INTO public.articles (slug, title_en, excerpt_en, body_en, featured_image_path, status, published_at, author_user_id, author_name_cached, category_id, tags, is_public_visible, created_at)
SELECT l.slug, l.title_en, l.excerpt_en, l.body_en, regexp_replace(l.featured_image_path, '^(https?://[^/]+)?/?(api/)?(uploads/)?', ''), l.status, l.published_at, l.author_user_id, l.author_name_cached, NULL, l.tags, l.is_public_visible, l.created_at
FROM legacy_apex.articles l
ON CONFLICT (slug) DO NOTHING;
SELECT setval(pg_get_serial_sequence('public.articles', 'article_id'), (SELECT COALESCE(max(article_id), 1) FROM public.articles));
COMMIT;
```

The rules the revamp chat must follow for that file:
- **Match on natural keys** (`slug`, `email`, `username`), never on old numeric ids. Keep a mapping (`legacy_id → new_id`) for child rows: gallery items to galleries, articles to categories, cluster leaders to clusters.
- **Normalise every stored file path** to the form the new code expects (`articles/x.jpg` vs `/uploads/articles/x.jpg`; the chat knows which from `api/app/common/media.py`).
- **Re-point staff ids.** Old `author_user_id` and `*_user_id` values refer to old `accounts.user_id`. On the laptop, after the staff import, the same person may have a new id: map via `legacy_accounts.accounts.email → public.accounts.email`.
- **Leave accounts alone.** Staff come from the HR import, not from the legacy table. Use `legacy_accounts` only for the id mapping and old profile photos.
- **Skip what you don't want.** Old `page_views` and old `inbox_messages` are optional; demo rows (test users, sample articles) are skipped.
- **One transaction, idempotent.** It runs as a dry run first (`ROLLBACK`), then with `-v apply=1`, like the other tools.

**5g. Put the cleaned files in place [LAPTOP]**

```bash
cd ~/psf-private/export/psf-content-*/
rsync -av --ignore-existing media-clean/ /gadir/psf-apps/psf-website/api/uploads/ --exclude _held.tsv
```

Start the three local apps (Step 8 §4) and check that articles, banners, galleries and newsletters show with their pictures.

**5h. Clean up afterwards**
- [LAPTOP]: keep `~/psf-private/export/` until go-live, then `shred -u` the `.tgz` files.
- [VPS-admin]: `rm -rf ~/psf-export ~/content_export.sh`. Delete the old dumps and cookie file in `/opt/apps/psf-site` once the reinstall decision is made.
- Drop the staging schemas when the import is done:
  ```bash
  psql -h 127.0.0.1 -U apex_app -d psf_apex -c "DROP SCHEMA legacy_apex CASCADE"
  psql -h 127.0.0.1 -U accounts_app -d psf_accounts -c "DROP SCHEMA legacy_accounts CASCADE"
  ```

**Uploads to the server at go-live:** ask the revamp chat whether `tools/db_move.sh export` includes `api/uploads`. If it doesn't:

```bash
rsync -av /gadir/psf-apps/psf-website/api/uploads/ psf-deploy:/opt/apps/psf-site/api/uploads/
```

Run that after `db_move.sh import`, from the laptop.

---

## 6. What was checked here

The scripts ran against a PostgreSQL 16.15 copy (the server's version) built from the real table layout in `PSF-KB-90-DB-SCHEMA.txt`, with test rows and test files:

| Script | Result |
|---|---|
| `content_export.sh` | All tables exported. Multi-line text with quotes and commas survived. `password_hash` and the generated `full_name` were left out. Paths were found in plain columns, in JSON gallery lists and inside article text (`/uploads/…` and `https://psf.org.rw/uploads/…`). A PHP file named `.jpg` was **refused**. A missing file and an external URL were reported. An unused file showed up as unreferenced. The archive checksum verified. The loaders filled `legacy_*` and the data read back correctly. |
| `media_clean.py` | Rotated, resized and stripped camera data from an oversized photo. Held a disguised PHP file and a PDF containing JavaScript. |
| `server_inventory.sh` | Database and role sections ran; syntax and ShellCheck clean. The system sections (sshd, ufw, pm2, nginx) need the real server. |

---

## 7. For the revamp chat: Step 8 §6 on this existing server

If PSF reinstalls the VM (§0.3), Step 8 §6 applies as written. If the existing system is kept, these Step 8 commands would **conflict or do damage** and must be adapted:

| Step 8 command | On the existing server |
|---|---|
| `sudo ufw allow OpenSSH` | **Don't run.** It opens port 22. SSH is on 2223 (`sudo ufw allow 2223/tcp` is already in place; verify with `sudo ufw status`). |
| NodeSource 22 install + `npm i -g pm2@5` | Node 20.20.2 and PM2 (psfuser) are already installed. Next 15.5 and pnpm 9.15.4 work on Node 20. Upgrade to 22 only as its own step, then `pm2 update`. |
| `adduser psfuser`, `install -d … /opt/apps` | Users and `/opt/apps` already exist. Create only `/var/lib/psf`, `/var/lib/psf/maint` and `/var/backups/psf`. |
| `CREATE ROLE accounts_app/apex_app`, `CREATE DATABASE …` | Already exist, with old content. Change passwords with `ALTER ROLE … PASSWORD`, and only on a clean system. |
| `git clone … /opt/apps/psf-site` | Folder exists (old checkout, untracked files). Use `git remote -v`, `git fetch`, `git switch main`, `git reset --hard origin/main`, after copying `api/uploads` and the `.env` files aside. |
| Self-signed certificate loop writing into `/etc/ssl/managed/live/<domain>/` | **Don't run.** Those paths are symlinks to the real Let's Encrypt files, and writing into them overwrites the live certificates. Real certificates already exist; check expiry with `sudo openssl x509 -noout -enddate -in /etc/ssl/managed/live/psf.org.rw/fullchain.pem`. |
| `ops/nginx/install.sh` | Existing sites `05-psf-apex.conf` and `10-accounts.conf` use the same `server_name`s. The installer must disable those two first, or nginx serves the wrong one. Leave `10-ai`, `10-booking`, `10-members` and `91-phpmyadmin` alone. Run `sudo nginx -t` before reload. |
| `pm2 start ops/pm2/ecosystem.config.cjs` | Old processes `psf-api`, `accounts-web`, `psf-web` exist. If the new ecosystem uses other names, `pm2 delete` the old ones first, or two copies fight for ports 8000/3000/3001. Leave `ai-engine` and booking alone. |
| `db_move.sh import` | Replaces the server's content with the laptop's. Run it only **after** §5, once the old server content is already inside the laptop database. |
| `psf-backup` / `psf-autodeploy` timers | New. No conflict, but the old `/opt/apps/deploy.sh` must not be used any more. |
| Booking, AI engine, `psf_book`, phpMyAdmin | Not part of Step 8. Don't stop or rename them without a separate plan. |

Questions the revamp chat should ask before go-live:
1. Reinstall the VM (recommended) or keep the current system?
2. The server's public IP after the AOS change, and who updates DNS?
3. Does `db_move.sh` carry `api/uploads`?
4. Who moves booking and the AI engine if the VM is reinstalled?
