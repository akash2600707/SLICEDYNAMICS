import Brand from './brand'
import { LogOut, ShieldCheck, UserRound } from 'lucide-react'

export default function PortalHeader({ admin, email }: { admin?: boolean, email?: string }) {
  const Icon = admin ? ShieldCheck : UserRound
  return <header className={admin ? 'bg-neutral-950 text-white border-b border-white/15' : 'bg-white border-b'}>
    <div className="max-w-6xl mx-auto px-5 py-5 flex items-center flex-wrap gap-4">
      <Brand/>
      <span className="flex gap-2 items-center font-semibold text-xs order-last sm:order-none">
        <Icon size={16} color="#f65b17"/>{admin ? 'Admin console' : 'Client portal'}
      </span>
      <span className="hidden md:block text-sm truncate ml-auto opacity-75 max-w-xs">{email}</span>
      <form className="ml-auto md:ml-2" action="/api/auth/signout" method="POST">
        <button className="flex gap-2 items-center font-medium text-sm hover:underline"><LogOut size={15}/>Sign out</button>
      </form>
    </div>
  </header>
}
