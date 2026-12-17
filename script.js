"use strict";

// Without JavaScript the page keeps native video controls and shows every rollout panel.

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Looping clips play while on screen and pause off screen; a click toggles playback.
const autoplayVideos = [...document.querySelectorAll("video.autoplay")];
const visible = new Set();

function canAutoplay(video) {
  return !reducedMotion.matches && !video.closest("[hidden]") && !video.dataset.userPaused;
}

function sync(video) {
  if (visible.has(video) && canAutoplay(video)) {
    video.play().catch(() => {});
  } else if (!video.paused) {
    video.pause();
  }
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
        sync(entry.target);
      }
    },
    { threshold: 0.35 },
  );
  for (const video of autoplayVideos) {
    if (!reducedMotion.matches) video.removeAttribute("controls");
    else video.setAttribute("controls", "");
    video.addEventListener("click", () => {
      if (video.hasAttribute("controls")) return;
      if (video.paused) {
        delete video.dataset.userPaused;
        video.play().catch(() => {});
      } else {
        video.dataset.userPaused = "1";
        video.pause();
      }
    });
    observer.observe(video);
  }
}

// Rollout tabs (WAI-ARIA tabs pattern with arrow-key navigation).
const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];

function selectTab(tab, focus) {
  for (const other of tabs) {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
    document.getElementById(other.getAttribute("aria-controls")).hidden = !selected;
  }
  if (focus) tab.focus();
  autoplayVideos.forEach(sync);
}

tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => selectTab(tab, false));
  tab.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    selectTab(tabs[(i + step + tabs.length) % tabs.length], true);
  });
});
// A URL fragment naming a tab (e.g. #tab-x2) opens that tab.
const linkedTab = tabs.find((t) => `#${t.id}` === window.location.hash);
if (tabs.length) {
  selectTab(linkedTab || tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0], false);
}

// Reach-avoid sequence stepper.
const subgoalImage = document.querySelector("#subgoal-image");
const subgoalButtons = [...document.querySelectorAll(".subgoal-list button")];

function selectSubgoal(button) {
  for (const other of subgoalButtons) other.setAttribute("aria-selected", String(other === button));
  subgoalImage.src = button.dataset.src;
  subgoalImage.alt = button.dataset.alt;
}

if (subgoalImage) {
  subgoalButtons.forEach((button) => {
    button.addEventListener("click", () => selectSubgoal(button));
    // Warm the cache so switching subgoals does not flash.
    const preload = new Image();
    preload.src = button.dataset.src;
  });
  selectSubgoal(subgoalButtons[0]);
}

// Figure lightbox.
const dialog = document.querySelector("#figure-dialog");
const dialogImage = document.querySelector("#dialog-image");
const dialogTitle = document.querySelector("#figure-dialog-title");

if (dialog && typeof dialog.showModal === "function") {
  document.querySelectorAll("[data-figure]").forEach((button) => {
    button.addEventListener("click", () => {
      dialogImage.src = button.dataset.figure;
      dialogImage.alt = button.querySelector("img").alt;
      dialogTitle.textContent = button.dataset.title;
      dialog.showModal();
      document.body.classList.add("modal-open");
    });
  });
  document.querySelector("#close-figure").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => document.body.classList.remove("modal-open"));
} else {
  document.querySelectorAll("[data-figure]").forEach((button) => {
    button.addEventListener("click", () => {
      window.location.href = button.dataset.figure;
    });
  });
}

// Copy BibTeX, falling back to selecting the text where the Clipboard API is unavailable.
const copyButton = document.querySelector("#copy-citation");
const citation = document.querySelector("#bibtex");
const copyStatus = document.querySelector("#copy-status");
let copyReset;

if (copyButton && citation) {
  copyButton.hidden = false;
  const label = copyButton.querySelector("span");
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(citation.textContent.trim() + "\n");
      label.textContent = "Copied!";
      copyStatus.textContent = "BibTeX citation copied to clipboard.";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(citation);
      selection.removeAllRanges();
      selection.addRange(range);
      label.textContent = "Selected: press Ctrl/Cmd+C";
      copyStatus.textContent = "Citation selected. Press Ctrl+C or Command+C to copy.";
    }
    clearTimeout(copyReset);
    copyReset = setTimeout(() => (label.textContent = "Copy"), 2500);
  });
}

/* Live automaton tracks: the LDBA state and reach-avoid sequence at the video's current frame. */

