// Safety rules. These are plain code, so the AI cannot break them.
// The AI suggests a percent of this month's interest. These rules decide the final number.

// Rounded to the nearest rupee.
export const monthlyInterest = (fd, rate) => Math.round((fd * rate) / 100 / 12);

// The most that can be invested this month, for each mood.
// lastPercent is what was invested last month (0 in month 1).
export function limits({ month, lastPercent, marketFell }) {
  if (month <= 1) return { scared: 10, unsure: 10, calm: 10 };
  return {
    scared: Math.floor(lastPercent / 2),        // scared: at least cut it in half
    unsure: lastPercent,                        // not sure: never go up
    calm: marketFell ? lastPercent                      // bad market day: never go up, even if calm
      : Math.min(100, Math.max(10, lastPercent + 20))   // calm: go up slowly
  };
}

export function decide({ fd, rate, month, lastPercent, marketFell, calm, wantPercent }) {
  const interest = monthlyInterest(fd, rate);
  const max = limits({ month, lastPercent, marketFell })[calm] ?? 0;
  const want = Number.isFinite(wantPercent) ? Math.round(wantPercent) : 0;
  const percent = Math.max(0, Math.min(want, max, 100));
  const amount = Math.floor((interest * percent) / 100);
  return { interest, percent, amount, keep: interest - amount, limited: want > percent };
}
