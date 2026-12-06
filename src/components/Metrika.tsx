"use client";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

const YM_ID = process.env.NEXT_PUBLIC_YM_ID;

declare global {
  interface Window { ym?: (id: number, action: string, ...args: unknown[]) => void }
}

/** Цель Метрики: ymGoal("invite_shared") */
export function ymGoal(goal: string, params?: Record<string, unknown>) {
  if (YM_ID && typeof window !== "undefined" && window.ym) window.ym(Number(YM_ID), "reachGoal", goal, params);
}

function Hits() {
  const pathname = usePathname();
  const search = useSearchParams();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.ym?.(Number(YM_ID), "hit", window.location.href);
  }, [pathname, search]);
  return null;
}

export function Metrika() {
  if (!YM_ID) return null;
  return (
    <>
      <Script id="ym" strategy="afterInteractive">
        {`(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(${Number(YM_ID)},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true});`}
      </Script>
      <noscript>
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://mc.yandex.ru/watch/${YM_ID}`} style={{ position: "absolute", left: "-9999px" }} alt="" />
        </div>
      </noscript>
      <Suspense fallback={null}>
        <Hits />
      </Suspense>
    </>
  );
}
