"use strict";
// 実行: node --test
const test = require("node:test");
const assert = require("node:assert/strict");
require("../tracker.js");

function setup() {
  const log = [];
  const tracker = new SongTracker({
    onCounted: () => log.push("counted"),
    onFinished: () => log.push("finished"),
  });
  let now = 0;
  // key の曲を from 秒から seconds 秒ぶん再生する
  const play = (key, seconds, from = 0, rate = 1) => {
    for (let t = 0; t <= seconds; t += 0.25 * rate) {
      tracker.tick({ key, time: from + t, now, rate });
      now += 250;
    }
  };
  return { tracker, log, play, wait: (ms) => (now += ms) };
}

test("30秒以上再生して次の曲へ移ると、1曲と数えて終わりを知らせる", () => {
  const { log, play } = setup();
  play("A", 200);
  assert.deepEqual(log, ["counted"]);
  play("B", 5);
  assert.deepEqual(log, ["counted", "finished"]);
});

test("30秒未満で飛ばした曲は数えない", () => {
  const { log, play } = setup();
  play("A", 29);
  play("B", 29);
  play("C", 5);
  assert.deepEqual(log, []);
});

test("早送りした分は再生時間に含めない", () => {
  const { tracker, log, play } = setup();
  play("A", 10);
  tracker.interrupt();
  play("A", 15, 180);
  assert.deepEqual(log, []);
  play("A", 10, 195);
  assert.deepEqual(log, ["counted"]);
});

test("シークのイベントが来なくても、位置が飛んだ分は含めない", () => {
  const { log, play } = setup();
  play("A", 10);
  play("A", 10, 180);
  assert.deepEqual(log, []);
});

test("一時停止をはさんでも合計で30秒なら数える", () => {
  const { tracker, log, play, wait } = setup();
  play("A", 20);
  tracker.interrupt();
  wait(600000);
  play("A", 12, 20);
  assert.deepEqual(log, ["counted"]);
});

test("1曲リピートは、最後まで流れるたびに1曲と数える", () => {
  const { tracker, log, play } = setup();
  play("A", 60);
  tracker.finish();
  play("A", 60);
  tracker.finish();
  assert.deepEqual(log, ["counted", "finished", "counted", "finished"]);
});

test("途中で曲の頭に戻しても、二重には数えない", () => {
  const { tracker, log, play } = setup();
  play("A", 60);
  tracker.interrupt();
  play("A", 60);
  assert.deepEqual(log, ["counted"]);
});

test("停止したら知らせずに0秒へ戻し、再開後はそこから30秒で数える", () => {
  const { tracker, log, play } = setup();
  play("A", 60);
  tracker.reset();
  play("A", 20, 100);
  assert.deepEqual(log, ["counted"]);
  play("A", 12, 120);
  assert.deepEqual(log, ["counted", "counted"]);
});

test("曲の終わりと曲の切り替わりが続けて来ても、知らせるのは1回", () => {
  const { tracker, log, play } = setup();
  play("A", 60);
  tracker.finish();
  play("B", 1);
  assert.deepEqual(log, ["counted", "finished"]);
});
