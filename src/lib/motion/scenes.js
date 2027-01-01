import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createClouds } from "../visual/clouds.js";
import { createForest } from "../visual/forest.js";
import { createHeatPortrait } from "../visual/heatPortrait.js";
import { foot, hero, stage, upright, wake } from "./wordmark.js";

// Everything the scroll position drives.

gsap.registerPlugin(ScrollTrigger);

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const clamp = gsap.utils.clamp(0, 1);
const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Runs once, a little before the element scrolls into view. Keeps the opening light. */
const whenNear = (element, start, margin = "50%") => {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      start();
    },
    { rootMargin: `${margin} 0px` },
  );
  observer.observe(element);
};

/* ---------- wordmark: folds on the way out, opens again at the end ---------- */

// Leaving: the letters fold back and the Smile rolls after them.
ScrollTrigger.create({
  trigger: ".hero",
  start: "top top",
  end: "bottom top",
  onUpdate({ progress }) {
    hero.fold = hero.letters.map((_, index) => clamp(progress * 1.7 - index * 0.1));
    wake();
  },
});

// Closing: the footer's word opens the same way, in black enamel.
const closingEase = gsap.parseEase("power2.inOut");
ScrollTrigger.create({
  trigger: ".foot .mark",
  start: "top bottom",
  end: "bottom bottom",
  onUpdate({ progress }) {
    foot.open = foot.letters.map((_, index) => closingEase(clamp(progress * 1.4 - index * 0.08)));
    wake();
  },
});

/* ---------- titles: each sentence ends when its full stop lands ---------- */

const dropDot = (dot, scrollTrigger) =>
  gsap.fromTo(
    dot,
    { y: () => innerHeight * -0.32, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 1.15, ease: "bounce.out", scrollTrigger },
  );

for (const title of $$('[data-title="ignite"]')) {
  gsap.fromTo(
    $$(".w", title),
    { color: token("--color-text-unlit") },
    {
      keyframes: [{ color: token("--color-accent-strong") }, { color: token("--color-text") }],
      stagger: 0.5,
      ease: "none",
      scrollTrigger: { trigger: title, start: "top 78%", end: "bottom 55%", scrub: 0.4 },
    },
  );
  dropDot($(".dot", title), { trigger: title, start: "bottom 58%" });
}

for (const title of $$('[data-title="rise"]')) {
  gsap.from($$(".w > span", title), {
    yPercent: 120,
    duration: 1.15,
    stagger: 0.07,
    ease: "expo.out",
    scrollTrigger: { trigger: title, start: "top 84%" },
  });
  dropDot($(".dot", title), { trigger: title, start: "top 66%" });
}

/* ---------- portrait ---------- */

const portrait = $("[data-portrait]");
if (stage) {
  whenNear(portrait, () => {
    createHeatPortrait(stage, portrait)
      .then((sweep) =>
        ScrollTrigger.create({
          trigger: portrait,
          start: "top 80%",
          end: "bottom 20%",
          onUpdate: ({ progress }) => sweep(progress),
        }),
      )
      .catch(() => {}); // the plain photo is already on the page
  });
}

/* ---------- Caipora: the trees drift as the card passes, the guardian breathes ---------- */

const game = $("[data-game]");
whenNear(game, () => {
  const forest = createForest($("[data-trees]"));
  ScrollTrigger.create({
    trigger: game,
    start: "top bottom",
    end: "bottom top",
    onUpdate: ({ progress }) => forest.draw(progress),
    onRefresh: ({ progress }) => {
      forest.grow();
      forest.draw(progress);
    },
  });

  const sprite = $("[data-sprite]");
  const BLINK = 5;
  let step = 0;
  let beat = 0;
  const breathe = () => {
    sprite.style.backgroundPositionX = `${(step / 6) * 100}%`;
    beat = setTimeout(breathe, step >= BLINK ? 90 : 200);
    if (step < 4) step += 1;
    else if (step === 4) step = Math.random() < 0.25 ? BLINK : 0;
    else step = step === BLINK ? 6 : 0;
  };
  new IntersectionObserver(([entry]) => {
    clearTimeout(beat);
    if (entry.isIntersecting) breathe();
  }).observe(sprite);
});

