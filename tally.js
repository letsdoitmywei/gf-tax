export const KINDS = ['views', 'likes', 'saves', 'shares', 'reposts', 'follows'];

const DAY = 86400000;
const sen = (rm) => Math.round(rm * 100);

function count(value, where) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${where} must be a whole number of 0 or more, got ${JSON.stringify(value)}`);
  }
  return value;
}

function date(value, where) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) {
    throw new Error(`${where} must be a date like 2026-12-04, got ${JSON.stringify(value)}`);
  }
  return value;
}

export function earn(rates, counts) {
  return KINDS.reduce((total, kind) => total + sen(rates[kind]) * (counts[kind] ?? 0), 0);
}

export function weekDates(start, index) {
  const from = Date.parse(`${start}T00:00:00Z`) + index * 7 * DAY;
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  return { from: iso(from), to: iso(from + 6 * DAY) };
}

export function tally(data) {
  date(data.start, 'start');
  const cap = sen(data.weeklyCap);
  const warmCounts = Object.fromEntries(KINDS.map((k) => [k, count(data.warmup.counts[k], `warmup.counts.${k}`)]));
  const warmPaidOn = data.warmup.paidOn ? date(data.warmup.paidOn, 'warmup.paidOn') : null;
  const warmAmount = earn(data.rates, warmCounts);

  let carry = 0;
  let highestFollowers = count(data.followersAtStart, 'followersAtStart');
  let lifetimePaid = warmPaidOn ? warmAmount : 0;

  const weeks = data.weeks.map((week, i) => {
    const where = `week ${i + 1}`;
    const followers = count(week.followers, `${where} followers`);
    const counts = Object.fromEntries(
      KINDS.slice(0, -1).map((k) => [k, count(week.counts[k], `${where} ${k}`)]),
    );
    counts.follows = Math.max(0, followers - highestFollowers);
    highestFollowers = Math.max(highestFollowers, followers);

    const earned = earn(data.rates, counts);
    const carryIn = carry;
    const due = Math.min(earned + carryIn, cap);
    carry = earned + carryIn - due;
    const paidOn = week.paidOn ? date(week.paidOn, `${where} paidOn`) : null;
    if (paidOn) lifetimePaid += due;

    return { n: i + 1, ...weekDates(data.start, i), counts, followers, earned, carryIn, due, carryOut: carry, paidOn, bought: week.bought ?? null };
  });

  return {
    rates: data.rates,
    cap,
    warmup: { amount: warmAmount, counts: warmCounts, paidOn: warmPaidOn },
    weeks,
    current: weeks.at(-1) ?? null,
    carried: carry,
    weeksToClear: Math.ceil(carry / cap),
    lifetimePaid,
  };
}

export function ringgit(senAmount) {
  const sign = senAmount < 0 ? '-' : '';
  const abs = Math.abs(senAmount);
  const whole = Math.floor(abs / 100).toLocaleString('en-MY');
  return `${sign}RM${whole}.${String(abs % 100).padStart(2, '0')}`;
}
