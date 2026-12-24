import Link from 'next/link'

export default function Brand() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 text-xl font-bold tracking-[-.055em]">
      <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" className="fill-primary">
        <path d="M1 11 17 2l16 9-16 9zM1 18l5-3 11 6 11-6 5 3-16 9zM1 25l5-3 11 6 11-6 5 3-16 9z"/>
      </svg>
      SliceDynamics
    </Link>
  )
}
