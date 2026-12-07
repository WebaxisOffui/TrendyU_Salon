# Trendy U Salon

Hair, beauty and bridal website for the Kurunegala salon, with server-rendered service pages, an itemized bridal estimator, manual appointment approval and an owner dashboard.

## Run locally

Use Node 22.16 or newer, Python 3 and npm. Run `npm ci`, then `npm run dev` and open the loopback address printed by the server. The first run creates a local D1 and R2 environment and loads the catalog and authorized photographs. Sign in at `/local-sign-in` using the development password in the ignored `.local/owner-password` file. Local data persists across restarts.

## Verify and build

Run `npm test` for the Worker integration and concurrent database suites. Run `npm run test:browser` with Google Chrome installed for the customer and owner journeys and viewport checks. Run `npm run build` to produce separate production and staging Worker modules.

## Staging

The current review site is [Trendy U Salon staging](https://trendy-u-salon-staging.webaxisoffui.workers.dev). Use synthetic customer details. The staging reviewer login is isolated from production authentication. See [the handover guide](HANDOVER.md) for editing, deployment and recovery procedures.

Source usage and photography publication are authorized for this project. Fonts carry their own licenses in public/fonts.
