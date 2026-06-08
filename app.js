/* QuotePilot — transparent client-side home-project cost estimator.
   Per-unit ranges are widely-published national ballparks; the estimate is a transparent
   sum of labeled assumptions (size x finish x per-unit range), split into labor + materials. */

const $ = (s) => document.querySelector(s);

// lo/hi = $ per unit (labor + materials combined). labor = labor share. Fixed = no size input.
const PROJECTS = [
  { id: "interior-paint", name: "Interior painting", unit: "sq ft", lo: 2, hi: 6, min: 200, max: 3000, def: 1000, step: 50, labor: 0.7 },
  { id: "exterior-paint", name: "Exterior painting", unit: "sq ft", lo: 2, hi: 7, min: 400, max: 4000, def: 1500, step: 50, labor: 0.7 },
  { id: "bathroom", name: "Bathroom remodel", unit: "sq ft", lo: 120, hi: 350, min: 35, max: 200, def: 80, step: 5, labor: 0.55 },
  { id: "kitchen", name: "Kitchen remodel", unit: "sq ft", lo: 150, hi: 500, min: 70, max: 400, def: 180, step: 10, labor: 0.5 },
  { id: "flooring", name: "Flooring install", unit: "sq ft", lo: 6, hi: 18, min: 100, max: 3000, def: 600, step: 50, labor: 0.45 },
  { id: "deck", name: "Deck build", unit: "sq ft", lo: 30, hi: 60, min: 100, max: 800, def: 300, step: 20, labor: 0.55 },
  { id: "roof", name: "Roof replacement", unit: "sq ft", lo: 4.5, hi: 11, min: 800, max: 4000, def: 1800, step: 100, labor: 0.6 },
  { id: "fence", name: "Fence install", unit: "linear ft", lo: 20, hi: 60, min: 50, max: 600, def: 150, step: 10, labor: 0.5 },
  { id: "windows", name: "Window replacement", unit: "windows", lo: 400, hi: 1200, min: 1, max: 30, def: 8, step: 1, labor: 0.35 },
  { id: "hvac", name: "HVAC system replacement", unit: "system", lo: 5000, hi: 12000, fixed: true, labor: 0.4 },
];
const TIERS = [
  { id: "basic", name: "Basic", note: "builder-grade", mult: 0.85 },
  { id: "standard", name: "Standard", note: "mid-range", mult: 1.0 },
  { id: "premium", name: "Premium", note: "high-end", mult: 1.4 },
];

let state = { project: PROJECTS[2], size: PROJECTS[2].def, tier: TIERS[1] };

const round = (n) => { const step = n < 5000 ? 50 : 100; return Math.round(n / step) * step; };
const fmt = (n) => "$" + round(n).toLocaleString("en-US");

function buildControls() {
  $("#project").innerHTML = PROJECTS.map((p) => `<option value="${p.id}">${p.name}</option>`).join("");
  $("#project").value = state.project.id;
  $("#tiers").innerHTML = TIERS.map((t) => `<button type="button" class="tier" role="radio" data-id="${t.id}" aria-checked="${t.id === state.tier.id}">${t.name}<small>${t.note}</small></button>`).join("");
  syncSize();
  $("#project").addEventListener("change", (e) => { state.project = PROJECTS.find((p) => p.id === e.target.value); state.size = state.project.def; syncSize(); compute(); });
  $("#size").addEventListener("input", (e) => { state.size = +e.target.value; compute(); });
  $("#tiers").addEventListener("click", (e) => { const b = e.target.closest(".tier"); if (!b) return; state.tier = TIERS.find((t) => t.id === b.dataset.id); [...$("#tiers").children].forEach((c) => c.setAttribute("aria-checked", c === b)); compute(); });
}

function syncSize() {
  const p = state.project, g = $("#size-group");
  if (p.fixed) { g.style.display = "none"; return; }
  g.style.display = "";
  const s = $("#size");
  s.min = p.min; s.max = p.max; s.step = p.step; s.value = state.size;
  $("#size-label").textContent = "Size";
  $("#size-val").textContent = state.size.toLocaleString() + " " + p.unit;
}

function compute() {
  const p = state.project, m = state.tier.mult;
  if (!p.fixed) $("#size-val").textContent = state.size.toLocaleString() + " " + p.unit;
  const size = p.fixed ? 1 : state.size;
  const lo = p.lo * size * m, hi = p.hi * size * m;
  const lab = [lo * p.labor, hi * p.labor], mat = [lo * (1 - p.labor), hi * (1 - p.labor)];
  $("#estimate").innerHTML = `
    <div class="est-total">
      <div class="rng">${fmt(lo)} – ${fmt(hi)}</div>
      <div class="cap">${state.tier.name} ${p.name.toLowerCase()}${p.fixed ? "" : ` · ${state.size.toLocaleString()} ${p.unit}`}</div>
    </div>
    <div class="lines">
      <div class="line"><span class="k">Labor (${Math.round(p.labor * 100)}%)</span><span class="v">${fmt(lab[0])} – ${fmt(lab[1])}</span></div>
      <div class="line"><span class="k">Materials (${Math.round((1 - p.labor) * 100)}%)</span><span class="v">${fmt(mat[0])} – ${fmt(mat[1])}</span></div>
      <div class="line tot"><span class="k">Estimated total</span><span class="v">${fmt(lo)} – ${fmt(hi)}</span></div>
    </div>
    <div class="est-actions">
      <button class="btn primary" id="copy-est" type="button">Copy estimate</button>
      <button class="btn" id="share-est" type="button">Share</button>
    </div>
    <p class="note">Then get 2–3 real bids and compare them against this range.</p>`;
  $("#copy-est").onclick = () => navigator.clipboard.writeText(estText()).then(() => flash("#copy-est", "Copied ✓"));
  $("#share-est").onclick = async () => { try { await navigator.share({ title: "QuotePilot estimate", text: estText() }); } catch { navigator.clipboard.writeText(estText()).then(() => flash("#share-est", "Copied ✓")); } };
}

function estText() {
  const p = state.project, m = state.tier.mult, size = p.fixed ? 1 : state.size;
  return `QuotePilot ballpark — ${state.tier.name} ${p.name}${p.fixed ? "" : ` (${state.size.toLocaleString()} ${p.unit})`}\n` +
    `Estimated total: ${fmt(p.lo * size * m)} – ${fmt(p.hi * size * m)}\n` +
    `(Ballpark for planning, not a quote — estimate yours at https://dukotah.github.io/quotepilot/)`;
}
function flash(sel, txt) { const b = $(sel), o = b.textContent; b.textContent = txt; setTimeout(() => (b.textContent = o), 1600); }

buildControls();
compute();
