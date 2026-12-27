# Installation Windows — Cabinet dentaire

Application locale pour un cabinet, sans Internet, utilisable depuis plusieurs postes du réseau.

## Prérequis

- Windows 10 ou 11
- Node.js 22 LTS
- MongoDB Community 7 ou plus, avec les outils (`mongod`, `mongosh`)
- Chrome ou Edge

## 1. MongoDB en replica set à un nœud

Les transactions exigent un replica set. Sur cette machine de développement, un replica set dédié écoute sur le port **27018** pour ne pas modifier une autre instance MongoDB.

```powershell
cd backend
npm run mongo:start
```

Les données sont stockées hors OneDrive, dans `%LOCALAPPDATA%\cabinet-dentaire\mongo-rs`.

Pour un serveur de cabinet, configurez le service MongoDB avec :

```yaml
replication:
  replSetName: rs0
net:
  bindIp: 127.0.0.1
  port: 27017
```

Puis initialisez une seule fois :

```javascript
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })
```

Activez ensuite l’authentification MongoDB et n’ouvrez aucun port vers Internet.

## 2. Backend

```powershell
cd backend
copy .env.example .env
npm install
npm run dev
```

L’API écoute sur `http://localhost:5000`.

Comptes fictifs créés au premier démarrage :

- médecin : `dr.martin` / `DentisteTest1!`
- secrétaire : `sec.dupont` / `SecretaireTest1!`

Changez ces mots de passe avant toute utilisation réelle.

## 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Ouvrez `http://localhost:5173`.

## 4. Sauvegarde

Dans Paramètres, le médecin peut lancer une sauvegarde. Les fichiers sont écrits dans `backend/backups`. Copiez-les aussi sur un disque externe.

La restauration exige le mot de passe du médecin et la saisie du mot `RESTAURER`.

## 5. Réseau local

Les autres postes ouvrent l’adresse du serveur. En production, prévoyez HTTPS avec un certificat interne, un nom fixe (`cabinet.local`) et le seul port HTTPS sur le réseau privé.
