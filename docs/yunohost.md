# Installing Miaouleau on YunoHost (My Webapp)

Miaouleau is a static site (the Vite build) plus four small PHP files in `api/`. [My Webapp](https://apps.yunohost.org/app/my_webapp) serves both, and YunoHost's SSO gives each person their own account and their own settings.

What the PHP does:

| File | Role |
|---|---|
| `api/me.php` | Says who is signed in (the `Ynh-User` header that YunoHost's SSO sets). |
| `api/settings.php` | Saves and returns that person's settings, one file per user. |
| `api/orphee.php` | Fetches the album of the day from orph.ee (it sends no CORS headers). |
| `api/gcal.php` | Relays a Google Calendar iCal feed (Google sends no CORS headers). |

## 1. Install My Webapp

In the YunoHost admin: *Applications → Install → My Webapp*.

- Domain and path: for example `miaou.example.org` and `/`. **HTTPS is required**: Web Bluetooth only works on a secure origin.
- Choose PHP as the language (PHP 8 or newer).
- Access: leave it on **a group of users** (not *visitors*), so that only signed-in people reach the app. Add the people who may use it. `settings.php` refuses anyone who is not signed in.

## 2. Build the site (on your PC, PowerShell 7)

```powershell
cd $HOME\rouleau-cat
npm ci
npm run build
```

The site is in `dist\`, with `dist\api\` inside it.

## 3. Upload it

My Webapp has an SFTP account (*Applications → My Webapp → Manage*, or `yunohost app info my_webapp`). Send the **content** of `dist\` to the app's folder, for example with WinSCP or:

```powershell
scp -r dist\* USER@miaou.example.org:/var/www/my_webapp/
```

(`USER` and the folder are the ones My Webapp shows you.)

## 4. Make the settings folder writable

Settings go in a `data` folder next to `index.html`. Each file begins with a line of PHP that stops it from being read, so a visitor who guessed its address would see nothing. The folder must be writable by the app's user:

```bash
sudo mkdir -p /var/www/my_webapp/data
sudo chown my_webapp:www-data /var/www/my_webapp/data
sudo chmod 750 /var/www/my_webapp/data
```

To keep the data elsewhere, copy `api/config.sample.php` to `api/config.php` and set `data_dir`. Do not set `dev_user` on a real server.

## 5. Check

1. Open the site while signed in to the YunoHost portal. The top right should say `your-login · enregistré`.
2. Change a setting (for example *Intensité*), reload from another browser signed in as the same person: the setting is there.
3. Another account sees its own settings, not yours.

If the top right says `sans compte · ce navigateur`, the PHP does not see the user. Check that the app is not open to *visitors*, and that `$_SERVER['HTTP_YNH_USER']` is set (older YunoHost versions set `REMOTE_USER`, which `api/_lib.php` also reads).

## Updating

Run `npm run build` again and upload `dist\` over the same folder. The `data` folder is not in `dist`, so settings are kept.

## Printing

Web Bluetooth needs Chrome or Edge, on HTTPS. Close the printer's phone app first: the MX06 accepts one connection at a time.
