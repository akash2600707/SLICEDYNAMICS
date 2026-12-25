import { prisma } from './prisma'
import { loadWorkshop } from './workshop-db'

export type Partner = {id:string,email:string,city:string,machine:string,materials:string,approved:boolean}
export type Job = {id:string,cost:number|null,carrier:string,tracking:string,partner:string|null,accepted:boolean}

export async function initialize() {
  const [schema] = await prisma.$queryRaw<{ready:boolean}[]>`
    SELECT to_regclass('slice_private.jobs') IS NOT NULL
       AND to_regclass('slice_private.partners') IS NOT NULL AS ready`
  if (schema.ready) return
  await loadWorkshop()
  await prisma.$transaction(async tx=>{
    await tx.$executeRaw`CREATE TABLE IF NOT EXISTS slice_private.partners (
      id text primary key,email text not null,city text not null,machine text not null,materials text not null,approved boolean not null default false)`
    await tx.$executeRaw`CREATE TABLE IF NOT EXISTS slice_private.jobs (
      id text primary key references public.orders(id) on delete cascade,cost float8,carrier text not null default '',tracking text not null default '',
      partner text references slice_private.partners(id), accepted boolean not null default false)`
    await tx.$executeRaw`REVOKE ALL ON slice_private.jobs,slice_private.partners FROM PUBLIC`
  })
}
