"use client";

import Script from "next/script";

export default function GoogleAdScript() {
  const adsClientId = process.env.NEXT_PUBLIC_GOOGLE_ADS_CLIENT_ID;

  if (!adsClientId) {
    return null;
  }

  return (
    <Script
      async
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsClientId}`}
      crossOrigin="anonymous"
      strategy="afterInteractive"
    />
  );
}
