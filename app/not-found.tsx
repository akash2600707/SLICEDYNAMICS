import Brand from './brand'

export default function MissingPage() {
  return <main className="mx-auto max-w-xl px-6 py-16">
    <Brand/>
    <p className="mt-20 font-mono text-sm text-primary">404 / PAGE NOT FOUND</p>
    <h1 className="mt-4 text-4xl font-semibold tracking-tight">This link is out of date.</h1>
    <p className="my-6 text-muted-foreground">Open the print studio to estimate a part or find an existing request in your dashboard.</p>
    <div className="flex flex-wrap gap-4 items-center">
      <a className="bg-neutral-950 text-white rounded-lg px-5 py-3" href="/#pricing">Print studio</a>
      <a className="underline" href="/dashboard">My orders</a>
      <a className="underline" href="/admin">Admin console</a>
    </div>
  </main>
}
