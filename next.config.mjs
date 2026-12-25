/** @type {import('next').NextConfig} */
const nextConfig = {
  env: { NEXT_PUBLIC_PORTAL_ORIGIN: new URL(process.env.PORTAL_ORIGIN?.trim() || 'https://slicedynamics.vercel.app').origin },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
  },
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'prisma'],
  },
}

export default nextConfig
