import { createSmile } from "./smile.js";
import { heatPortrait, cloudscape, forest } from "./fields.js";

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const upright = matchMedia("(max-width:767px) and (min-height:501px),(max-aspect-ratio:1/1)"); // same query as the stacked layout in styles.css
const fine = matchMedia("(hover:hover) and (pointer:fine)");
const clamp = gsap.utils.clamp(0, 1);
const pointer = { x: 0, y: 0, cx: -1, cy: -1, inHero: false };

/* ---------- wordmark: wide letters push the full stop, the full stop rolls ---------- */
const HEAT = [1.0, .135, .036], INK = [.022, .024, .03];
const view = { pitch: 0, yaw: 0, keyX: 0, keyY: 0, spin: 0 }, TURN = Math.PI * 2;
const settle = (from, to) => gsap.fromTo(view, { spin: from }, { spin: to, duration: 1.5, ease: "elastic.out(1,.6)", onUpdate: wake });
let smile = null;

class Mark {
  constructor(el, tint, cool) {
    this.el = el; this.word = $(".word", el); this.ball = $("[data-ball]", el); this.letters = $$("span", this.word);
    this.tint = tint; this.cool = cool; this.visible = false;
    this.open = this.letters.map(() => 0); this.near = this.letters.map(() => 0); this.shut = this.letters.map(() => 0);
    // a click or tap spins the Smile; a finger dragged sideways turns it by hand, and vertical drags still scroll
    let hold = null;
    this.ball.addEventListener("pointerdown", (e) => {
      gsap.killTweensOf(view);
      if (e.pointerType === "mouse") { settle(0, TURN); return; }
      hold = { x: e.clientX, spin: view.spin % TURN, far: 0 };
    });
    this.ball.addEventListener("pointermove", (e) => {
      if (!hold) return;
      const dx = e.clientX - hold.x; hold.far = Math.max(hold.far, Math.abs(dx));
      view.spin = hold.spin + dx / this.size * TURN * .75; wake();
    });
    const release = (e) => {
      if (!hold) return;
      const tap = e.type === "pointerup" && hold.far < 8; hold = null;
      settle(view.spin, (Math.round(view.spin / TURN) + (tap ? 1 : 0)) * TURN);
    };
    this.ball.addEventListener("pointerup", release); this.ball.addEventListener("pointercancel", release);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) { smile?.mount(this.ball); wake(); } }).observe(el);
  }
  measure() {
    const keep = this.letters.map((s) => s.style.fontVariationSettings);
    this.letters.forEach((s) => { s.style.fontVariationSettings = '"wght" 800,"wdth" 125'; });
    this.size = this.ball.offsetWidth; this.stacked = upright.matches;
    this.rest = this.place(this.word.offsetWidth);
    this.centers = this.letters.map((s) => s.offsetLeft + s.offsetWidth / 2);
    this.letters.forEach((s, i) => { s.style.fontVariationSettings = keep[i]; });
  }
  place(width) { return this.stacked ? Math.max(0, width - this.size) : width + innerWidth * .004; }
  update() {
    let settled = true;
    this.letters.forEach((s, i) => {
      let goal = 0;
      if (fine.matches && pointer.inHero && this === hero) {
        const d = Math.abs(pointer.cx - this.centers[i] - this.el.getBoundingClientRect().left) / innerWidth;
        goal = clamp((d - .06) / .34);
      }
      this.near[i] += (goal - this.near[i]) * .11;
      if (Math.abs(goal - this.near[i]) > .003) settled = false;
      const open = this.open[i] * (1 - this.shut[i]) * (1 - .5 * this.near[i]);
      const w = (62 + 63 * open).toFixed(2);
      if (s.dataset.w !== w) { s.dataset.w = w; s.style.fontVariationSettings = `"wght" 800,"wdth" ${w}`; }
    });
    const width = this.word.offsetWidth, x = this.place(width);
    this.x = x; this.roll = -(x - this.rest) / (this.size / 2);
    this.ball.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    this.word.style.setProperty("--lx", `${x + this.size / 2}px`);
    this.word.style.setProperty("--ly", this.stacked ? `${-this.size * .5}px` : "52%");
    return settled;
  }
}

const hero = new Mark($('[data-mark="hero"]'), HEAT, 0);
const foot = new Mark($('[data-mark="foot"]'), INK, 1);
const marks = [hero, foot];

