# Serverless product service

A read-only copy of the product service that runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/) instead of in Docker. SpikeFlow sends requests here when an operation goes over the limits in its routing policy.

"Serverless" means there is no server for you to run. You upload the code, and the host starts it when a request arrives and runs more copies when many arrive.

## Data

The Docker service reads from Postgres on a private Docker network, which a cloud function cannot reach. This version answers from `src/products.json`, a snapshot of the product table, so:

- Product changes made in Docker do not appear here until the file is updated and deployed again.
- Mutations are refused with a `READ_ONLY` error.

The GraphQL schema is imported from `product-service`, so both versions expose the same API.

## Deploy

```powershell
npm install
npx.cmd wrangler login    # opens the browser to sign in to Cloudflare
npx.cmd wrangler deploy   # prints the public URL
```

Save the printed `https://….workers.dev` URL as the **Serverless Endpoint** of the service in the SpikeFlow dashboard.

## Require a token (optional)

The URL is public. To accept only SpikeFlow's requests, choose a long random value, store it with `npx.cmd wrangler secret put AUTH_TOKEN`, put the same value in `SERVERLESS_AUTH_TOKEN` in the root `.env`, and restart the gateway.

## Develop

- `npm run dev` runs it at `http://localhost:8787`. From the gateway container, use `http://host.docker.internal:8787/`.
- `npm test` and `npm run typecheck` check it.
