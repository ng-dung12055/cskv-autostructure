/* Lưu trạng thái trong chrome.storage.local (chỉ trên máy cán bộ). */
(() => {
  const C = (globalThis.CSKV = globalThis.CSKV || {});

  const DEFAULT_WAIT = {
    stepTimeoutSec: 60,
    settleMs: 1500,
    actionDelayMs: 800,
    stepRetries: 3,
    submitRetries: 3,
    betweenHouseholdsSec: 2,
  };

  const DEFAULTS = {
    config: {
      thonTdp: '',
      loaiHinh: C.RESIDENCE_TYPES[0],
      autoSubmit: false,
      wait: { ...DEFAULT_WAIT },
    },
    queue: [], // danh sách Số HSCT (đã bỏ trùng)
    queueMeta: null, // { fileName, total, invalid: [{row, value}], duplicates, loadedAt }
    cursor: 0, // chỉ tăng sau khi dòng đã ghi vào log
    current: null, // { hsct, submitAttempt, submitClicked }
    state: 'IDLE', // IDLE | RUNNING | WAITING_USER | PAUSED | HALTED | DONE
    notice: null, // { level: 'info'|'warn'|'error', text }
    progress: null, // { text, step, at }
    pauseRequested: false,
    log: [], // { stt, hsct, result, reason, at }
    stats: { activeMs: 0, firstStartAt: null, lastEndAt: null },
    runner: null, // { id, hb } – tab đang chạy
    nav: null, // { at } – addon tự chuyển về trang 1
    navHistory: [], // thời điểm các lần tự chuyển trang (chặn vòng lặp tải lại)
    ctl: null, // { type: 'stop'|'skip', nonce, at } – lệnh điều khiển gửi tới tab đang chạy
    ui: { collapsed: false, waitOpen: false, x: null, y: null },
  };

  const area = () => chrome.storage.local;
  const onChanged = (fn) => chrome.storage.onChanged.addListener(fn);

  const get = async (keys) => {
    const ks = keys || Object.keys(DEFAULTS);
    const data = await area().get(ks);
    const out = {};
    for (const k of ks) {
      const def = DEFAULTS[k];
      let v = data[k];
      if (v === undefined) v = structuredClone(def);
      if (k === 'config') v = { ...structuredClone(DEFAULTS.config), ...v, wait: { ...DEFAULT_WAIT, ...(v.wait || {}) } };
      out[k] = v;
    }
    return out;
  };
  const get1 = async (k) => (await get([k]))[k];
  const set = (obj) => area().set(obj);

  async function appendLog(entry) {
    const log = await get1('log');
    log.push(entry);
    await set({ log });
    return log;
  }

  C.store = { DEFAULTS, DEFAULT_WAIT, get, get1, set, appendLog, onChanged };
})();
