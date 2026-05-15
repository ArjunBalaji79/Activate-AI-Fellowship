/** @type {import('next').NextConfig} */
const nextConfig = {
  // The embeddings.bin file is ~30MB. Next caches static assets aggressively,
  // which is what we want.
  async headers() {
    return [
      {
        source: "/data/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
