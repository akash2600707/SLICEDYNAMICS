import Link from 'next/link'

export default function Brand() {
  return (
    <Link href="/" className="brand">
      <svg aria-hidden="true" width="38" height="38" viewBox="0 0 40 40" fill="#ff500f">
        <path d="M2 12 23 3h15L17 12zM2 23l21-9h15l-21 9zM2 34l21-9h15l-21 9z" transform="rotate(-16 20 20)"/>
      </svg>
      SliceDynamics
    </Link>
  )
}
