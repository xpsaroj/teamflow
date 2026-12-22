# Cloudflare Tunnel and Traefik

Production uses one public hostname. Cloudflare sends requests through your existing token-based tunnel to Traefik over HTTPS. Traefik forwards every path to Next.js on port 3000. Next.js handles pages and forwards the application API and `/realtime/socket` to NestJS over TeamFlow's private network.

## Server setup

1. Use the existing external Docker network `proxy` shared by `cloudflared` and Traefik. Traefik must be reachable as `traefik` there, with its Docker provider enabled, a `websecure` entry point on port 443 and a working DNS-01 resolver named `cloudflare`. The existing host binding to the Tailscale IP can stay. The tunnel connects directly over Docker.
2. In TeamFlow's `.env.production`, set `APP_DOMAIN=teamflow.example.com` using your hostname without the scheme, path or port. This sets the router's Host rule and the application's HTTPS origin. `WEB_PORT` is for development. Keep the tunnel token with cloudflared and the DNS API token with Traefik.
3. Complete the [production settings](../README.md#production-containers) and optionally configure [per-visitor rate limits](#per-visitor-rate-limits). Run `make prod-up` and `make prod-ps`. Traefik discovers the labeled web container and requests a certificate. Check Traefik's logs for certificate errors before publishing.

Only the web service joins `proxy`. TeamFlow publishes no host ports. The host's Tailscale binding limits direct access to Traefik's published port. Publishing a tunnel route makes the site reachable on the Internet with TeamFlow's own sign-in.

## Publish through the regular Cloudflare dashboard

Open **Networking → Tunnels**, select your existing tunnel and add a published application route for the full hostname. Leave the path empty to include all pages, API requests and WebSockets. Use the tunnel's DNS route for this hostname. [Cloudflare dashboard guide](https://developers.cloudflare.com/changelog/post/2026-02-20-tunnel-core-dashboard/)

| Route setting      | Value                         |
| ------------------ | ----------------------------- |
| Hostname           | Same hostname as `APP_DOMAIN` |
| Service type       | HTTPS                         |
| Service URL        | `traefik:443`                 |
| Origin Server Name | Same hostname as `APP_DOMAIN` |
| HTTP Host Header   | Same hostname as `APP_DOMAIN` |
| No TLS Verify      | Off                           |

The origin server name selects Traefik's certificate and the HTTP Host header selects TeamFlow's router. Leave WebSockets enabled and exclude authenticated pages and API responses from custom cache rules. [Cloudflare origin settings](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/cloudflared-parameters/origin-parameters/)

## Per-visitor rate limits

Use an independent secret so requests arriving via other routes cannot choose their rate limit by sending a forged IP header. Generate it once on the server.

```sh
docker run --rm --network none node:24-bookworm-slim node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
```

1. Set `TEAMFLOW_ORIGIN_SECRET` in `.env.production` to the generated 64 hexadecimal characters. Keep this value out of Git and logs. Restrict access to the Cloudflare rules that contain it.
2. In the Cloudflare zone, open **Rules → Overview → Create rule → Request Header Transform Rule**. Match the exact TeamFlow hostname and URI path starting with `/api/`. Choose **Set static** for `X-Teamflow-Origin` and paste the same secret. Deploy the rule. Cloudflare supplies `CF-Connecting-IP` automatically. [Cloudflare header rules](https://developers.cloudflare.com/rules/transform/request-header-modification/create-dashboard/)
3. Run `make prod-up` for the first deployment or `make prod-start` after changing the secret on a running deployment. Missing or invalid credentials and malformed addresses fall back to the proxy's shared rate limit. Per-account limits always apply.

## Verify the public route

- Open `https://teamflow.example.com/status` using your hostname. A tunnel TLS error calls for checking the certificate and origin server name. A Traefik 404 calls for checking the Host header and router.
- Sign in, open your profile and check that the browser stays on your public hostname. Upload and download an attachment.
- Open the same board in two signed-in browsers. Confirm a move appears in the other browser and the WebSocket request to `/realtime/socket` receives HTTP 101.
- Confirm `/api/metrics` and `/api/docs` return 404 publicly. Prometheus scrapes NestJS over the private network.