let frame = 0;
function wake() { if (!frame) frame = requestAnimationFrame(render); }
function render() {
  frame = 0;
  const mark = marks.find((m) => m.visible); if (!mark) return;
  const settled = mark.update();
  let moving = !settled;
  const b = mark.ball.getBoundingClientRect();
  const gx = pointer.cx < 0 ? 0 : (pointer.cx - b.left - b.width / 2) / innerWidth, gy = pointer.cx < 0 ? 0 : (pointer.cy - b.top - b.height / 2) / innerHeight;
  for (const [k, goal] of [["yaw", gx * .8 - .2], ["pitch", gy * .7 + .06], ["keyX", gx * 1.6], ["keyY", -gy * 1.4]]) {
    view[k] += (goal - view[k]) * .085; if (Math.abs(goal - view[k]) > .002) moving = true;
  }
  smile?.draw({ pitch: view.pitch, yaw: view.yaw + view.spin, roll: mark.roll, keyX: view.keyX, keyY: view.keyY, tint: mark.tint, cool: mark.cool });
  if (moving) wake();
}

hero.measure(); foot.measure(); hero.update(); foot.update(); hero.word.classList.add("live");
document.fonts.ready.then(() => { marks.forEach((m) => m.measure()); wake(); ScrollTrigger.refresh(); });
addEventListener("pointermove", (e) => {
  pointer.cx = e.clientX; pointer.cy = e.clientY; pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1;
  pointer.inHero = hero.visible && scrollY < innerHeight * .5; clouds?.pointer(pointer.x, pointer.y); wake();
}, { passive: true });
document.documentElement.addEventListener("pointerleave", () => { pointer.inHero = false; pointer.cx = -1; wake(); });

/* opening: the word widens and sends the Smile to its place. Nothing blocks reading. */
const opening = { t: 0 };
const ease = gsap.parseEase("expo.inOut");
gsap.to(opening, { t: 1, duration: 1.9, delay: .15, ease: "none", onUpdate() { hero.open = hero.letters.map((_, i) => ease(clamp((opening.t - i * .07) / .72))); wake(); } });
gsap.from(".role .line>span", { yPercent: 115, duration: 1.1, stagger: .09, delay: .35, ease: "expo.out" });
gsap.from(".role-facts p", { autoAlpha: 0, y: 14, duration: .9, stagger: .08, delay: .75, ease: "power3.out" });
createSmile().catch(() => null).then((s) => { smile = s; if (!s) { document.documentElement.classList.add("flat"); return; } s.mount((marks.find((m) => m.visible) || hero).ball); wake(); });

/* leaving: letters fold back and the Smile rolls after them */
ScrollTrigger.create({ trigger: ".hero", start: "top top", end: "bottom top", scrub: true, onUpdate({ progress }) { hero.shut = hero.letters.map((_, i) => clamp(progress * 1.7 - i * .1)); wake(); } });
ScrollTrigger.create({ trigger: ".foot .mark", start: "top bottom", end: "bottom bottom", onUpdate({ progress }) { foot.open = foot.letters.map((_, i) => gsap.parseEase("power2.inOut")(clamp(progress * 1.4 - i * .08))); wake(); } });

/* ---------- type ---------- */
const splitWords = (el, wrap) => {
  [...el.childNodes].forEach((node) => {
    if (node.nodeType === 3) {
      const out = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((t) => { if (!t) return; if (/^\s+$/.test(t)) { out.append(" "); return; } const s = document.createElement("span"); s.className = wrap ? "rw" : "wd"; if (wrap) { const i = document.createElement("span"); i.textContent = t; s.append(i); } else s.textContent = t; out.append(s); });
      node.replaceWith(out);
    } else if (node.nodeType === 1 && !node.classList.contains("dot")) splitWords(node, wrap);
  });
};
const dropDot = (dot, at) => gsap.fromTo(dot, { y: () => -innerHeight * .32, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1.15, ease: "bounce.out", scrollTrigger: at });