/* ---------- clouds ---------- */

const player = $("iframe[data-src]");
whenNear(
  player,
  () => {
    player.src = player.dataset.src;
  },
  "150%",
);

const sky = $("[data-clouds]");
if (stage) {
  const float = (clouds) => {
    addEventListener(
      "pointermove",
      (event) => {
        clouds.pointer((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
      },
      { passive: true },
    );
    ScrollTrigger.create({
      trigger: "#clouds",
      start: "top bottom",
      end: "bottom top",
      onUpdate: ({ progress }) => clouds.scroll(progress),
    });
  };
  whenNear(sky, () => {
    createClouds(stage, sky)
      .then(float)
      .catch(() => {}); // the plain gradient is already on the page
  });
}

/* ---------- finale: the words widen, then the full stop takes the page ---------- */

const here = $("#elsewhere-title");
const stop = $(".dot", here);
const frame = $("[data-stage]");
const flood = $("[data-flood]");
const links = $$("a", flood);
const spread = gsap.parseEase("power2.in");
const arrive = gsap.parseEase("power3.out");

const close = ({ progress }) => {
  const wide = clamp(progress / 0.38);
  const fill = clamp((progress - 0.4) / 0.38);
  here.style.fontVariationSettings = `"wght" 800,"wdth" ${(62 + 63 * wide).toFixed(2)}`;
  const area = frame.getBoundingClientRect();
  const dot = stop.getBoundingClientRect();
  const radius = dot.width / 2;
  const x = dot.left - area.left + radius;
  const y = dot.top - area.top + radius;
  const far = Math.hypot(Math.max(x, area.width - x), Math.max(y, area.height - y));
  flood.style.clipPath = `circle(${fill ? radius + (far - radius) * spread(fill) : 0}px at ${x}px ${y}px)`;
  flood.style.pointerEvents = fill > 0.8 ? "" : "none";
  links.forEach((link, index) => {
    const shown = arrive(clamp((progress - 0.66 - index * 0.025) / 0.14));
    link.style.transform = `translate3d(0,${(1 - shown) * 60}px,0)`;
    link.style.opacity = shown;
  });
};
const finale = ScrollTrigger.create({
  trigger: "[data-finale]",
  start: "top top",
  end: "bottom bottom",
  onUpdate: close,
  onRefresh: close,
});
// Keyboard: reaching the first profile link brings the finished scene with it.
flood.addEventListener("focusin", () => {
  if (finale.progress < 0.85) scrollTo({ top: finale.end - 2, behavior: "instant" });
});

/* ---------- wayfinding ---------- */

const bar = $("[data-bar]");
ScrollTrigger.create({
  start: 0,
  end: "max",
  onUpdate(self) {
    // On phones the bar stays at the thumb; elsewhere it returns when you scroll back up.
    const past = self.scroll() > innerHeight * 0.9;
    const wanted = upright.matches || self.direction < 0;
    bar.classList.toggle("on", past && wanted && finale.progress <= 0.4);
  },
});
const tabs = $$("nav a", bar);
const sections = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const tab = tabs.find((candidate) => candidate.hash === `#${entry.target.id}`);
      if (entry.isIntersecting) tab.setAttribute("aria-current", "true");
      else tab.removeAttribute("aria-current");
    }
  },
  { rootMargin: "-50% 0px -49% 0px" },
);
for (const tab of tabs) sections.observe($(tab.hash));

document.fonts.ready.then(() => ScrollTrigger.refresh());
document.documentElement.dataset.motion = "on"; // tells the inline guard in BaseLayout that everything above is running
