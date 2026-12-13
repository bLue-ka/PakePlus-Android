const path = require('path');
const E = require(path.join(__dirname, '..', 'engine.js'));

let fails = 0;
function bad() { console.log('BAD', Array.prototype.join.call(arguments, ' | ')); fails++; }

/* 1. 计划生成：枚举目标 × 水平 × 天数 × 时长 × 器材组合 */
const goals = ['fatloss', 'muscle', 'strength', 'keep'];
const equips = [['body'], ['body', 'dumbbell'], ['body', 'smith'], ['body', 'cable'], ['body', 'dumbbell', 'band', 'bar']];
for (const goal of goals) {
  for (const level of [1, 2, 3]) {
    for (const days of [2, 3, 4, 5]) {
      for (const minutes of [20, 45]) {
        for (const equip of equips) {
          const p = { goal, level, days, minutes, equip, limits: [], sex: 'male', age: 30, height: 175, weight: 72 };
          const plan = E.generatePlan(p, 42);
          if (plan.days.length !== days) { bad('day count', goal, level, days); continue; }
          plan.days.forEach(function (d) {
            if (d.items.length < 2) bad('too few items', goal, level, days, minutes, equip.join('+'), d.name);
            const seen = new Set();
            d.items.forEach(function (it) {
              if (seen.has(it.exId)) bad('dup', d.name, it.exId);
              seen.add(it.exId);
              const ex = E.BY_ID[it.exId];
              if (!ex) { bad('missing exercise', it.exId); return; }
              if (equip.indexOf(ex.equip) < 0 && ex.equip !== 'body') bad('equip leak', ex.name, ex.equip);
              if (it.sets < 2 || it.sets > 6) bad('sets range', ex.name, it.sets);
            });
            if (E.estimateMinutes(d.items, p) > minutes + 15) bad('over time', goal, level, minutes, d.name, E.estimateMinutes(d.items, p));
          });
        }
      }
    }
  }
}

/* 2. 限制部位：膝盖/腰背/肩 的动作不得出现 */
const p2 = { goal: 'muscle', level: 2, days: 3, minutes: 45, equip: ['body', 'dumbbell', 'band'], limits: ['knee'], sex: 'male', age: 30, height: 175, weight: 72 };
E.generatePlan(p2, 7).days.forEach(function (d) {
  d.items.forEach(function (it) {
    const ex = E.BY_ID[it.exId];
    if (ex && ex.avoid.indexOf('knee') >= 0) bad('limit violation', ex.name);
  });
});

/* 3. 营养目标合理性：减脂 < 维持 < 增肌，蛋白 1.6–2.2g/kg */
const base = { level: 2, sex: 'male', age: 30, height: 180, weight: 80 };
const cut = E.nutritionTargets(Object.assign({ goal: 'fatloss' }, base), 80);
const keep = E.nutritionTargets(Object.assign({ goal: 'keep' }, base), 80);
const bulk = E.nutritionTargets(Object.assign({ goal: 'muscle' }, base), 80);
if (!(cut.kcal < keep.kcal && keep.kcal < bulk.kcal)) bad('target ordering', cut.kcal, keep.kcal, bulk.kcal);
[cut, keep, bulk].forEach(function (t) {
  const perKg = t.p / 80;
  if (perKg < 1.5 || perKg > 2.3) bad('protein per kg', t.p, perKg.toFixed(2));
  if (Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - t.kcal) > 60) bad('macro kcal mismatch', t);
});

/* 4. 食物库：宏量热量与标注热量一致（误差 < 12%） */
E.FOODS.forEach(function (f) {
  const calc = f.p * 4 + f.c * 4 + f.f * 9;
  if (Math.abs(calc - f.kcal) > Math.max(12, f.kcal * 0.12)) bad('food kcal mismatch', f.name, f.kcal, calc);
});

/* 5. 时长估算单调性：组数越多、休息越长，时间越长 */
const wEx = E.EXERCISES.filter(function (e) { return e.mode !== 'time'; })[0];
if (!(E.estimateMinutes([{ exId: wEx.id, sets: 5, low: 8, high: 12, seconds: 0, rest: 120 }]) >
      E.estimateMinutes([{ exId: wEx.id, sets: 3, low: 8, high: 12, seconds: 0, rest: 60 }]))) bad('duration monotonic', wEx.id);

/* 6. 热量模式：自动 / 缺口 / 指定 */
const pAuto = { goal: 'fatloss', level: 2, sex: 'male', age: 30, height: 180, weight: 80 };
const tAuto = E.nutritionTargets(pAuto, 80);
const tDelta = E.nutritionTargets(Object.assign({ calorie: { mode: 'delta', delta: -400 } }, pAuto), 80);
const tTarget = E.nutritionTargets(Object.assign({ calorie: { mode: 'target', target: 2000 } }, pAuto), 80);
if (Math.abs(tDelta.kcal - (tAuto.tdee - 400)) > 10) bad('delta mode', tDelta.kcal, tAuto.tdee);
if (tTarget.kcal !== 2000) bad('target mode', tTarget.kcal);
if (Math.abs(tTarget.p * 4 + tTarget.c * 4 + tTarget.f * 9 - tTarget.kcal) > 60) bad('manual macros mismatch', tTarget);
if (tTarget.c < 0) bad('negative carbs', tTarget.c);
const tLow = E.nutritionTargets(Object.assign({ calorie: { mode: 'target', target: 500 } }, pAuto), 80);
if (tLow.kcal < 1000) bad('kcal floor', tLow.kcal);

console.log(fails ? 'FAILS ' + fails : 'FAILS 0');