const statement = $("[data-statement]"); splitWords(statement, false);
gsap.fromTo($$(".wd", statement), { color: "#3a3c41" }, { keyframes: [{ color: "#ff7448" }, { color: "#f2f0ea" }], stagger: .5, ease: "none", scrollTrigger: { trigger: statement, start: "top 78%", end: "bottom 55%", scrub: .4 } });
dropDot($(".dot", statement), { trigger: statement, start: "bottom 58%" });
$$("[data-rise]").forEach((el) => {
  splitWords(el, true);
  gsap.from($$(".rw>span", el), { yPercent: 120, duration: 1.15, stagger: .07, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 84%" } });
  dropDot($(".dot", el), { trigger: el, start: "top 66%" });
});

/* ---------- portrait ---------- */
heatPortrait($("[data-heat]")).then((sweep) => sweep && ScrollTrigger.create({ trigger: ".portrait", start: "top 80%", end: "bottom 20%", onUpdate: ({ progress }) => sweep(progress) })).catch(() => {});

/* ---------- Caipora: the trees drift as the card passes ---------- */
const woods = forest($("[data-trees]")), sprite = $("[data-sprite]");
let step = 0;
ScrollTrigger.create({ trigger: "[data-game]", start: "top bottom", end: "bottom top", onUpdate: ({ progress }) => woods.draw(progress), onRefresh: ({ progress }) => { woods.build(); woods.draw(progress); } });
let beat = 0;
const idle = () => { beat = setTimeout(idle, step === 5 ? 90 : 200); sprite.style.backgroundPositionX = `${step / 6 * 100}%`; step = step < 4 ? step + 1 : step === 4 ? (Math.random() < .25 ? 5 : 0) : step === 5 ? 6 : 0; };
new IntersectionObserver(([e]) => { clearTimeout(beat); if (e.isIntersecting) idle(); }).observe(sprite);

/* ---------- clouds ---------- */
const clouds = cloudscape($("[data-clouds]"));
ScrollTrigger.create({ trigger: ".clouds", start: "top bottom", end: "bottom top", onUpdate: ({ progress }) => clouds?.scroll(progress) });

/* ---------- finale: type widens, the full stop takes the page ---------- */
const here = $("[data-here]"), flood = $("[data-flood]"), end = $(".dot", here), stage = $(".finale-stage");
const grow = gsap.parseEase("power2.in");
const finale = ScrollTrigger.create({ trigger: "[data-finale]", start: "top top", end: "bottom bottom", onUpdate: ({ progress }) => close(progress), onRefresh: ({ progress }) => close(progress) });
function close(p) {
  const wide = clamp(p / .38), fill = clamp((p - .4) / .38);
  here.style.fontVariationSettings = `"wght" 800,"wdth" ${(62 + 63 * wide).toFixed(2)}`;
  const s = stage.getBoundingClientRect(), d = end.getBoundingClientRect();
  const x = d.left - s.left + d.width / 2, y = d.top - s.top + d.height / 2;
  const far = Math.hypot(Math.max(x, s.width - x), Math.max(y, s.height - y));
  flood.style.clipPath = `circle(${fill ? d.width / 2 + (far - d.width / 2) * grow(fill) : 0}px at ${x}px ${y}px)`;
  flood.style.pointerEvents = fill > .8 ? "" : "none";
  $$("a", flood).forEach((a, i) => { const k = gsap.parseEase("power3.out")(clamp((p - .66 - i * .025) / .14)); a.style.transform = `translate3d(0,${(1 - k) * 60}px,0)`; a.style.opacity = k; });
}
flood.addEventListener("focusin", () => { if (finale.progress < .85) scrollTo({ top: finale.end - 2, behavior: "instant" }); });

/* ---------- wayfinding ---------- */
const bar = $("[data-bar]");
ScrollTrigger.create({ start: 0, end: "max", onUpdate: (self) => {
  // on phones the bar stays at the thumb; elsewhere it returns when you scroll back up
  const past = self.scroll() > innerHeight * .9, free = upright.matches || self.direction < 0;
  bar.classList.toggle("on", past && free && !(finale.progress > .4));
} });
const tabs = $$("nav a", bar);
const sections = new IntersectionObserver((entries) => entries.forEach((e) => {
  const tab = tabs.find((a) => a.hash === `#${e.target.id}`);
  if (e.isIntersecting) tab.setAttribute("aria-current", "true"); else tab.removeAttribute("aria-current");
}), { rootMargin: "-50% 0px -49% 0px" });
tabs.forEach((a) => sections.observe($(a.hash)));

let width = innerWidth;
addEventListener("resize", () => { if (width === innerWidth) return; width = innerWidth; marks.forEach((m) => m.measure()); smile?.resize(); wake(); });
