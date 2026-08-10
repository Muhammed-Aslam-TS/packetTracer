"use client";

import React, { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    adsbygoogle?: any[];
  }
}

interface GoogleAdBannerProps {
  adSlot?: string;
  adFormat?: "auto" | "fluid" | "rectangle" | "vertical" | "horizontal";
  fullWidthResponsive?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export default function GoogleAdBanner({
  adSlot = "9662663753",
  adFormat = "auto",
  fullWidthResponsive = true,
  className = "",
  style = { display: "block", width: "100%", height: "90px" },
}: GoogleAdBannerProps) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_ADS_CLIENT_ID;
  const containerRef = useRef<HTMLDivElement>(null);
  const pushedRef = useRef<boolean>(false);
  const [isMounted, setIsMounted] = useState(false);
  const [adLoaded, setAdLoaded] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted || !clientId || pushedRef.current) return;

    const pushAd = () => {
      if (pushedRef.current) return;
      if (containerRef.current && containerRef.current.clientWidth > 0) {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          pushedRef.current = true;
          setAdLoaded(true);
        } catch (err) {
          console.error("GoogleAdBanner error:", err);
        }
      }
    };

    const timeout = setTimeout(pushAd, 150);
    return () => clearTimeout(timeout);
  }, [isMounted, clientId]);

  if (!isMounted) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={`w-full min-h-[90px] my-2 flex flex-col justify-center items-center overflow-hidden border border-dashed border-slate-300 rounded-xl bg-slate-50 relative p-1 ${className}`}
      suppressHydrationWarning
    >
      <ins
        className="adsbygoogle w-full"
        style={style}
        data-ad-client={clientId || "ca-pub-7023262925771934"}
        data-ad-slot={adSlot}
        data-ad-format={adFormat}
        data-full-width-responsive={fullWidthResponsive ? "true" : "false"}
      />
      {/* Dev & Unapproved domain info indicator */}
      <span className="text-[9px] text-slate-400 font-mono mt-0.5 pointer-events-none select-none">
        Google Ads Slot: {adSlot}
      </span>
    </div>
  );
}
