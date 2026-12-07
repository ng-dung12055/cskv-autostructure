/* Tiện ích chung: chuẩn hoá chuỗi, lỗi, chờ, thao tác DOM cơ bản, bắt thông báo hệ thống. */
(() => {
  const C = (globalThis.CSKV = globalThis.CSKV || {});

  // ---------- Chuỗi ----------
  const norm = (s) => (s == null ? '' : String(s)).normalize('NFC').replace(/[\s ]+/g, ' ').trim();
  // So khớp CHÍNH XÁC cả chuỗi, chỉ bỏ qua khác biệt hoa/thường và khoảng trắng.
  const key = (s) => norm(s).toLocaleUpperCase('vi');
  const same = (a, b) => key(a) === key(b);
  const sameHsct = (a, b) => norm(a).replace(/\s/g, '') === norm(b).replace(/\s/g, '');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const nowIso = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const off = -d.getTimezoneOffset();
    const sign = off >= 0 ? '+' : '-';
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${sign}${p(Math.floor(Math.abs(off) / 60))}:${p(Math.abs(off) % 60)}`;
  };

  // ---------- Lỗi có kiểu ----------
  class AbortErr extends Error { constructor(kind) { super('Đã huỷ: ' + kind); this.kind = kind; } }
  class LoginLost extends Error { constructor() { super('Mất đăng nhập'); } }
  class StepTimeout extends Error {}
  class Retry extends Error {} // thất bại tạm thời trong một bước → thử lại bước
  class NoMatch extends Error {} // danh sách đã tải xong nhưng không có mục khớp
  class ConfigError extends Error {} // lỗi cấu hình → dừng lô
  class StepFail extends Error { constructor(step, msg) { super(msg); this.step = step; } }
  class SubmitFail extends Error {}
  class Navigating extends Error { constructor() { super('Đang chuyển về trang 1'); } }

  // ---------- DOM ----------
  function visible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  const text = (el) => norm(el && el.textContent);

  function setInputValue(input, value) {
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function click(el) {
    el.click();
  }

  // Bấm "ra ngoài" để đóng dropdown ng-zorro (CDK overlay nghe pointerdown + click ở document)
  function outsideClick(target) {
    if (!target) return;
    try {
      target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true }));
    } catch (_) { /* trình duyệt cũ */ }
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    target.click();
  }

  function findByText(root, selector, wanted, { exact = false } = {}) {
    const list = Array.from(root.querySelectorAll(selector));
    return list.find((el) => (exact ? same(text(el), wanted) : key(text(el)).includes(key(wanted))));
  }

  // ---------- Bắt thông báo nz-message / nz-notification (chỉ hiện ~3 giây) ----------
  const messages = [];
  function classifyNotice(node) {
    const html = node.innerHTML || '';
    const cls = (node.className || '') + ' ' + html.slice(0, 600);
    if (/ant-message-success|notification-notice-success|anticon-check-circle/.test(cls)) return 'success';
    if (/ant-message-error|notification-notice-error|anticon-close-circle/.test(cls)) return 'error';
    if (/ant-message-warning|notification-notice-warning|anticon-exclamation-circle/.test(cls)) return 'warning';
    if (/ant-message-loading|anticon-loading/.test(cls)) return 'loading';
    return 'info';
  }
  function recordNotice(node) {
    // Chờ Angular vẽ xong nội dung
    setTimeout(() => {
      const t = text(node);
      if (!t) return;
      messages.push({ type: classifyNotice(node), text: t, at: Date.now() });
      if (messages.length > 200) messages.splice(0, messages.length - 200);
    }, 60);
  }
  function startMessageCapture() {
    const sel = C.SEL.messageNotice;
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.matches && n.matches(sel)) recordNotice(n);
          else if (n.querySelectorAll) n.querySelectorAll(sel).forEach(recordNotice);
        }
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  const messagesSince = (t) => messages.filter((m) => m.at >= t);

  // ---------- Chờ ----------
  /**
   * Chờ đến khi fn() trả về giá trị truthy. ctx.check() ném lỗi khi bị huỷ / mất đăng nhập.
   */
  async function waitFor(fn, { ctx, timeout, what = '', interval = 200 }) {
    const t0 = Date.now();
    for (;;) {
      ctx.check();
      let v = null;
      try { v = fn(); } catch (_) { v = null; }
      if (v) return v;
      const el = Date.now() - t0;
      if (el > timeout) throw new StepTimeout(`Quá ${Math.round(timeout / 1000)} giây chờ ${what}`);
      ctx.waiting(what, el);
      await sleep(interval);
    }
  }

  /**
   * "Đã tải xong" = (1) không còn biểu tượng đang tải, (2) nội dung giữ nguyên trong settleMs,
   * (3) ready() trả về truthy (phần tử cần dùng đã xuất hiện hoặc khung "Không có dữ liệu").
   */
  async function waitSettled({ ctx, busy, signature, ready, timeout, settleMs, what = '' }) {
    const t0 = Date.now();
    let last = null;
    let since = Date.now();
    for (;;) {
      ctx.check();
      let b = false;
      let sig = '';
      try { b = busy ? !!busy() : false; sig = b ? '\u0000busy' : String(signature()); } catch (_) { sig = '\u0000err'; b = true; }
      if (sig !== last) { last = sig; since = Date.now(); }
      if (!b && Date.now() - since >= settleMs) {
        let r = null;
        try { r = ready ? ready() : true; } catch (_) { r = null; }
        if (r) return r;
      }
      const el = Date.now() - t0;
      if (el > timeout) throw new StepTimeout(`Quá ${Math.round(timeout / 1000)} giây chờ ${what}`);
      ctx.waiting(what + (b ? ' (trang đang tải)' : ''), el);
      await sleep(150);
    }
  }

  Object.assign(C, {
    norm, key, same, sameHsct, sleep, nowIso, visible, text, setInputValue, click, outsideClick, findByText,
    startMessageCapture, messagesSince, waitFor, waitSettled,
    AbortErr, LoginLost, StepTimeout, Retry, NoMatch, ConfigError, StepFail, SubmitFail, Navigating,
  });
})();
