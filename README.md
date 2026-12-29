# Tribu — Réseau social temps réel

**Tribu** est une application web Full-Stack de réseau social temps réel, conçue avec une attention particulière portée à la **simplicité, la lisibilité et la convivialité** (notamment pour un public familial ou légèrement plus âgé).

L'interface privilégie les vrais noms (**Prénom Nom**), des dates relatives en français (*Maintenant*, *Il y a 2 heures*, *Hier*…), une navigation épurée et des mises à jour instantanées sans rechargement de page.

---

## ✨ Fonctionnalités principales

- **Authentification & Session sécurisée** : Inscription, connexion et persistance de session par JWT (`Passport` + `AuthContext`).
- **Flux d'actualité temps réel hybride** : Mise à jour locale immédiate pour l'auteur couplée à une diffusion WebSocket (`Socket.IO`) avec déduplication pour tous les membres connectés.
- **CRUD complet sur les publications et commentaires** : Création, modification inline et suppression (avec contrôle strict de propriété côté API).
- **Médias & Galerie immersive** :
  - Upload multiple d'images et de vidéos courtes sur **Supabase Storage**.
  - Nettoyage automatique des fichiers sur Supabase lors de la suppression d'une publication ou du remplacement d'un avatar.
  - Grille adaptative dans les publications, onglet **Album photos & vidéos** global et visionneuse plein écran (**Lightbox**) navigable au clavier (`←`, `→`, `Échap`).
- **Tri, filtres & pagination** : Filtrage réactif (*Plus récents*, *Les plus commentés*, *Posts avec médias*, *Album photos & vidéos*) et chargement progressif (*Voir plus*).
- **Dashboard personnel (`/dashboard`)** : Modification du profil (prénom, nom, pseudo), upload d'avatar (images ≤ 5 Mo), statistiques rapides et gestion de ses propres publications.
- **Recherche de membres & Profils publics (`/profile/[id]`)** : Barre de recherche temps réel avec *debounce* dans le Header et consultation des pages publiques des membres.

---

## 🛠️ Stack technique

| Couche | Technologies |
| :--- | :--- |
| **Front-end (`web/`)** | Next.js (App Router), React, TypeScript, Tailwind CSS, `socket.io-client` |
| **Back-end (`api/`)** | NestJS, TypeScript, Passport JWT, Socket.IO (`EventsGateway`), Multer |
| **Base de données** | PostgreSQL, Prisma ORM |
| **Stockage médias** | Supabase Storage (bucket `medias`) |

---

## 🏗️ Architecture du projet

Le dépôt est organisé en monorepo composé de deux applications indépendantes :

```text
Tribu/
├── api/                 # Back-end NestJS (REST API + WebSockets + Prisma)
│   ├── prisma/          # Schéma Prisma (User, Post, Comment, Media)
│   └── src/
│       ├── auth/        # Authentification JWT, profil & avatar
│       ├── posts/       # CRUD publications + flux personnel
│       ├── answers/     # CRUD commentaires temps réel
│       ├── media/       # Upload & suppression Supabase Storage
│       ├── users/       # Recherche de membres & profils publics
│       └── events/      # Gateway WebSocket Socket.IO
└── web/                 # Front-end Next.js (App Router)
    ├── hooks/           # Hook personnalisé useSocket
    └── app/
        ├── components/  # Header, UserSearch, CreatePost, PostCard, MediaGallery
        ├── context/     # AuthContext (session globale)
        ├── utils/       # Formatage des dates relatives
        ├── dashboard/   # Espace personnel
        ├── profile/[id] # Profils publics
        ├── login/       # Connexion
        └── register/    # Inscription
```

### 🔄 Synchronisation temps réel (modèle hybride)
Pour garantir une réactivité instantanée tout en gardant la communauté synchronisée, les actions de l'utilisateur mettent à jour l'état local immédiatement, tandis que l'API diffuse les événements Socket.IO suivants (`newPost`, `newMedia`, `postUpdated`, `postDeleted`, `newAnswer`, `answerUpdated`, `answerDeleted`) avec déduplication par `id` côté client.

