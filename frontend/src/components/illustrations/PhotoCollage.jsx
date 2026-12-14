import { BadgeCheck, HandCoins, Star } from "lucide-react";
import { HERO_PHOTOS } from "../../utils/servicePhotos.js";

// Hero artwork for dark panels: two stock photos with floating trust badges (no made-up numbers).
export default function PhotoCollage({ className = "" }) {
  return (
    <div aria-hidden="true" className={`relative mx-auto aspect-[5/4] w-full max-w-[520px] ${className}`}>
      <div className="absolute top-[6%] right-[4%] h-[78%] w-[70%] rotate-3 rounded-[28px] bg-brand-400/35" />
      <img
        src={HERO_PHOTOS.electrician}
        alt=""
        decoding="async"
        fetchPriority="high"
        className="absolute top-[4%] right-[6%] h-[76%] w-[70%] rounded-[26px] border-4 border-white/90 object-cover shadow-2xl"
      />
      <img
        src={HERO_PHOTOS.handyman}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute bottom-[2%] left-[2%] h-[42%] w-[44%] -rotate-3 rounded-[22px] border-4 border-white object-cover shadow-2xl"
      />
      <div className="absolute top-[12%] left-[4%] flex items-center gap-2.5 rounded-full bg-surface py-2 pr-4 pl-2 text-ink shadow-xl motion-safe:animate-float">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand-600">
          <BadgeCheck className="h-5 w-5" />
        </span>
        <span>
          <span className="block text-xs font-bold">Verified providers</span>
          <span className="block text-[10px] text-ink-muted">CNIC and shop checked</span>
        </span>
      </div>
      <div className="absolute right-0 bottom-[10%] flex items-center gap-2.5 rounded-full bg-surface py-2 pr-4 pl-2 text-ink shadow-xl motion-safe:animate-float-slow">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-peach text-peach-ink">
          <HandCoins className="h-5 w-5" />
        </span>
        <span>
          <span className="block text-xs font-bold">You choose the offer</span>
          <span className="block text-[10px] text-ink-muted">Pay in cash after the work</span>
        </span>
      </div>
      <span className="absolute top-[2%] right-[2%] grid h-10 w-10 place-items-center rounded-full bg-lime text-lime-ink shadow-lg motion-safe:animate-float">
        <Star className="h-5 w-5 fill-current" />
      </span>
    </div>
  );
}
