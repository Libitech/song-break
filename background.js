"use strict";

const DEFAULTS = { target: 10, enabled: true };
const NOTIFICATION_ID = "song-break";

// 曲数はChromeを閉じたらリセットしたいので session、設定は local に保存する
const getState = () => chrome.storage.session.get({ count: 0, ducked: false });
const getSettings = () => chrome.storage.local.get(DEFAULTS);

// コンテンツスクリプトから session ストレージの変更を受け取れるようにする
const ready = chrome.storage.session.setAccessLevel({
  accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS",
});

async function setState(next) {
  await chrome.storage.session.set(next);
  await updateBadge();
}

async function updateBadge() {
  const [{ count, ducked }, { enabled }] = await Promise.all([getState(), getSettings()]);
  let text = count ? String(count) : "";
  let color = "#2b6e5b";
  if (ducked) [text, color] = ["休", "#d9480f"];
  if (!enabled) [text, color] = ["OFF", "#5f6368"];
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeTextColor({ color: "#ffffff" });
  await chrome.action.setBadgeText({ text });
}

async function reached(count) {
  await setState({ ducked: true });
  await chrome.notifications.create(NOTIFICATION_ID, {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: `${count}曲流れました`,
    message: "次の曲から音量を少しずつ下げます。クリックすると元の音量に戻り、また1曲目から数えます。",
    silent: true, // 音量が下がることが合図なので、通知音は鳴らさない
    requireInteraction: true,
  });
}

async function resume() {
  await setState({ count: 0, ducked: false });
  await chrome.notifications.clear(NOTIFICATION_ID);
}

async function setEnabled(enabled) {
  await chrome.storage.local.set({ enabled });
  await resume();
}

const handlers = {
  hello: getState,
  resume,
  start: () => setEnabled(true),
  stop: () => setEnabled(false),
  // 30秒以上再生された
  async counted() {
    const [{ count, ducked }, { enabled }] = await Promise.all([getState(), getSettings()]);
    if (enabled && !ducked) await setState({ count: count + 1 });
  },
  // 数えた曲が終わった。曲の途中で音量を下げないよう、到達の判定はここで行う
  async finished() {
    const [{ count, ducked }, { enabled, target }] = await Promise.all([getState(), getSettings()]);
    if (enabled && !ducked && count >= target) await reached(count);
  },
};

// 続けて届いても数え漏れないよう、1件ずつ順番に処理する
let queue = ready.then(updateBadge).catch((err) => console.error(err));
function run(type) {
  const result = queue.then(() => handlers[type]());
  queue = result.catch((err) => console.error(err));
  return result;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!Object.hasOwn(handlers, msg?.type)) return;
  run(msg.type).then(sendResponse, () => sendResponse());
  return true;
});

// Chromeの起動直後から、停止中の「OFF」を表示する
chrome.runtime.onStartup.addListener(updateBadge);

// 拡張を入れる前から開いていたタブでも、再読み込みせずに使えるようにする
chrome.runtime.onInstalled.addListener(async () => {
  const [script] = chrome.runtime.getManifest().content_scripts;
  for (const tab of await chrome.tabs.query({ url: script.matches })) {
    chrome.scripting
      .executeScript({ target: { tabId: tab.id }, files: script.js })
      .catch((err) => console.warn(err));
  }
});

chrome.notifications.onClicked.addListener((id) => {
  if (id === NOTIFICATION_ID) run("resume");
});
