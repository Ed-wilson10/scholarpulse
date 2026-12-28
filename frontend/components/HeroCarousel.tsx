"use client";

import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

// Background-photo treatment adapted from Maame Efua's UPDATE-1 hero.
const HERO_IMAGES = [
  { src: "/hero/students-campus.jpg", alt: "University students learning together" },
  { src: "/hero/students-study.jpg", alt: "Students studying outdoors" },
  { src: "/hero/students-group.jpg", alt: "A group of university students" },
  { src: "/hero/students-friends.jpg", alt: "University friends together" },
];

export default function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(query.matches);
    const updateVisibility = () => setVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    query.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      query.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (paused || interacting || reducedMotion || !visible) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % HERO_IMAGES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, interacting, reducedMotion, visible]);

  return (
    <>
      <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
        {HERO_IMAGES.map((image, index) => (
          <div
            key={image.src}
            data-hero-slide={index + 1}
            data-active={active === index}
            className={`absolute inset-0 transition-opacity duration-1000 motion-reduce:transition-none ${
              active === index ? "opacity-100" : "opacity-0"
            }`}
          >
            <Image
              src={image.src}
              alt=""
              fill
              priority={index === 0}
              unoptimized
              sizes="100vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>
      <div
        role="group"
        aria-label="Hero photographs"
        className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center rounded-full border border-white/20 bg-black/50 px-2 text-white backdrop-blur-sm"
        onMouseEnter={() => setInteracting(true)}
        onMouseLeave={() => setInteracting(false)}
        onFocusCapture={() => setInteracting(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false);
        }}
      >
        {HERO_IMAGES.map((image, index) => (
          <button
            key={image.src}
            type="button"
            aria-label={`Show hero image ${index + 1}: ${image.alt}`}
            aria-pressed={active === index}
            onClick={() => {
              setActive(index);
              setPaused(true);
            }}
            className="grid h-11 w-11 place-items-center rounded-full focus-visible:outline-white"
          >
            <span className={`h-2 rounded-full transition-all motion-reduce:transition-none ${
              active === index ? "w-6 bg-white" : "w-2 bg-white/60"
            }`} />
          </button>
        ))}
        <button
          type="button"
          aria-label={reducedMotion ? "Automatic slideshow disabled for reduced motion" : paused ? "Play hero slideshow" : "Pause hero slideshow"}
          disabled={reducedMotion}
          onClick={() => setPaused((current) => !current)}
          className="grid h-11 w-11 place-items-center rounded-full focus-visible:outline-white disabled:opacity-50"
        >
          {paused || reducedMotion ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button>
      </div>
    </>
  );
}
