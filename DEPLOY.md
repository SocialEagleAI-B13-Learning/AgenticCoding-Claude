# Deploying to the VPS (Hostinger, Ubuntu 24.04, existing Traefik)

Live at: https://survey.srv2176885.hstgr.cloud (register: `/register`)

The server already runs Traefik on ports 80/443 (host network, Let's Encrypt resolver `letsencrypt`)
alongside other apps, so this stack publishes **no host ports**; Traefik routes by hostname using
the labels in `docker-compose.prod.yml` (`/api/*` -> backend, everything else -> frontend).

- App folder on the server: `/docker/fashion-survey` (secrets in `/docker/fashion-survey/.env`, mode 600)
- Required `.env` keys: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `SECRET_KEY` (>= 32 chars),
  `IP_HASH_SALT`, `ENVIRONMENT=production`, `APP_HOST`, `FRONTEND_URL`, `VITE_API_URL`
  (`FRONTEND_URL` and `VITE_API_URL` are both `https://<APP_HOST>`; the frontend appends `/api/v1`).

## Update after code changes

```bash
# from the project root on your machine
tar czf - --exclude=node_modules --exclude=__pycache__ --exclude=dist --exclude=.env \
  backend frontend docker-compose.yml docker-compose.prod.yml .env.example \
  | ssh root@SERVER 'tar xzf - -C /docker/fashion-survey'
ssh root@SERVER 'cd /docker/fashion-survey && docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build'
```

Database migrations run automatically when the backend container starts.

## Operations

```bash
cd /docker/fashion-survey
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f backend
# backup the database
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > backup-$(date +%F).sql
```

Notes: `TRUST_PROXY_HEADERS=true` is set only in the prod overlay because the backend is reachable
only through Traefik; never enable it if the backend is exposed directly.
