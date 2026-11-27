// Pure household financial calculations: allocation mix, partner split reconciliation,
// mortgage amortization payoff simulator, and interactive paycheck/shock what-if modeling.

export function computeAllocationMix(envelopes) {
  const totals = { needs: 0, wants: 0, savings: 0 };
  for (const env of envelopes) {
    totals[env.rule] = (totals[env.rule] || 0) + env.budgeted;
  }
  const sum = totals.needs + totals.wants + totals.savings || 1;
  return {
    ...totals,
    total: sum,
    needsPct: (totals.needs / sum) * 100,
    wantsPct: (totals.wants / sum) * 100,
    savingsPct: (totals.savings / sum) * 100,
  };
}

export function computePartnerSplit({ aIncome, bIncome, mode, sharedTotal, aPaid = 0, bPaid = 0 }) {
  const totalInc = Math.max(1, aIncome + bIncome);
  const aShare = mode === 'equal' ? 0.5 : aIncome / totalInc;
  const bShare = 1 - aShare;
  const aJoint = Math.round(sharedTotal * aShare);
  const bJoint = Math.round(sharedTotal - aJoint);

  const actualSpent = aPaid + bPaid;
  const aFairActual = Math.round(actualSpent * aShare);
  const bFairActual = actualSpent - aFairActual;
  const settleDelta = aPaid - aFairActual; // >0 means Partner B owes Partner A

  return {
    totalInc,
    aSharePct: aShare * 100,
    bSharePct: bShare * 100,
    aJoint,
    bJoint,
    aPersonal: aIncome - aJoint,
    bPersonal: bIncome - bJoint,
    aPaid,
    bPaid,
    aFairActual,
    bFairActual,
    settleDelta,
  };
}

export function simulateDebtPayoff(balance, aprPct, basePayment, extraMonthly) {
  const monthlyRate = aprPct / 100 / 12;

  function runSchedule(extra) {
    let rem = balance;
    let totalInterest = 0;
    let months = 0;
    const series = [rem];
    while (rem > 0.01 && months < 480) {
      const interest = rem * monthlyRate;
      let principal = basePayment + extra - interest;
      if (principal <= 0) break;
      if (principal > rem) principal = rem;
      rem -= principal;
      totalInterest += interest;
      months++;
      series.push(Math.round(rem));
    }
    return { months, totalInterest: Math.round(totalInterest), series };
  }

  const standard = runSchedule(0);
  const accelerated = runSchedule(Math.max(0, extraMonthly));
  const monthsSaved = Math.max(0, standard.months - accelerated.months);
  const interestSaved = Math.max(0, standard.totalInterest - accelerated.totalInterest);

  return { standard, accelerated, monthsSaved, interestSaved };
}

export function computeWhatIfImpact({ summary, liquidCash, mortgage, deltaCash, label }) {
  // deltaCash > 0 = extra income or monthly cut (surplus); deltaCash < 0 = unexpected expense shock.
  const isGain = deltaCash >= 0;
  const projIncome = summary.income + (isGain ? deltaCash : 0);
  const projSpent = Math.max(0, summary.spent + (isGain ? 0 : Math.abs(deltaCash)));
  const projSaved = projIncome - projSpent;
  const projRate = projIncome > 0 ? (projSaved / projIncome) * 100 : 0;

  const projEverydayRem = summary.everydayRemaining + deltaCash;
  const projSafePerDay = Math.max(0, Math.round(projEverydayRem / summary.daysLeft));
  const runwayMonths = projSpent > 0 ? Math.max(0, (liquidCash + deltaCash) / projSpent) : 0;

  const baseSim = simulateDebtPayoff(mortgage.balance, mortgage.apr, mortgage.basePayment, mortgage.extraMonthly);
  const recurringShift = isGain ? Math.round(deltaCash * 0.25) : 0;
  const scenSim = simulateDebtPayoff(
    mortgage.balance,
    mortgage.apr,
    mortgage.basePayment,
    mortgage.extraMonthly + recurringShift,
  );
  const extraMonthsSaved = Math.max(0, baseSim.accelerated.months - scenSim.accelerated.months);

  return {
    label,
    deltaCash,
    projIncome,
    projSpent,
    projSaved,
    projRate,
    rateDelta: projRate - summary.savingsRate,
    projSafePerDay,
    safeDelta: projSafePerDay - summary.safePerDay,
    runwayMonths,
    extraMonthsSaved,
    absorbedBySinking: deltaCash < 0 && Math.abs(deltaCash) > summary.everydayRemaining,
  };
}
