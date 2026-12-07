# Mksglobal Consulting – version Vercel

Le site garde le même fonctionnement (admin, publication instantanée, images, notifications),
mais le backend PHP est remplacé par une fonction Node (`api/mks.js`) et le stockage par **Vercel Blob**.

## Structure
- `public/` : le site (index.html, admin.html, css, js, assets)
- `api/mks.js` : l'API (connexion, enregistrement, envoi d'images). Appelée via `/api.php` (réécriture dans `vercel.json`)
- `api/_lib/` : stockage, authentification, lecture des formulaires, contenu initial (`seed.js`)
- `vercel.json`, `package.json` : configuration

## Mise en ligne (une seule fois)
1. Créez un dépôt GitHub et envoyez-y tout le contenu de ce dossier.
2. Sur vercel.com : **Add New → Project**, importez le dépôt. Ne changez rien (Framework : *Other*), puis **Deploy**.
3. Dans le projet : onglet **Storage → Create → Blob**, choisissez l'accès **Public**, puis connectez-le au projet.
   Vercel ajoute automatiquement `BLOB_READ_WRITE_TOKEN`.
4. **Settings → Environment Variables**, ajoutez :
   - `ADMIN_PASSWORD` : votre mot de passe admin (8 caractères minimum)
   - `SESSION_SECRET` : une longue phrase aléatoire
5. **Deployments → ⋯ → Redeploy** (obligatoire pour prendre en compte les variables).
6. Ouvrez `https://votre-projet.vercel.app/admin.html`, connectez-vous et publiez.

## Limites à connaître
- Images : 4 Mo maximum par envoi (l'admin les réduit automatiquement avant l'envoi).
- Le contenu publié est stocké dans Blob (`data/store.json`), pas dans `public/data/content.js`, qui ne sert que de contenu de secours.
- Pour changer le mot de passe : modifiez `ADMIN_PASSWORD` puis redéployez.
- Les coordonnées WhatsApp pour les ressources payantes se modifient dans `public/js/content.js` (variable `WA`).
