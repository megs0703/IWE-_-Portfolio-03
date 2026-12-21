# Chess

Update this README whenever you change the way to install, start or test the project, e.g. a new port, an additional dependency or another start command.

## Submission

If you use GitLab, link to the tag `submission-portfolio-03` in your repository:
<!-- Replace this comment with the link before you submit. -->

## Requirements

- [Bun](https://bun.com)
- [Caddy](https://caddyserver.com)
- [xh](https://github.com/ducaale/xh) or curl for testing

## Running

Start the move generator in the folder `move-generator`:

```sh
cd move-generator
bun install
bun run dev
```

It listens for gRPC on `127.0.0.1:50051` and restarts whenever a file changes.

Start the web application server in a second terminal, in the folder `web-application-server`:

```sh
cd web-application-server
bun install
bun run dev
```

It listens on `127.0.0.1:3000` and restarts whenever a file changes.

Start the web server in a third terminal, from this folder:

```sh
caddy run --config web-server/Caddyfile
```

Caddy serves `https://localhost:8443` with its own certificate, which your browser and your HTTP client flag as untrusted.
It serves the page at `https://localhost:8443/` and forwards every request under `/api/` to the web application server.
Stop each server with `Ctrl+C`.

## Testing

```sh
xh post --verify=no https://localhost:8443/api/games
curl -k -X POST https://localhost:8443/api/games
```
