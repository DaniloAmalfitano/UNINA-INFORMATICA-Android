# NeaCode PWA (Firebase Hosting)

Progressive Web App dedicata per **NeaCode — UNINA Informatica**, alimentata dallo stesso feed statico `api/v1/` e compatibile con lo schema backup (`UserBackupSnapshot` + Firestore `/users/{uid}`) dell'app Android nativa.

## Sviluppo Locale

```bash
cd pwa
npm install
npm run dev
```

## Configurazione Firebase Auth & Cloud Sync (opzionale)

1. Copia `.env.example` in `.env` e inserisci le chiavi Web del progetto Firebase `unina-informatica-c005`.
2. Assicurati che il dominio Firebase Hosting sia tra i domini autorizzati in Firebase Authentication.

## Build & Deploy su Firebase Hosting

```bash
cd pwa
npm run build

cd ../firebase
npx firebase-tools login
npx firebase-tools deploy --only hosting
```
