# Publier Miaouleau sur un sous-domaine YunoHost

Miaouleau est un site statique accompagné de quelques fichiers PHP (`api/`). Il gère ses propres comptes, sans base de données. L'application YunoHost [My Webapp](https://github.com/YunoHost-Apps/my_webapp_ynh) suffit pour l'héberger.

Dans ce guide, l'adresse est `miaou.exemple.fr` : remplacez-la par la vôtre.

## 1. Créer le sous-domaine

1. Chez votre fournisseur de nom de domaine, faites pointer `miaou` vers votre serveur (un enregistrement `A`, et `AAAA` si vous utilisez l'IPv6), sauf si un enregistrement `*` s'en charge déjà.
2. Dans l'administration YunoHost, ouvrez **Domaines** et ajoutez `miaou.exemple.fr`.
3. Dans la page de ce domaine, installez un certificat **Let's Encrypt**. Il est obligatoire : la connexion et le Bluetooth ne marchent qu'en `https`.

## 2. Installer My Webapp

Dans **Applications → Installer**, choisissez **My Webapp** (YunoHost 12.1.40 ou plus récent) :

| Question | Réponse |
|---|---|
| Domaine | `miaou.exemple.fr` |
| Chemin | `/` |
| Accès SFTP | oui, avec un mot de passe solide |
| Qui peut y accéder | **visiteurs** : c'est Miaouleau qui demande de se connecter |
| Version de PHP | **8.4** (par défaut : aucune, et rien ne marcherait) |
| Base de données | aucune |

## 3. Préparer le site sur votre PC

Dans PowerShell 7 :

```powershell
cd $HOME\rouleau-cat
npm install
npm run build
```

Le site est dans le dossier `dist`.

## 4. Envoyer les fichiers

Avec FileZilla ou WinSCP, en **SFTP** :

- hôte : `miaou.exemple.fr`
- utilisateur : l'identifiant de l'application, `my_webapp` (ou `my_webapp__2` si c'est la deuxième)
- mot de passe : celui de l'étape 2
- port : 22, sauf si vous l'avez changé

Envoyez le **contenu** de `dist` dans le dossier **`www`**, en remplaçant le fichier `index.html` déjà présent.

## 5. Créer votre compte administrateur

1. Ouvrez `https://miaou.exemple.fr`. La page demande un code d'installation.
2. En SFTP, actualisez la liste, puis ouvrez `www/api/code-installation.php` : le code est sur la ligne `CODE`.
3. Recopiez-le, puis choisissez votre identifiant et votre mot de passe.

Seule une personne ayant accès aux fichiers du serveur peut lire ce code. Le fichier s'efface une fois le compte créé.

## 6. Ajouter d'autres personnes

Chacun peut s'inscrire depuis la page de connexion, bouton **Créer un compte**, sans votre validation. Une case « Je ne suis pas un robot » lance un petit calcul dans le navigateur, sans image ni énigme. Les inscriptions sont limitées à 5 par jour et par adresse, 30 par jour en tout, et s'arrêtent à 200 comptes. Personne ne peut devenir administrateur de cette façon.

Une fois connecté, cliquez sur le bouton **Comptes** en haut de la page pour créer un compte vous-même, donner un nouveau mot de passe, désactiver ou supprimer.

Pour fermer les inscriptions, copiez `www/api/config.sample.php` en `www/api/config.php` et enlevez les `//` devant `'signup' => false,`. Ce fichier `config.php` reste en place lors des mises à jour.

 Chaque personne a ses propres réglages et peut changer son mot de passe.

## Mettre à jour

Refaites les étapes 3 et 4. Les comptes et les réglages sont conservés.

## Données et sauvegarde

Les comptes et les réglages sont dans `www/.data`, un dossier caché que le serveur web refuse de montrer. **Ne le supprimez pas.** Les mots de passe y sont hachés, mais les réglages, dont l'adresse privée d'un agenda, y sont en clair : gardez vos sauvegardes en lieu sûr.

## En cas de problème

- **« Serveur indisponible »** : PHP n'est pas activé, ou `www` n'appartient pas à l'utilisateur de l'application.
- **Le portail YunoHost s'affiche** : l'accès n'est pas réglé sur « visiteurs ».
- **« Trop d'essais »** : attendez 15 minutes.
- **Mot de passe administrateur perdu** : en SFTP, téléchargez une copie de `www/.data/users.json.php`, puis supprimez ce fichier du serveur. La page redemande un code d'installation. Attention : tous les comptes sont à recréer, et les anciens réglages ne reviennent pas.
- **L'imprimante n'apparaît pas** : utilisez Chrome ou Edge, et fermez l'application mobile de l'imprimante.

Ce guide suit les fichiers du paquet My Webapp ; il n'a pas encore été essayé sur un vrai serveur.
