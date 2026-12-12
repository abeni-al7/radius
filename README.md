# Radius

See what a Terraform plan destroys before you approve it.

Radius reads the JSON form of a plan (`terraform show -json plan.out`) and hangs a tag on every change that can hurt: a database replaced because an attribute forces a new one, a rename that will delete the real queue because there is no `moved` block, a port opened to the internet, a policy that grows to `s3:*`, versioning or backups turned off, a secret that changes. Tags come worst first, each with the attribute, its before and after values, and what to do. The verdict (hold, review or routine) leads the page, with one padlock per hold.

**Live:** https://radius-plans.vercel.app (open an example, or drop your own plan; it never leaves the tab)

![Radius reviewing the orders example](docs/media/radius-demo.gif)

## What it checks

| Tag | When |
| --- | --- |
| Data destroyed, Data replaced | A resource that holds data (databases, buckets, volumes, queues, keys, DNS zones and more) is destroyed, or replaced because of the attributes in `replace_paths` |
| Rename without a moved block | A destroy and a create of the same type with at least 75% of the same settings. The tag gives the `moved` block to paste |
| Network exposure widened | New ingress from `0.0.0.0/0` or `::/0`, public database access, public bucket settings |
| Permissions widened | New wildcard actions or resources, `NotAction`, `iam:PassRole`, administrator policies or roles |
| Protection removed | Deletion protection, backups, final snapshots, versioning, encryption and similar flags turned off |
| Replaced, Secret value changes | Notes: anything else replaced, and sensitive values that change (masked) |

Sensitive values are masked once, when the attribute diff is built, so the page, the pull request comment, a shared link and Explain never see them.

## Use it

In the browser: open the page, drop `plan.json` or paste it. The side panel lists every changed resource with its attribute diff, writes a Markdown comment for the pull request, makes a 30-day link (tags only, never the plan, values optional) and, with your own Gemini key, writes a short plain-English review that cites the tags.

In CI:

```sh
terraform plan -out plan.out
terraform show -json plan.out > plan.json
node core/src/cli.ts check plan.json --fail-on hold          # exit 1 on hold
node core/src/cli.ts check plan.json --format markdown       # the comment
```

## Run it locally

```sh
npm install
npm test                       # core and web tests
cd server && go test ./...     # share server
cd server && go run ./cmd/radius-api   # in-memory store on :8796
cd web && npm run dev          # http://localhost:5186
```

## How it is built

- `core/`: TypeScript, no dependencies. Plan reader, masked attribute diff, review rules, comment, share format, CLI. Used by the page (in a Web Worker), the CLI and the tests.
- `web/`: React and Vite. The design is a lockout tag board: signal-word bands after ANSI Z535 on a graphite shell.
- `server/`: Go and Neon Postgres. Stores shared reviews for 30 days behind an origin check, body limit, rate limits and a hashed delete key.

[Architecture](docs/ARCHITECTURE.md), [decision records](docs/adr/), [deploying](docs/DEPLOY.md).

The two built-in plans are hand-written examples in Terraform's JSON format for a made-up service.
