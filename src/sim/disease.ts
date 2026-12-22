import { CASH_FOMITE_K } from "@/sim/money";
import { draw } from "@/sim/rng";
import type { DiseaseParams, PatchEpi, PatchId } from "@/sim/types";

const STAGES = 3;

export function epiTotal(state: PatchEpi): number {
  return (
    state.s +
    state.e.reduce((acc, value) => acc + value, 0) +
    state.i.reduce((acc, value) => acc + value, 0) +
    state.h +
    state.r +
    state.d
  );
}

/** People currently able to pass the infection on (hospitalized cases are less infectious). */
export function epiInfectious(state: PatchEpi): number {
  return state.i.reduce((acc, value) => acc + value, 0) + 0.5 * state.h;
}

/** Inverse standard-normal CDF (Acklam's approximation). */
export function normalQuantile(u: number): number {
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2,
    -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734,
    4.374664141464968, 2.938163982698783,
  ];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const low = 0.02425;
  const p = Math.min(Math.max(u, 1e-12), 1 - 1e-12);
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p > 1 - low) return -normalQuantile(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return (
    ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  );
}

export const CFR_RAMP_START = 0.5;
export const CFR_RAMP_FULL = 1.5;

/**
 * Fatality rate at a given hospital load (h / capacity): baseline CFR up to
 * load 0.5, smoothstep ramp to the overwhelmed CFR by load 1.5, flat beyond.
 * The overwhelmed CFR is clamped to at least the baseline so a bad preset
 * cannot invert the ramp.
 */
export function cfrAtLoad(cfr: number, cfrOverwhelmed: number, load: number): number {
  const hi = Math.max(cfr, cfrOverwhelmed);
  const t = Math.min(1, Math.max(0, (load - CFR_RAMP_START) / (CFR_RAMP_FULL - CFR_RAMP_START)));
  const s = t * t * (3 - 2 * t);
  return cfr + (hi - cfr) * s;
}

/**
 * One binomial sample from one uniform. Exact inverse-CDF for small means,
 * normal approximation when both tails are large enough for it to be honest.
 */
function binomial(n: number, p: number, u: number): number {
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  const mean = n * p;
  if (mean > 30 && n * (1 - p) > 30) {
    const sd = Math.sqrt(mean * (1 - p));
    return Math.min(n, Math.max(0, Math.round(mean + sd * normalQuantile(u))));
  }
  let pmf = (1 - p) ** n;
  let acc = pmf;
  if (u < acc) return 0;
  for (let k = 1; k <= n; k++) {
    pmf *= ((n - k + 1) / k) * (p / (1 - p));
    acc += pmf;
    if (u < acc) return k;
  }
  return n;
}

export function stepPatch(
  state: PatchEpi,
  population: number,
  params: DiseaseParams,
  ctx: {
    seed: number;
    patch: PatchId;
    day: number;
    contactModifier: number;
    /**
     * Cash/fomite route amplification; absent or 0 skips the fomite term
     * entirely (no draw consumed). See CASH_FOMITE_K in money.ts.
     */
    cashRouteMultiplier?: number;
    cashPressureFactor?: number;
    /**
     * Protected share of susceptibles (0-1) on the vaccine susceptibility
     * channel: they stay susceptible but do not take this infection draw.
     */
    vaccineProtection?: number;
  },
): PatchEpi {
  const next: PatchEpi = {
    s: state.s,
    e: [...state.e],
    i: [...state.i],
    h: state.h,
    r: state.r,
    d: state.d,
  };
  let slot = 0;
  const u = () => draw(ctx.seed, ctx.patch, ctx.day, slot++);
  const n = Math.max(population, 1);

  const beta = (params.r0 / params.infectiousDays) * ctx.contactModifier;
  const presymptomatic = Math.min(1, Math.max(0, params.presymptomaticInfectiousness ?? 0));
  const infectiousPressure =
    epiInfectious(next) + presymptomatic * next.e.reduce((acc, value) => acc + value, 0);
  const force = (beta * infectiousPressure) / n;
  const unprotected = Math.max(0, Math.min(1, 1 - (ctx.vaccineProtection ?? 0)));
  const protectedShare = Math.floor(next.s * unprotected);
  const newInfections = binomial(protectedShare, 1 - Math.exp(-force), u());
  next.s -= newInfections;

  let fomiteInfections = 0;
  const cashMultiplier = ctx.cashRouteMultiplier ?? 0;
  const pressureFactor = ctx.cashPressureFactor ?? 0;
  if (cashMultiplier > 0 && pressureFactor > 0) {
    // Currency is contaminated where people are sick: the route seeds from
    // the release, then tracks local prevalence instead of the whole planet.
    const activeCases =
      next.e.reduce((acc, value) => acc + value, 0) +
      next.i.reduce((acc, value) => acc + value, 0) +
      next.h;
    const prevalence = Math.min(1, activeCases / n);
    const pFomite = Math.min(1, CASH_FOMITE_K * cashMultiplier * pressureFactor * prevalence);
    // The vaccine protects a person whichever route reaches them: the
    // fomite draw uses the same protected share as the contact draw.
    fomiteInfections = binomial(
      Math.floor(next.s * unprotected),
      pFomite,
      draw(ctx.seed, `${ctx.patch}:cash-fomite`, ctx.day, 0),
    );
    next.s -= fomiteInfections;
  }

  let enteringInfectious = 0;
  const pExposed = Math.min(1, STAGES / params.incubationDays);
  for (let stage = 0; stage < STAGES; stage++) {
    const flow = binomial(next.e[stage], pExposed, u());
    next.e[stage] -= flow;
    if (stage < STAGES - 1) next.e[stage + 1] += flow;
    else enteringInfectious += flow;
  }
  next.i[0] += enteringInfectious;
  // Today's new infections enter the first exposed stage - adding them after
  // the loop keeps them from advancing in the same step - so incubation
  // actually delays them.
  next.e[0] += newInfections + fomiteInfections;

  let leaving = 0;
  const pInfectious = Math.min(1, STAGES / params.infectiousDays);
  for (let stage = 0; stage < STAGES; stage++) {
    const flow = binomial(next.i[stage], pInfectious, u());
    next.i[stage] -= flow;
    if (stage < STAGES - 1) next.i[stage + 1] += flow;
    else leaving += flow;
  }

  const capacity = (params.capacityPer100k * n) / 1e5;
  const load = capacity > 0 ? next.h / capacity : next.h > 0 ? Number.POSITIVE_INFINITY : 0;
  const pDeath = cfrAtLoad(params.cfr, params.cfrOverwhelmed, load);

  const toHospital = binomial(leaving, params.hospFraction, u());
  const rest = leaving - toHospital;
  // Split the intended fatality across the two paths: hospitalized share + the rest.
  const restShare = 1 - params.hospFraction;
  const pDieRest = restShare > 1e-9 ? Math.max(0, (pDeath - params.hospFraction) / restShare) : 0;
  const dieOutside = binomial(rest, Math.min(1, pDieRest), u());
  next.h += toHospital;
  next.r += rest - dieOutside;
  next.d += dieOutside;

  const leavingHospital = binomial(next.h, Math.min(1, 1 / params.hospDays), u());
  next.h -= leavingHospital;
  const dieInHospital = binomial(
    leavingHospital,
    Math.min(1, pDeath / Math.max(params.hospFraction, 1e-9)),
    u(),
  );
  next.d += dieInHospital;
  next.r += leavingHospital - dieInHospital;

  return next;
}
