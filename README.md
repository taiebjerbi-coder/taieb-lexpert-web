# Taieb l’Expert — `taieb-lexpert.com`

Site institutionnel bilingue (**Français LTR** / **العربية RTL** en police **Amiri**), double thème (**Terre et Olivier** & **Terre Nocturne**), bannière vidéo olivier 1080p, et page **Accréditation** présentant l’arrêté officiel du JORT (N° 29 du 12 mars 2025).

Prêt pour un déploiement **GitHub → Vercel → Squarespace Domains** avec base **Supabase** prête pour votre futur espace de gestion backend (`/admin`).

---

## Coordonnées publiées
- **Cabinet** : Taieb Jerbi — Expert Judiciaire Assermenté · Spécialité Agriculture (Tribunal de Première Instance de Mahdia)
- **Adresse** : Avenue Hedi Chaker, 5170 La Chebba, Mahdia, Tunisie
- **Téléphone** : `+216 98 408 727`
- **E-mail** : `taieb.jerbi@taieb-lexpert.com`

---

## Mise en ligne en 4 étapes (GitHub + Vercel + Squarespace Domains)

### Étape 1 — Créer le dépôt GitHub
1. Créez un nouveau dépôt privé sur GitHub (ex. `taieb-lexpert-web`).
2. Décompressez ce dossier et poussez son contenu :
   ```bash
   git init
   git add .
   git commit -m "Initial launch: taieb-lexpert.com"
   git branch -M main
   git remote add origin https://github.com/<votre-compte>/taieb-lexpert-web.git
   git push -u origin main
   ```

### Étape 2 — Déployer sur Vercel (0 $/mois)
1. Rendez-vous sur `vercel.com` → **Add New → Project** → importez `taieb-lexpert-web`.
2. **Framework Preset** : `Other` (laisser Build Command vide, Output Directory : `.`).
3. Cliquez sur **Deploy**. Votre site est en ligne en ~15 secondes avec URLs propres (`/cabinet`, `/expertises`, `/methodologie`, `/accreditation`, `/contact`).

### Étape 3 — Relier votre domaine `taieb-lexpert.com` (Squarespace Domains)
1. Dans **Vercel → Project → Settings → Domains**, ajoutez `taieb-lexpert.com` et `www.taieb-lexpert.com`.
2. Dans **Squarespace → Domains → `taieb-lexpert.com` → DNS Settings** :
   - Supprimez les enregistrements par défaut *Squarespace Parking* (`A` / `CNAME`).
   - Ajoutez les 2 enregistrements exacts ci-dessous :

| Host | Type | Data / Value |
|---|---|---|
| `@` | `A` | `76.76.21.21` |
| `www` | `CNAME` | `cname.vercel-dns.com` |

3. Le certificat SSL HTTPS (`https://taieb-lexpert.com`) s’active automatiquement en quelques minutes.

### Étape 4 — Activer Supabase (formulaire + base du futur backend)
> **Note** : Tant que ces variables ne sont pas renseignées dans Vercel, le formulaire de contact bascule automatiquement vers un envoi direct `mailto:taieb.jerbi@taieb-lexpert.com` — il fonctionne dès le Jour 1 !

1. Créez un projet gratuit sur `supabase.com`.
2. Ouvrez **SQL Editor**, collez le contenu de [`supabase/schema.sql`](supabase/schema.sql) et cliquez sur **Run** (crée la table `contact_requests` protégée par Row Level Security).
3. Dans **Vercel → Settings → Environment Variables**, ajoutez :
   - `SUPABASE_URL` : URL de votre projet (`https://xxxx.supabase.co`)
   - `SUPABASE_SERVICE_ROLE_KEY` : clé `service_role` (Supabase → Settings → API)
   - *(Optionnel — alertes e-mail instantanées)* `RESEND_API_KEY` : clé API gratuite sur `resend.com` (domaine `taieb-lexpert.com` vérifié) et `CONTACT_NOTIFY_EMAIL=taieb.jerbi@taieb-lexpert.com`
4. Redéployez une fois sur Vercel : chaque soumission du formulaire est enregistrée dans Supabase **et** prête pour votre futur tableau de bord `/admin` (gestion des dossiers, ordonnances, rapports, calendrier de visites sur Mahdia).
