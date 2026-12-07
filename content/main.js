/* Khởi động addon trên trang: bắt thông báo, vẽ bảng điều khiển, chạy tiếp lô nếu cần. */
(() => {
  const C = globalThis.CSKV;
  if (!C || C.booted) return;
  C.booted = true;
  const { store, dom } = C;

  C.startMessageCapture();

  async function boot() {
    // Chờ body sẵn sàng
    for (let i = 0; i < 50 && !document.body; i++) await C.sleep(100);
    await C.panel.mount();

    const s = await store.get(['state', 'nav', 'runner']);
    if (s.state !== 'RUNNING' && s.state !== 'WAITING_USER') return;

    if (dom.isLoginPage()) {
      await store.set({ state: 'PAUSED', nav: null, notice: { level: 'warn', text: 'Mất đăng nhập. Hãy đăng nhập lại rồi bấm Tiếp tục – addon sẽ chạy lại HSCT đang dở.' } });
      return;
    }

    // Chính addon vừa chuyển về trang 1 → tự chạy tiếp
    if (s.nav && Date.now() - s.nav.at < 120000) {
      await store.set({ nav: null });
      C.engine.start();
      return;
    }

    // Có thể một tab khác đang chạy: chờ xem nhịp tim còn cập nhật không
    if (s.runner && s.runner.id !== C.engine.instanceId && Date.now() - s.runner.hb < 10000) {
      await C.sleep(10000);
      const r2 = await store.get1('runner');
      const st2 = await store.get1('state');
      if (r2 && r2.hb > s.runner.hb) return; // tab khác vẫn chạy → chỉ theo dõi
      if (st2 !== 'RUNNING' && st2 !== 'WAITING_USER') return;
    }

    // Trang bị tải lại giữa chừng (F5, lỗi mạng...) → tạm dừng, chờ cán bộ bấm Tiếp tục
    await store.set({
      state: 'PAUSED',
      runner: null,
      notice: { level: 'warn', text: 'Trang đã được tải lại khi lô đang chạy. Bấm Tiếp tục để chạy lại HSCT đang dở (addon sẽ tìm lại trước để không gửi trùng).' },
    });
  }

  boot().catch((e) => console.error('[CSKV] Khởi động lỗi', e));
})();
