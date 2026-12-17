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
    if (!reducedMotion.matches) {
      video.removeAttribute("controls");
      addControls(video);
    } else video.setAttribute("controls", "");
    video.addEventListener("click", () => {
      if (!video.hasAttribute("controls")) toggle(video);
    });
    observer.observe(video);
  }
}

function toggle(video) {
  if (video.paused) {
    delete video.dataset.userPaused;
    video.play().catch(() => {});
  } else {
    video.dataset.userPaused = "1";
    video.pause();
  }
}

// Control bar (play/pause and a scrubber) and a pause symbol over a paused clip.
function addControls(video) {
  const frame = video.closest(".video-frame");
  frame.classList.add("has-controls", "is-paused");
  frame.insertAdjacentHTML(
    "beforeend",
    `<span class="vpaused" aria-hidden="true"></span>
     <div class="vctl">
       <button type="button" class="vbtn" aria-label="Play"><span class="vicon" aria-hidden="true"></span></button>
       <input type="range" class="vscrub" min="0" max="1000" step="1" value="0" aria-label="Seek" />
     </div>`,
  );
  // The clip's meta line ("Finite · real time") splits: the horizon tags the formula, the speed
  // sits at the right of the bar.
  const figure = video.closest("figure");
  const meta = figure?.querySelector(".meta");
  if (meta) {
    const [horizon, ...speed] = meta.textContent.split(" · ");
    const ltl = figure.querySelector(".ltl");
    if (ltl) {
      ltl.insertAdjacentHTML("afterbegin", `<span class="horizon">${horizon.toLowerCase()} horizon</span>`);
    }
    if (speed.length) {
      const note = document.createElement("span");
      note.className = "vmeta";
      note.textContent = speed.join(" · ");
      frame.querySelector(".vctl").append(note);
    }
    meta.remove();
  }
  const button = frame.querySelector(".vbtn");
  const scrub = frame.querySelector(".vscrub");
  let dragging = false;
  let resume = false;

  const showProgress = () => {
    const p = video.duration ? video.currentTime / video.duration : 0;
    if (!dragging) scrub.value = Math.round(p * 1000);
    scrub.style.setProperty("--p", `${(scrub.value / 10).toFixed(1)}%`);
  };
  const showState = () => {
    frame.classList.toggle("is-paused", video.paused);
    button.setAttribute("aria-label", video.paused ? "Play" : "Pause");
  };
  const seek = () => {
    if (!video.duration) return;
    video.currentTime = (scrub.value / 1000) * video.duration;
    showProgress();
  };

  button.addEventListener("click", () => toggle(video));
  ["play", "pause"].forEach((ev) => video.addEventListener(ev, showState));
  ["timeupdate", "seeked", "loadedmetadata"].forEach((ev) => video.addEventListener(ev, showProgress));
  if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
    const onFrame = () => {
      showProgress();
      video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
  }
  scrub.addEventListener("pointerdown", () => {
    dragging = true;
    resume = !video.paused;
    if (video.readyState === 0) video.load();
    video.pause();
  });
  scrub.addEventListener("input", seek);
  scrub.addEventListener("change", () => {
    seek();
    dragging = false;
    if (resume) video.play().catch(() => {});
    resume = false;
  });
  scrub.addEventListener("keydown", () => {
    if (video.readyState === 0) video.load();
  });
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
          <p class="track-title">Automaton${data.finite ? "" : ' <span class="acc-count" hidden></span>'}</p>
          <div class="ldba">${data.svg}</div>
        </div>`;
      const svg = el.querySelector(".ldba svg");
      const [, , w] = svg.getAttribute("viewBox").split(/\s+/).map(Number);
      svg.removeAttribute("width");
      svg.removeAttribute("height");
      svg.style.width = `${w}px`;
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", "Limit-deterministic Büchi automaton of the specification");
      // An accepting edge gets a second, dashed copy of its line for when it is also on the path.
      for (const e of data.edges) {
        if (!e.acc) continue;
        const line = svg.querySelector(`#${id}-${e.id} path`);
        const dash = line?.cloneNode();
        if (!dash) continue;
        dash.classList.add("dash");
        line.after(dash);
      }
      const showPath = (ids) => {
        svg.querySelectorAll(".edge.onseq").forEach((e) => e.classList.remove("onseq"));
        for (const e of ids) svg.querySelector(`#${id}-${e}`)?.classList.add("onseq");
      };
      const seqWrap = el.querySelector(".seq-wrap");
      const box = el.querySelector(".ldba");
      const showSeq = (q) => {
        seqWrap.innerHTML = sequenceHtml(data.seqs[q], data.finite);
        seqWrap.scrollLeft = 0;
        seqWrap.classList.toggle("overflowing", seqWrap.scrollWidth > seqWrap.clientWidth + 1);
      };
      // The row is as tall as the tallest sequence of the clip, so it never changes height.
      const fitHeight = () => {
        let h = 0;
        for (const q of data.seqs) {
          seqWrap.innerHTML = sequenceHtml(q, data.finite);
          h = Math.max(h, seqWrap.firstElementChild.getBoundingClientRect().height);
        }
        seqWrap.style.setProperty("--seq-h", `${Math.ceil(h)}px`);
        if (last.seq !== null) showSeq(last.seq);
      };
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
        if (seq !== last.seq) {
          showSeq(seq);
          showPath(data.seqs[seq].path);
          if (last.seq !== null && f > last.frame && f - last.frame <= 4) {
            seqWrap.querySelector(".tr-step.current, .tr-done")?.classList.add("pulse");
          }
        }
        if (accCount) {
          accCount.hidden = data.acc[f] === 0;
          accCount.innerHTML = `<span class="key key-acc" aria-hidden="true"></span>accepting transitions taken: ${data.acc[f]}`;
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
      // Refit when the panel's width changes, including when a hidden tab is first shown.
      let width = 0;
      new ResizeObserver(([entry]) => {
        const w = Math.round(entry.contentRect.width);
        if (w && w !== width) {
          width = w;
          fitHeight();
        }
      }).observe(seqWrap.parentElement);
      document.fonts?.ready.then(() => width && fitHeight());
    })
    .catch(() => el.remove());
}

document.querySelectorAll(".track[data-track]").forEach(initTrack);
