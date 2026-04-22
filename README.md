# Jira Worklog Assistant

App web local para automatizar el registro de horas en Jira con ayuda de IA.

## Inicio rápido

1. Clonar el repositorio
2. `npm run install:all`
3. Copiar `backend/.env.example` a `backend/.env` y completar las variables
4. `npm run dev`
5. Abrir http://localhost:5173
6. Completar la configuración en Settings y verificar conexiones

## Cómo obtener los tokens

### Jira API Token
Profile → Manage account → Security → API tokens → Create API token

### GitHub Token
Settings → Developer settings → Personal access tokens → Tokens (classic)
Scopes requeridos: `repo`, `read:user`

### OpenAI API Key
https://platform.openai.com → API keys → Create new secret key

## Stack

- **Frontend**: React 18 + Vite + TailwindCSS
- **Backend**: Node.js 20 + Express (puerto 3001)
- **IA**: OpenAI GPT-4o
- **Integraciones**: Jira REST API v3, GitHub REST API v3
# jira-logger
