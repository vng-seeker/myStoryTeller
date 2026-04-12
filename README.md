# Mes Histoires - Generateur d'histoires illustrees pour enfants

Application web locale qui genere des histoires personnalisees et illustrees pour enfants,
avec stockage hors-ligne pour lecture sur iPad en voyage.

## Lancement rapide (Docker)

```bash
docker compose up --build
```

L'application est accessible sur **http://localhost:8080**

### Premiere utilisation

1. Ouvrir **http://localhost:8080/settings**
2. Coller une cle API Google Gemini (obligatoire pour les illustrations)
3. Optionnel : coller une cle API Anthropic pour utiliser Claude comme generateur de texte
4. Cliquer sur **Enregistrer**, puis **Tester la connexion**
5. Aller sur **Nouvelle histoire** et laisser la magie operer

### Utilisation sur iPad (hors-ligne)

1. Generer les histoires sur le PC (Docker en marche)
2. Sur l'iPad, ouvrir Safari et aller sur `http://<IP-DU-PC>:8080`
3. Naviguer dans la bibliotheque pour que les histoires se synchronisent
4. Appuyer sur **Partager** > **Sur l'ecran d'accueil**
5. L'application fonctionne ensuite sans Internet

### Donnees persistantes

Les histoires, images et configuration sont stockees dans un volume Docker `storyteller-data`.
Pour sauvegarder les donnees :

```bash
docker compose cp mes-histoires:/app/data ./backup-data
```

### Developpement

Backend seul (hot-reload) :

```bash
docker compose -f docker-compose.dev.yml up --build
```

Frontend (dans un autre terminal) :

```bash
cd frontend && npm install && npm run dev
```

Le frontend dev tourne sur `http://localhost:5173` avec proxy vers le backend Docker.

## Stack technique

- **Backend** : Python 3.12, FastAPI, SQLAlchemy, SQLite
- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion
- **IA texte** : Google Gemini ou Anthropic Claude (au choix)
- **IA images** : Google Gemini (Nano Banana 2)
- **Offline** : PWA avec Service Worker + IndexedDB
