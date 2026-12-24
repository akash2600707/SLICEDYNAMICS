import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'SliceDynamics — Custom 3D Printing Studio',
  description: 'Preview STL, OBJ and STEP files in 3D, compare six print materials and estimate your part in rupees.',
  keywords: ['3D printing', 'custom manufacturing', 'prototype', 'SLS', 'FDM', 'resin printing'],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  )
}
