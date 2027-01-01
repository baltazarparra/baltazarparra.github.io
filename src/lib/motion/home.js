import "./wordmark.js";

document.documentElement.classList.add("js"); // in case a slow connection let the guard in BaseLayout fire first

// The opening gets the first frames to itself; the scroll scenes follow in their own task.
requestAnimationFrame(() => setTimeout(() => import("./scenes.js")));
