## What it is

## Run it locally

```sh
fnm exec --using=22.23.4 npm ci
fnm exec --using=22.23.4 npm run build
fnm exec --using=22.23.4 npm run check
fnm exec --using=22.23.4 npm test -- --testTimeout=20000 --hookTimeout=30000
fnm exec --using=22.23.4 npm run dev
```

## Add a day

## Deploy to Cloudflare

```sh
fnm exec --using=22.23.4 npx wrangler login
fnm exec --using=22.23.4 npm run deploy
```

## How it was made

## Licence
