# Sebigol

Web para armar equipos de fútbol parejos. Cada organización (SEBIGUS, LOSPI) tiene su plantel, cada jugador tiene su carta estilo FIFA con 4 stats (Tiro, Pase, Gambeta, Ritmo) que salen del promedio de los votos de todos, y el sorteo arma equipos parejos.

## Stack

Next.js 16 (App Router), Tailwind 4, Motion para animaciones, Postgres con Prisma 6. Se despliega con Docker Compose.

## Cómo se entra

1. El organizador da de alta el DNI de cada jugador desde **Panel organizador**.
2. El jugador entra con su DNI. Si no está invitado a ninguna organización, se queda en el login.
3. La primera vez elige un PIN de 4 números. Después entra con DNI + PIN (5 intentos fallidos bloquean 10 minutos; el organizador puede resetear el PIN).
4. Si está en una sola organización entra directo; si está en varias ve un menú con la vista previa de cada una.

El organizador principal (`ADMIN_DNI`) se crea solo al arrancar y queda como organizador de SEBIGUS y LOSPI.

## Highlights

Desde que empieza un partido, el organizador y los ayudantes suben videos (MP4, MOV o WebM, hasta 1 GB cada uno) y los ve toda la organización. Se suben en partes de 8 MB, para no pasar el límite de nginx y poder reintentar si se corta la conexión. Los archivos quedan en `UPLOAD_DIR/videos`. El server no convierte formatos: lo que el navegador no reproduce (por ejemplo AVI) hay que pasarlo antes a MP4.

## Desarrollo local

```bash
cp .env.example .env   # completar DATABASE_URL, SESSION_SECRET y ADMIN_DNI
npm install
npx prisma migrate dev
node --env-file=.env scripts/bootstrap.mjs
npm run dev
```

## Deploy (server)

Primera vez:

```bash
git clone https://github.com/ezetarsi/fulbo.git && cd fulbo
cp .env.example .env   # completar SESSION_SECRET (openssl rand -base64 48), ADMIN_DNI, POSTGRES_PASSWORD
docker compose up -d --build
```

Actualizar:

```bash
git pull
docker compose up -d --build app
docker compose logs -f app   # revisar errores
```

Al arrancar, el contenedor aplica las migraciones pendientes y crea los datos base.
