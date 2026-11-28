/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: { '/api/og': ['./app/api/og/NotoSansHK-Bold.ttf'] },
  // 舊連結：/terms、/privacy 合併咗做 /legal（錨點跳到對應部分）
  async redirects() { return [{ source: '/terms', destination: '/legal#terms', permanent: false }, { source: '/privacy', destination: '/legal#privacy', permanent: false }]; },
};
export default nextConfig;
