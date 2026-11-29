# Microsoft 365 domain verification

`ms49622550.txt` is the public ownership file Microsoft 365 asked for. It is not a secret.

Live layout on the server:

| Item | Path |
|---|---|
| File | `/var/www/psf-verify/ms49622550.txt` (root:root, 644) |
| nginx snippet | `/etc/nginx/snippets/psf-m365-verify.conf` (copy of `ops/nginx/snippets/psf-m365-verify.conf`) |
| Included in | both `server_name psf.org.rw` blocks of `/etc/nginx/sites-available/05-psf-apex.conf` |

Check: `curl -s https://psf.org.rw/ms49622550.txt` returns the JSON above with HTTP 200.

When Microsoft shows "Verified", the file can stay; it does no harm. If Microsoft issues a new file name, add a second `location = /<name>.txt` block to the snippet rather than opening the whole folder.
