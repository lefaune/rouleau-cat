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

In the YunoHost admin: *Applications → Install → My Webapp* (the package needs YunoHost 12.1.40 or newer). Three answers matter, because their defaults do not suit Miaouleau:

- **PHP version**: pick 8.2 or newer. The default is *none*: without PHP there are no accounts, and the `.php` files would be served as plain text.
- **Access**: choose the group of people who may use it, for example *all_users*. The default is *visitors*, which opens the site to everyone.
- **SFTP**: keep it on and choose a password.

The domain needs a valid HTTPS certificate: Web Bluetooth only works on a secure origin.

## 2. Build the site (on your PC, PowerShell 7)

```powershell
cd $HOME\rouleau-cat
npm ci
npm run build
```

The site is in `dist\`, with `dist\api\` inside it.

## 3. Upload it

With FileZilla or WinSCP, over **SFTP**: host = the domain, user = the app id (`my_webapp`, or `my_webapp__2` for a second install), the password chosen above, port 22 unless you changed the SSH port.

Send the **content** of `dist\` into the **`www`** folder, replacing the `index.html` that is already there.

## 4. The settings folder

Nothing to do in principle: PHP runs as the app's user, which owns `www`, so `www/data` is created at the first save. Each file in it begins with a line of PHP that stops it from being read over the web. That protection needs PHP to be on.

To keep the data outside the public folder, copy `api/config.sample.php` to `api/config.php` and set `data_dir` to a folder the app's user can write to. Do not set `dev_user` on a real server.

## 5. Check

1. Open the site while signed in to the YunoHost portal. The top right should say `your-login · enregistré`.
2. Change a setting (for example *Intensité*), then open the site in another browser as the same person: the setting is there.
3. Another account sees its own settings, not yours.

If the top right says `sans compte · ce navigateur`, PHP is off or does not receive the user: check the PHP version and the access group. If it says `non enregistré`, the settings could not be read or saved: check that `www` belongs to the app's user.

These steps follow the package's own files; they have not been run on a real server yet.

## Updating

Run `npm run build` again and upload the content of `dist\` into `www` again. The `data` folder is not in `dist`, so settings are kept.

## Printing

Web Bluetooth needs Chrome or Edge, on HTTPS. Close the printer's phone app first: the MX06 accepts one connection at a time.
