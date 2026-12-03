import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tally, ringgit } from './tally.js';

const load = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const real = load('./data.json');

const week = (views, likes = 0, followers = 429, paidOn = null) => ({
  counts: { views, likes, saves: 0, shares: 0, reposts: 0 },
  followers,
  paidOn,
  bought: null,
});
const withWeeks = (...weeks) => ({ ...real, weeks });

test('warm-up from the last couple reel is RM312.00 and stays out of the weekly cap', () => {
  const t = tally(real);
  assert.equal(ringgit(t.warmup.amount), 'RM312.00');
  assert.equal(t.current.earned, 0);
  assert.equal(t.carried, 0);
});

test('every 10 views is RM1, so 2,180 views is exactly RM218.00', () => {
  assert.equal(ringgit(tally(withWeeks(week(10))).current.earned), 'RM1.00');
  assert.equal(ringgit(tally(withWeeks(week(2180))).current.earned), 'RM218.00');
});

test('a week under the cap is paid in full with nothing carried', () => {
  const w = tally(withWeeks(week(2500, 80))).current;
  assert.equal(ringgit(w.due), 'RM330.00');
  assert.equal(w.carryOut, 0);
});

test('a RM1,300 week pays the RM500 cap and carries RM800', () => {
  const t = tally(withWeeks(week(0, 1300)));
  assert.equal(ringgit(t.current.due), 'RM500.00');
  assert.equal(ringgit(t.carried), 'RM800.00');
  assert.equal(t.weeksToClear, 2);
});

test('carried debt is paid from the next week while there is room under the cap', () => {
  const w2 = tally(withWeeks(week(0, 600), week(0, 200))).weeks[1];
  assert.equal(ringgit(w2.carryIn), 'RM100.00');
  assert.equal(ringgit(w2.due), 'RM300.00');
  assert.equal(w2.carryOut, 0);
});

test('a viral week leaves debt that clears over many weeks', () => {
  const t = tally(withWeeks(week(200000, 6000)));
  assert.equal(ringgit(t.current.earned), 'RM26,000.00');
  assert.equal(ringgit(t.carried), 'RM25,500.00');
  assert.equal(t.weeksToClear, 51);
});

test('follows come from follower growth, and regaining lost followers is not paid twice', () => {
  const t = tally(withWeeks(week(0, 0, 439), week(0, 0, 430), week(0, 0, 445)));
  assert.deepEqual(t.weeks.map((w) => w.counts.follows), [10, 0, 6]);
  assert.equal(ringgit(t.weeks[0].earned), 'RM60.00');
});

test('lifetime paid counts the warm-up and only weeks that were paid', () => {
  const data = withWeeks(week(2000, 0, 429, '2026-12-11'), week(4000));
  data.warmup = { ...data.warmup, paidOn: '2026-12-04' };
  assert.equal(ringgit(tally(data).lifetimePaid), 'RM512.00');
});

test('a typo in data.json fails loudly and names the field', () => {
  assert.throws(() => tally(withWeeks({ ...week(0), counts: { ...week(0).counts, likes: '72' } })), /week 1 likes/);
  assert.throws(() => tally(withWeeks({ ...week(0), paidOn: '11/12/2026' })), /week 1 paidOn/);
});

test('the demo data tallies without errors', () => {
  const t = tally(load('./demo.json'));
  assert.ok(t.carried > 0);
});
