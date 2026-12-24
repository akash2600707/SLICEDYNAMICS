import { prisma } from './prisma'

export async function loadWorkshop() {
  const read = () => prisma.$queryRaw<{version:number,settings:unknown}[]>`SELECT version,settings FROM slice_private.workshop WHERE id=1`
  try { return await read() } catch (error) {
    if ((error as {meta?:{code?:string}}).meta?.code !== '42P01') throw error
    await prisma.$transaction(async tx => {
      await tx.$executeRaw`CREATE SCHEMA IF NOT EXISTS slice_private`
      await tx.$executeRaw`CREATE TABLE IF NOT EXISTS slice_private.workshop(id integer PRIMARY KEY CHECK(id=1), version integer NOT NULL DEFAULT 0, settings jsonb)`
      await tx.$executeRaw`REVOKE ALL ON TABLE slice_private.workshop FROM PUBLIC`
      await tx.$executeRaw`INSERT INTO slice_private.workshop(id) VALUES(1) ON CONFLICT DO NOTHING`
    })
    return read()
  }
}
