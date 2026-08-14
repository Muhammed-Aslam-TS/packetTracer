"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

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
  /** Pass a key or dependency array to force re-rendering dynamic ads on navigation or state change */
  refreshKey?: string | number;
}

export default function GoogleAdBanner({
  adSlot = "9662663753",
  adFormat = "auto",
  fullWidthResponsive = true,
  className = "",
  style = { display: "block", width: "100%", height: "90px" },
  refreshKey,
}: GoogleAdBannerProps) {
  const pathname = usePathname();
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_ADS_CLIENT_ID || "ca-pub-7023262925771934";
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [adKey, setAdKey] = useState<string>("");

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Update unique key when route, adSlot, or refreshKey changes to reset the ad element dynamically
  useEffect(() => {
    setAdKey(`${pathname}-${adSlot}-${refreshKey || ""}-${Date.now()}`);
  }, [pathname, adSlot, refreshKey]);

  useEffect(() => {
    if (!isMounted || !clientId || !adKey) return;

    let timer: NodeJS.Timeout;

    const pushAd = () => {
      if (containerRef.current && containerRef.current.clientWidth > 0) {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch (err) {
          console.error("GoogleAdBanner dynamic push error:", err);
        }
      } else {
        // If container width is 0 during initial load/transition, retry shortly
        timer = setTimeout(pushAd, 200);
      }
    };

    timer = setTimeout(pushAd, 150);

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isMounted, clientId, adKey]);

  if (!isMounted) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={`w-full min-h-[70px] sm:min-h-[90px] my-2 flex flex-col justify-center items-center overflow-hidden border border-dashed border-slate-300/80 rounded-xl bg-slate-50/80 relative p-1 transition-all ${className}`}
      suppressHydrationWarning
    >
      <ins
        key={adKey}
        className="adsbygoogle w-full block"
        style={style}
        data-ad-client={clientId}
        data-ad-slot={adSlot}
        data-ad-format={adFormat}
        data-full-width-responsive={fullWidthResponsive ? "true" : "false"}
      />
      {/* Dev & Unapproved domain info indicator */}
      <span className="text-[8.5px] sm:text-[9px] text-slate-400 font-mono mt-0.5 pointer-events-none select-none">
        Google Ads Slot: {adSlot}
      </span>
    </div>
  );
}

