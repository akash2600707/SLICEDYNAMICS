# V2 progress

Work is on slicedynamics-v2, based on 84afee6. GitHub denied separate repository creation. Main and production are unchanged.

Local results with isolated PostgreSQL and synthetic auth, Claude and Razorpay providers:

- Production build and 30 tests passed, including six watertight shapes, volume comparisons and invalid dimensions.
- Studio browser checks passed for mobile and desktop, credit replay, failure recovery, design versions, staff review, paid OBJ, cross-account denial, relief and model advice.
- Existing checkout regression passed for approval, revisions, amount and currency mismatch, cancellation, expiry, retry, duplicate notifications, tracking and receipt.
- Screenshots in docs/previews use simulated account credits and example prices.

Next release gates: test a separate hosted backend, Claude account, real Razorpay sandbox, webhook delivery and email. No commercial launch, automatic printer control, arbitrary image reconstruction, certified strength evaluation, general CAD assemblies, marketplace or automated refunds are claimed. Upgrade the legacy Next.js major version and review dependencies before a public launch. See ARCHITECTURE.md for deployment boundaries.
