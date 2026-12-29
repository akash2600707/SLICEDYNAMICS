// Only install the additive studio schema on a successful Vercel production build.
// Fail the deployment (retain the previous release) on inaccessible or incomplete databases.
import { execFileSync } from 'node:child_process'
if (process.env.VERCEL_ENV === 'production') {
  if (!process.env.DATABASE_URL) throw Error('Server DATABASE_URL required')
  execFileSync('node_modules/.bin/prisma', ['db','execute','--schema','prisma/schema.prisma','--file','scripts/studio.sql'], {
    stdio:'inherit',env:{...process.env,DIRECT_URL:process.env.DIRECT_URL||process.env.DATABASE_URL},
  })
}
