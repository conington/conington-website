import Image from "next/image";
import { CalendarSplashGuard } from "@/components/CalendarSplashGuard";

// The opening screen: the CONington dragon and the calendar's name, once per
// visit (browser tab), then it fades to the calendar. A tap skips it. It is
// plain HTML plus a few lines of script so it shows before the page's code
// loads and never flashes for someone who has already seen it this visit.

const SEEN_SCRIPT = `(function(){var s=document.getElementById("calendar-splash");if(!s)return;s.setAttribute("data-checked","");var k="conington-calendar-splash";try{if(sessionStorage.getItem(k)){s.setAttribute("data-seen","");return}sessionStorage.setItem(k,"1")}catch(e){}s.addEventListener("click",function(){s.setAttribute("data-seen","")})})();`;

export function CalendarSplash() {
  return (
    <>
      <div
        id="calendar-splash"
        suppressHydrationWarning
        aria-hidden="true"
        className="calendar-splash fixed inset-0 z-[80] flex flex-col items-center justify-center bg-ink px-6 text-center text-paper"
      >
        <Image
          src="/logo-v2.png"
          alt=""
          width={1000}
          height={1000}
          priority
          className="calendar-splash-dragon h-auto w-[min(72vw,360px)]"
        />
        <p className="font-blackletter -mt-4 text-6xl leading-none text-paper sm:text-7xl">CONington</p>
        <p className="font-display mt-2 text-3xl tracking-[0.2em] text-pink uppercase sm:text-4xl">Gaming Calendar</p>
        <p className="mt-6 font-mono text-xs tracking-[0.3em] text-paper/50 uppercase">Tap to start</p>
      </div>
      <script dangerouslySetInnerHTML={{ __html: SEEN_SCRIPT }} />
      <CalendarSplashGuard />
    </>
  );
}
