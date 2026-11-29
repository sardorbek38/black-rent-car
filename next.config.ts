import type { NextConfig } from "next";

// Xavfsizlik sarlavhalari: sayt boshqa sayt ichiga (iframe) joylanmaydi, brauzer fayl turini taxmin qilmaydi,
// boshqa saytlarga faqat domen yuboriladi (bron sahifasidagi maxfiy kalit chiqib ketmaydi).
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Admin paneldan yuklangan rasmlar Vercel Blob'da saqlanadi
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
};

export default nextConfig;
