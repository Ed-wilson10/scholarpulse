"use client";

import { useEffect, useState } from "react";

const HERO_IMAGES = [
  {
    src: "/hero/students-campus.jpg",
    alt: "University students walking together on campus",
  },
  {
    src: "/hero/students-study.jpg",
    alt: "Students studying together outdoors",
  },
  {
    src: "/hero/students-group.jpg",
    alt: "A diverse group of university students",
  },
  {
    src: "/hero/students-friends.jpg",
    alt: "University friends smiling together",
  },
];

export default function HeroCarousel() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % HERO_IMAGES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden">
      {HERO_IMAGES.map((image, index) => (
        <div
          key={image.src}
          className={`absolute inset-0 transition-opacity duration-1000 ${
            active === index ? "opacity-100" : "opacity-0"
          }`}
          style={{
            backgroundImage: `url("${image.src}")`,
            backgroundPosition: "center",
            backgroundSize: "cover",
          }}
          role="img"
          aria-label={image.alt}
        />
      ))}

      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2 rounded-full bg-black/20 px-3 py-2 backdrop-blur-sm">
        {HERO_IMAGES.map((image, index) => (
          <button
            key={image.src}
            type="button"
            aria-label={`Show hero image ${index + 1}`}
            onClick={() => setActive(index)}
            className={`h-2 rounded-full transition-all ${
              active === index ? "w-7 bg-white" : "w-2 bg-white/55 hover:bg-white"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
