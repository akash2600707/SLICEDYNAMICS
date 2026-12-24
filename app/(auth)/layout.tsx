import Image from 'next/image'
import Link from 'next/link'
import Brand from '@/app/brand'

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      <aside className="hidden lg:flex flex-col justify-between p-12 bg-background">
        <Brand/>
        <Image src="/part-0.webp" alt="Cobalt blue spiral vase" width={627} height={627} priority unoptimized className="auth-part"/>
        <div className="flex justify-between items-center border-t pt-5 text-sm font-semibold">
          Helix vase <span className="font-mono text-muted-foreground">PLA / COBALT</span>
        </div>
      </aside>
      <main className="flex flex-col items-center justify-center px-6 py-12 gap-8">
        <div className="lg:hidden"><Brand/></div>
        {children}
        <Link className="text-sm font-medium text-muted-foreground hover:text-primary" href="/#pricing">← Return to print studio</Link>
      </main>
    </div>
  )
}