function stepHtml(step, current) {
  const avoid = step.avoid
    ? `<span class="tr-ra"><span class="tr-tag tr-avoid">Avoid</span> <span class="ltl-inline">${step.avoid}</span></span>`
    : "";
  const reach =
    step.reach === "ε"
      ? `<span class="tr-ra"><span class="tr-tag tr-eps">ε</span> <span class="eps-text">commit to the accepting loop</span></span>`
      : `<span class="tr-ra"><span class="tr-tag tr-reach">Reach</span> <span class="ltl-inline">${step.reach}</span></span>`;
  return `<li class="tr-step${current ? " current" : ""}">${reach}${avoid}</li>`;
}

function sequenceHtml(seq, finite) {
  const steps = [...seq.prefix.map((s) => ({ s, loop: false })), ...seq.loop.map((s) => ({ s, loop: true }))];
  if (!steps.length) {
    return `<p class="tr-done"><span aria-hidden="true">✓</span> ${finite ? "Specification satisfied" : "Accepting"}</p>`;
  }
  const prefix = seq.prefix.map((s, i) => stepHtml(s, i === 0)).join("");
  const loop = seq.loop.length
    ? `<li class="tr-loop"><span class="tr-loop-tag"><span aria-hidden="true">↻</span> repeat</span><ol>${seq.loop
        .map((s, i) => stepHtml(s, !seq.prefix.length && i === 0))
        .join("")}</ol></li>`
    : "";
  return `<ol class="tr-seq">${prefix}${loop}</ol>`;
}

function initTrack(el) {
  const id = el.dataset.track;
  const video = el.closest("figure")?.querySelector("video");
  if (!video) return;
  fetch(`assets/tracks/${id}.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((data) => {
      el.innerHTML = `
        <div class="track-block">
          <p class="track-title">Reach-avoid sequence</p>
          <div class="seq-wrap" aria-live="off"></div>
        </div>
        <div class="track-block">
          <p class="track-title">LDBA${data.finite ? "" : ' <span class="acc-count" hidden></span>'}</p>
          <div class="ldba">${data.svg}</div>
        </div>`;
      const svg = el.querySelector(".ldba svg");
      const [, , w] = svg.getAttribute("viewBox").split(/\s+/).map(Number);
      svg.removeAttribute("width");
      svg.removeAttribute("height");
      svg.style.width = `${w}px`;
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", "Limit-deterministic Büchi automaton of the specification");
      const seqWrap = el.querySelector(".seq-wrap");
      const box = el.querySelector(".ldba");
      const accCount = el.querySelector(".acc-count");
      const node = (s) => svg.querySelector(`#${id}-s${s}`);
      const edge = (a, b) => svg.querySelector(`#${id}-e${a}_${b}, #${id}-e${a}_${b}e`);
      let last = { frame: -1, state: null, seq: null };

      const update = () => {
        const f = Math.max(0, Math.min(data.frames - 1, Math.floor(video.currentTime * data.fps + 1e-3)));
        if (f === last.frame) return;
        const state = data.state[f];
        const seq = data.seq[f];
        if (state !== last.state) {
          if (last.state !== null) node(last.state)?.classList.remove("active");
          const active = node(state);
          active?.classList.add("active");
          if (active && box.scrollWidth > box.clientWidth) {
            const r = active.getBoundingClientRect();
            const b = box.getBoundingClientRect();
            box.scrollLeft += r.left + r.width / 2 - (b.left + b.width / 2);
          }
          if (last.state !== null && f > last.frame && f - last.frame <= 4) {
            const e = edge(last.state, state);
            if (e) {
              e.classList.remove("fired");
              void e.getBoundingClientRect();
              e.classList.add("fired");
            }
          }
        }
        if (seq !== last.seq) seqWrap.innerHTML = sequenceHtml(data.seqs[seq], data.finite);
        if (accCount) {
          accCount.hidden = data.acc[f] === 0;
          accCount.innerHTML = `<span class="accmark" aria-hidden="true">●</span> accepting transitions taken: ${data.acc[f]}`;
        }
        last = { frame: f, state, seq };
      };

      if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
        const onFrame = () => {
          update();
          video.requestVideoFrameCallback(onFrame);
        };
        video.requestVideoFrameCallback(onFrame);
      } else {
        let raf = 0;
        const tick = () => {
          update();
          if (!video.paused) raf = requestAnimationFrame(tick);
        };
        video.addEventListener("play", () => {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(tick);
        });
      }
      ["seeked", "timeupdate", "loadeddata"].forEach((ev) => video.addEventListener(ev, update));
      update();
    })
    .catch(() => el.remove());
}

document.querySelectorAll(".track[data-track]").forEach(initTrack);
