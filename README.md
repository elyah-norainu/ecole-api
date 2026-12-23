# Cursus — API REST de l'école de formation

Node.js, Express, SQLite, JWT. Interface web, Swagger UI et collection Postman inclus.

## Installation en 5 étapes

1. `npm install`
2. `cp .env.example .env` puis renseigner `OPENAI_API_KEY` (voir IA ci-dessous)
3. `npm run seed` (crée la base et les données de test)
4. `npm start`
5. Ouvrir http://localhost:3000

## Compte de test

- Email : `admin@ecole.test`
- Mot de passe : `Admin@2027`

## Adresses

| Ressource | URL |
|---|---|
| Interface web | http://localhost:3000 |
| Swagger UI | http://localhost:3000/api/docs |
| API | http://localhost:3000/api/v1 |

## Données de test (seeders)

3 formateurs, 5 cours, 4 étudiants, 6 inscriptions, 1 utilisateur.
Les cours 4 et 5 n'ont pas de description : ils servent à tester l'IA.

## IA

Les variables `OPENAI_API_KEY`, `OPENAI_BASE_URL` et `OPENAI_MODEL` du `.env` suffisent pour changer de fournisseur (Google AI Studio, Groq, OpenAI).
Sans clé valide, les endpoints de génération répondent `503`.

## Webhook

`WEBHOOK_SECRET=secret_examen_2027`. La signature est calculée sur le corps brut : `sha256=` + HMAC-SHA256 hexadécimal.

## Postman

Importer `postman/collection_ecole_NomPrenom.json` et `postman/env_dev_NomPrenom.json`, choisir l'environnement, lancer le Collection Runner.
Le serveur doit être démarré.

## Structure

- `src/` : serveur, routes, authentification, client IA
- `public/` : interface web et thème Swagger
- `openapi.yaml` : spécification OpenAPI 3
- `postman/` : collection et environnement
- `screenshots/` : captures à fournir
