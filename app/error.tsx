'use client'

export default function ErrorPage({reset}:{reset:()=>void}) {
  return <main role="alert" className="mx-auto max-w-lg px-6 py-20">
    <p className="font-semibold text-primary">SliceDynamics</p>
    <h1 className="mt-6 text-3xl font-semibold tracking-tight">This page could not load.</h1>
    <p className="my-5">If you just sent a request or made a payment, check your order before trying again.</p>
    <div className="flex flex-wrap items-center gap-4">
      <button onClick={reset} className="rounded-lg bg-neutral-950 text-white px-5 py-3">Try again</button>
      <a className="underline" href="/dashboard">Check orders</a>
      <a className="underline" href="/">Home</a>
    </div>
  </main>
}
