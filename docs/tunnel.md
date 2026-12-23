# Vercel, Cloudflare Tunnel and Traefik

Use the same bare `APP_DOMAIN=teamflow.mydomain.com.np` in the two production environments. Replace the example with your own dedicated hostname. Keep the `api.` prefix out of that variable.

| Host                           | DNS and destination                                      | Traffic                                                         |
| ------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------- |
| `teamflow.mydomain.com.np`     | DNS-only record supplied by Vercel                       | Pages, Server Components, assets and web health                 |
| `api.teamflow.mydomain.com.np` | Proxied Cloudflare Tunnel route to `https://traefik:443` | NestJS on port 4000, including Socket.IO, uploads and downloads |

A profile page load goes from the browser to Vercel. The Server Component requests `/api/auth/me` through the API hostname and sends the rendered response to the browser. Saving the profile goes directly from the browser to the API. Page navigation and `router.refresh()` can trigger more Server Component reads. Local development keeps its Docker proxy.

## Before switching traffic

1. **Verify Cloudflare edge TLS first.** If your full Cloudflare zone is `mydomain.com.np`, its default Universal SSL certificate covers `teamflow.mydomain.com.np` but excludes the deeper API name. Arrange a certificate covering `api.teamflow.mydomain.com.np`, for example with Advanced Certificate Manager or Total TLS. Check its status under SSL/TLS → Edge Certificates. Traefik's ACME certificate secures the tunnel's separate origin connection. [Cloudflare certificate coverage](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/limitations/)
2. Reserve the entire TeamFlow subtree for trusted services. The short-lived access cookie is shared with children of this hostname. The refresh cookie stays on the API host. [Cookie details](authentication.md#split-host-cookies)
3. Check the [release checklist](release.md#deploy-and-recover) and backups. Rehearse with `make check-vercel-build` and `make test-e2e`. The latter includes `make test-split`, which uses disposable test data, a local test certificate and the resolved production router rule. It requires no live DNS or deployment secrets.
4. Save the old tunnel route, DNS values and image references. Plan a short maintenance window for an existing installation. Ask users to sign out beforehand. Sessions on the old web hostname require a fresh sign-in after cutover.

## Prepare Vercel

1. Import the repository and select **Next.js**. Set the root directory to `apps/web`. Include files outside the root directory for the workspace lockfile and `tsconfig.base.json`. Choose Node.js 24.x and use the default pnpm install, build and output settings. [Monorepos](https://vercel.com/docs/monorepos) · [Build configuration](https://vercel.com/docs/builds/configure-a-build)
2. Set **only** `APP_DOMAIN=teamflow.mydomain.com.np` in production. Keep backend secrets, `.env.production`, SMTP, storage, database and Grafana credentials off Vercel. The Next.js build derives the public HTTPS API origin. Redeploy after changing the hostname. [Next.js build-time values](https://nextjs.org/docs/app/guides/environment-variables)
3. Deploy the production build. Set the [function region](https://vercel.com/docs/functions/configuring-functions/region) close to your home server. Compare warm and cold requests before settling on a region. The server's upload bandwidth, tunnel and route to the Vercel region affect SSR.
4. Add the web hostname in Vercel Domains and record the DNS values it supplies. Wait to replace the old web record until the API is ready. Authentication only works on the configured origin. Disable unused preview builds or give previews their own dedicated domain and backend. Do not allow arbitrary `*.vercel.app` origins.

## Prepare the server and API tunnel

1. Keep the shared external `proxy` network for cloudflared, Traefik and NestJS. The existing `websecure` entrypoint, `cloudflare` DNS challenge resolver and Tailscale host binding can stay. The tunnel connects to Traefik over Docker networking. No TeamFlow host ports are needed.
2. Keep the [production backend settings](../README.md#production-containers) in the server's `.env.production`. Use the same `APP_DOMAIN` as Vercel. Compose derives `WEB_URL`, `CORS_ORIGIN` and `PUBLIC_API_URL`. Keep existing database, storage and signing keys. Configure the visitor IP rule below for the API hostname.
3. Run `make prod-up`, then `make prod-ps`. Confirm with `make prod-logs SERVICES="server worker prometheus"`. Traefik discovers the API container and requests its origin certificate. The old web container may be reported as an orphan during the upgrade. Keep it until verification. Avoid broad orphan removal on a shared host.
4. In Cloudflare **Networking → Tunnels**, select the existing tunnel and add a published application route with these values. Leave WebSockets enabled. Exclude the API hostname from cache-everything rules, browser challenges on API requests and interactive access gates that would block SSR or preflight requests. [Tunnel origin settings](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/cloudflared-parameters/origin-parameters/)

| Route setting      | Value                          |
| ------------------ | ------------------------------ |
| Hostname           | `api.teamflow.mydomain.com.np` |
| Path               | Empty                          |
| Service            | HTTPS                          |
| Service URL        | `traefik:443`                  |
| Origin Server Name | `api.teamflow.mydomain.com.np` |
| HTTP Host Header   | `api.teamflow.mydomain.com.np` |
| No TLS Verify      | Off                            |

The origin name selects the certificate and the Host header selects the API router. The router admits the public application endpoints, `/api/health/ready` and `/realtime/socket`. API docs and metrics remain off the public route.

## Per-visitor rate limits

Use an independent secret so requests arriving via other routes cannot choose their rate limit by sending a forged IP header. Generate it once on the server.

```sh
docker run --rm --network none node:24-bookworm-slim node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
```

1. Set `TEAMFLOW_ORIGIN_SECRET` in `.env.production` to the generated 64 hexadecimal characters. Keep this value out of Git and logs. Restrict access to the Cloudflare rules that contain it.
2. In the Cloudflare zone, open **Rules → Overview → Create rule → Request Header Transform Rule**. Match the exact API hostname `api.teamflow.mydomain.com.np` and URI path starting with `/api/`. Choose **Set static** for `X-Teamflow-Origin` and paste the same secret. Deploy the rule. Cloudflare supplies `CF-Connecting-IP` automatically. [Cloudflare header rules](https://developers.cloudflare.com/rules/transform/request-header-modification/create-dashboard/)
3. Run `make prod-up` for the first deployment or `make prod-start` after changing the secret on a running deployment. Missing or invalid credentials and malformed addresses fall back to the proxy's shared rate limit. Do not set this header in Vercel or browser code. Per-account limits always apply.

## Cut over and verify

1. Before switching the web hostname, open `https://api.teamflow.mydomain.com.np/api/health/ready`. Require a valid HTTPS certificate and a 200 ready response. Verify `/api/metrics` and `/api/docs` return 404. Stop here if any check fails.
2. Remove the former web hostname's published tunnel route and its conflicting DNS entry. Create the **DNS-only** record shown by Vercel. Leave the API route proxied. Verify the frontend certificate in Vercel. [Vercel DNS guidance](https://vercel.com/docs/security/reverse-proxy)
3. Open the web app's `/status` and sign in. Verify the dashboard, profile reload, editing, avatar, attachment download and email links. Confirm direct browser API requests use the API hostname and only that host receives the new refresh cookie. Check that old access expiry triggers a successful refresh. Test a live board in two browsers and confirm a 101 WebSocket upgrade on the API hostname.
4. Compare browser Network timings for a warm profile reload, a dashboard navigation and a profile save against the previous deployment. Inspect the function region and API response times if SSR is slow. Avoid shared caching of authenticated pages and API responses.
5. Once verified, run `make prod-retire-web` on the existing server to stop the old web container and release its memory. Skip this for a new installation. Subsequent backend deployments use `make prod-up`. Deploy web changes through Vercel.

For rollback, restore the previous compatible web and API releases together, restore the former web tunnel route and DNS, then verify sign-in and real-time updates again. Follow the [recovery checklist](release.md#deploy-and-recover) if schema changes occurred.
