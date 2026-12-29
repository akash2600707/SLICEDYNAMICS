// Keep post-auth navigation restricted to known destinations.
export function destination(next:unknown) {
  switch(next) {
    case 'cad': return '/studio?account=1'
    case 'studio': return '/new-order?studio=1'
    case 'order': return '/new-order'
    case 'partners': return '/dashboard#partners'
    default: return '/dashboard'
  }
}