---

## ⚠️ Contraintes techniques & Choix d'architecture (MVP)

- **Gestion des médias** : Les fichiers sont limités à **50 Mo** et **5 médias par publication** (vidéos courtes de 1 à 2 minutes recommandées). Les photos de profil (avatars) sont limitées à **5 Mo** (formats image uniquement).
- **Raison technique** : Préservation des ressources mémoire du serveur NestJS sur l'infrastructure **Render** et alignement avec le quota par fichier de **Supabase Storage**.
- **Évolution future (V2)** : Intégration d'un protocole d'upload direct (**Tus** / URLs pré-signées vers **AWS S3**) et transcodage asynchrone via un service dédié (**Cloudflare Stream** ou **Mux**).

---

## 📡 Aperçu des routes API

| Module | Méthode | Route | Accès | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `POST` | `/auth/register` | Public | Création d'un compte |
| | `POST` | `/auth/login` | Public | Connexion (retourne un JWT) |
| | `GET` | `/auth/me` | Protégé | Profil de l'utilisateur connecté |
| | `PATCH` | `/auth/me` | Protégé | Mise à jour du profil |
| | `POST` | `/auth/me/avatar` | Protégé | Upload/remplacement de l'avatar |
| **Posts** | `GET` | `/posts` | Public | Récupération du flux global |
| | `GET` | `/posts/me` | Protégé | Publications de l'utilisateur connecté |
| | `POST` | `/posts` | Protégé | Création d'une publication |
| | `PATCH` | `/posts/:id` | Protégé | Modification (auteur uniquement) |
| | `DELETE` | `/posts/:id` | Protégé | Suppression + nettoyage Supabase |
| **Médias** | `POST` | `/posts/:postId/media` | Protégé | Upload des médias liés à un post |
| **Commentaires** | `POST` | `/posts/:postId/answers` | Protégé | Ajout d'un commentaire |
| | `PATCH` | `/posts/:postId/answers/:answerId` | Protégé | Modification (auteur uniquement) |
| | `DELETE` | `/posts/:postId/answers/:answerId` | Protégé | Suppression (auteur uniquement) |
| **Utilisateurs** | `GET` | `/users/search?q=` | Public | Recherche de membres par nom/pseudo |
| | `GET` | `/users/:id` | Public | Profil public et publications d'un membre |

---

## 🚀 Installation en local

### Prérequis
- Node.js (v18+)
- Une base PostgreSQL et un bucket public `medias` sur Supabase Storage

### 1. Cloner le projet
```bash
git clone [https://github.com/flonkita/tribu.git](https://github.com/flonkita/tribu.git)
cd tribu
```

### 2. Configurer et lancer le Back-end (`api/`)
```bash
cd api
npm install
```

Créez un fichier `.env` dans `api/` :
```env
DATABASE_URL="postgresql://..."
JWT_SECRET="votre_clef_secrete_jwt"
SUPABASE_URL="[https://votre-projet.supabase.co](https://votre-projet.supabase.co)"
SUPABASE_KEY="votre_clef_supabase"
```
*(Adaptez les noms des clés Supabase si votre `MediaService` utilise `SUPABASE_SERVICE_ROLE_KEY` ou un nom spécifique.)*

Puis générez le client Prisma et lancez le serveur :
```bash
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```
L'API démarre par défaut sur `http://localhost:3000`.

### 3. Configurer et lancer le Front-end (`web/`)
Dans un second terminal :
```bash
cd web
npm install
```

Créez un fichier `.env.local` dans `web/` :
```env
NEXT_PUBLIC_API_URL="http://localhost:3000"
```

Lancez le serveur de développement :
```bash
npm run dev
```
L'application est accessible sur `http://localhost:3001` (ou `3000` selon le port disponible).
