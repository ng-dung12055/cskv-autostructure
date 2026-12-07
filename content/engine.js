/*
 * Máy trạng thái của lô và vòng lặp xử lý từng Số HSCT (bước 1–15, mục 5 tài liệu thiết kế).
 * Nguyên tắc: chỉ bỏ qua hộ khi hệ thống trả về trống thật (đã tìm 2 lần) hoặc cán bộ chủ động bỏ qua.
 * Trang chậm → chờ; hết số lần thử → tạm dừng cả lô, giữ nguyên HSCT đang dở.
 */
(() => {
  const C = (globalThis.CSKV = globalThis.CSKV || {});
  const { SEL, store, dom, sleep } = C;

  const E = {
    instanceId: Math.random().toString(36).slice(2) + Date.now().toString(36),
    running: false,
    abortKind: null, // 'stop' | 'skip'
    hbTimer: null,
    progressAt: 0,
    progressPending: null,
    progressTimer: null,
  };

  // ---------------- Cấu hình ----------------
  function makeCfg(config) {
    const w = config.wait || {};
    const num = (v, d) => (Number.isFinite(+v) && +v >= 0 ? +v : d);
    return {
      thonTdp: C.norm(config.thonTdp),
      loaiHinh: C.norm(config.loaiHinh),
      autoSubmit: !!config.autoSubmit,
      timeout: Math.max(5, num(w.stepTimeoutSec, 60)) * 1000,
      settle: Math.max(200, num(w.settleMs, 1500)),
      action: Math.max(100, num(w.actionDelayMs, 800)),
      stepRetries: Math.max(1, Math.floor(num(w.stepRetries, 3))),
      submitRetries: Math.max(1, Math.floor(num(w.submitRetries, 3))),
      between: num(w.betweenHouseholdsSec, 2) * 1000,
    };
  }

  // ---------------- Tiến độ (UI-09) ----------------
  function writeProgress(p, force) {
    E.progressPending = p;
    const flush = () => {
      E.progressTimer = null;
      E.progressAt = Date.now();
      store.set({ progress: E.progressPending });
    };
    if (force || Date.now() - E.progressAt > 500) {
      if (E.progressTimer) { clearTimeout(E.progressTimer); E.progressTimer = null; }
      flush();
    } else if (!E.progressTimer) {
      E.progressTimer = setTimeout(flush, 500);
    }
  }
  function progressText(ctx, extra, ms) {
    const head = `${ctx.idx + 1}/${ctx.total} – HSCT ${ctx.hsct}`;
    if (!ctx.step) return `${head}${extra ? ' – ' + extra : ''}`;
    const tries = ctx.attempt > 1 || ctx.retries ? ` (lần ${ctx.attempt}/${ctx.retries || ctx.cfg.stepRetries})` : '';
    const secs = ms && ms > 1500 ? ` – ${Math.round(ms / 1000)} giây` : '';
    return `${head} – Bước ${ctx.step}: ${C.STEP_NAMES[ctx.step] || ''}${extra ? ' – ' + extra : ''}${tries}${secs}`;
  }

  function makeCtx(cfg, hsct, idx, total) {
    const ctx = {
      cfg, hsct, idx, total, step: 0, attempt: 1, retries: 0,
      check() {
        if (E.abortKind) throw new C.AbortErr(E.abortKind);
        if (dom.isLoginPage()) throw new C.LoginLost();
      },
      waiting(what, ms) {
        writeProgress({ text: progressText(ctx, what ? 'đang chờ ' + what : '', ms), step: ctx.step, at: Date.now() });
      },
      say(msg, force) {
        writeProgress({ text: progressText(ctx, msg), step: ctx.step, at: Date.now() }, force);
      },
      setStep(n, attempt, retries) {
        ctx.step = n; ctx.attempt = attempt || 1; ctx.retries = retries || 0;
        ctx.say('', true);
      },
    };
    return ctx;
  }

  // Ctx dọn dẹp: không bị huỷ bởi Dừng/Bỏ qua
  function cleanupCtx(cfg) {
    return { cfg, check() { if (dom.isLoginPage()) throw new C.LoginLost(); }, waiting() {}, say() {}, setStep() {} };
  }
  async function safeCloseModal(cfg) {
    try {
      await dom.closeStructureModal(cleanupCtx(cfg));
    } catch (e) { console.warn('[CSKV] Không đóng được form:', e); }
  }

  // ---------------- Thực thi một bước có thử lại ----------------
  const PASS_THROUGH = ['AbortErr', 'LoginLost', 'ConfigError', 'SubmitFail', 'Navigating', 'StepFail'];
  const isPass = (e) => PASS_THROUGH.some((n) => e instanceof C[n]);

  async function runStep(ctx, n, fn, { retries, onRetry } = {}) {
    const R = retries || ctx.cfg.stepRetries;
    let noMatch = 0;
    let lastErr = null;
    for (let a = 1; a <= R; a++) {
      ctx.setStep(n, a, R);
      try {
        return await fn(a);
      } catch (e) {
        if (isPass(e)) throw e;
        if (!(e instanceof C.StepTimeout || e instanceof C.Retry || e instanceof C.NoMatch)) console.warn('[CSKV] Lỗi bước', n, e);
        lastErr = e;
        if (e instanceof C.NoMatch) noMatch++;
        ctx.say(`chưa đạt: ${e.message}${a < R ? ' → thử lại' : ''}`, true);
        if (onRetry && a < R) {
          try { await onRetry(e); } catch (e2) { if (isPass(e2)) throw e2; }
        }
        await sleep(ctx.cfg.action);
      }
    }
    if (noMatch === R) throw new C.ConfigError(lastErr.message);
    throw new C.StepFail(n, lastErr ? lastErr.message : 'không rõ nguyên nhân');
  }

  // ---------------- Bước 1: trang 1 & đăng nhập ----------------
  async function navigateToPage1() {
    const hist = ((await store.get1('navHistory')) || []).filter((t) => Date.now() - t < 180000);
    if (hist.length >= 3) {
      await store.set({ navHistory: [] });
      throw new C.StepFail(1, 'Đã mở lại trang 1 ba lần trong 3 phút nhưng hệ thống không ở lại trang này (kiểm tra quyền truy cập / đường dẫn)');
    }
    hist.push(Date.now());
    await store.set({ nav: { at: Date.now() }, navHistory: hist });
    location.assign(SEL.PAGE1_URL);
    throw new C.Navigating();
  }

  async function step1(ctx) {
    await runStep(ctx, 1, async () => {
      if (dom.isLoginPage()) throw new C.LoginLost();
      if (!dom.onPage1()) await navigateToPage1();
      await C.waitFor(() => dom.hsctInput(), { ctx, timeout: ctx.cfg.timeout, what: 'ô Số HSCT hiện ra' });
    });
  }

  // ---------------- Bước 2: tab "Công dân đến" ----------------
  async function step2(ctx) {
    await runStep(ctx, 2, async () => {
      const tab = await C.waitFor(() => dom.arrivalTab(), { ctx, timeout: ctx.cfg.timeout, what: 'tab "Công dân đến"' });
      if (tab.getAttribute('aria-selected') !== 'true') {
        C.click(tab);
        await sleep(ctx.cfg.action);
        await C.waitFor(() => dom.arrivalTab()?.getAttribute('aria-selected') === 'true',
          { ctx, timeout: ctx.cfg.timeout, what: 'tab "Công dân đến" được chọn' });
      }
      await dom.waitTableLoaded(ctx);
    });
  }

  // ---------------- Bước 3–5: điền HSCT, tìm, đọc bảng ----------------
  async function searchOnce(ctx) {
    const { hsct, cfg } = ctx;
    // Bước 3
    ctx.setStep(3, ctx.attempt, ctx.retries);
    const input = await C.waitFor(() => dom.hsctInput(), { ctx, timeout: cfg.timeout, what: 'ô Số HSCT' });
    if (input.value !== hsct) {
      C.setInputValue(input, '');
      C.setInputValue(input, hsct);
      await sleep(cfg.action);
      if (dom.hsctInput()?.value !== hsct) throw new C.Retry('Ô Số HSCT chưa nhận giá trị');
    }
    // Bước 4
    ctx.setStep(4, ctx.attempt, ctx.retries);
    const btn = await C.waitFor(() => dom.searchButton(), { ctx, timeout: cfg.timeout, what: 'nút Tìm kiếm' });
    C.click(btn);
    await sleep(cfg.action);
    const res = await dom.waitTableLoaded(ctx, 'kết quả tìm kiếm tải xong');
    // Bước 5
    ctx.setStep(5, ctx.attempt, ctx.retries);
    if (res.empty || !res.rows.length) return { empty: true, rows: [] };
    const rows = res.rows.filter((r) => C.sameHsct(r.hsct, hsct));
    if (!rows.length) throw new C.Retry(`Bảng đang hiện HSCT khác (${res.rows[0].hsct}) – tìm lại`);
    return { empty: false, rows };
  }

  /** Tìm HSCT; bảng trống thì tìm lại lần 2 mới kết luận trống. */
  async function searchHousehold(ctx) {
    let r = await runStep(ctx, 4, () => searchOnce(ctx));
    if (r.empty) {
      ctx.say('không thấy kết quả – tìm lại lần 2 để chắc chắn', true);
      await sleep(ctx.cfg.settle);
      r = await runStep(ctx, 4, () => searchOnce(ctx));
    }
    return r;
  }

  async function getCurrent() { return store.get1('current'); }
  async function patchCurrent(patch) {
    const cur = await getCurrent();
    const next = { ...(cur || {}), ...patch };
    await store.set({ current: next });
    return next;
  }

  /** Sau khi gửi mà không bắt được thông báo: tìm lại để xác nhận. */
  async function verifySubmittedBySearch(ctx) {
    await step2(ctx);
    const r = await searchHousehold(ctx);
    if (r.empty) return { ok: true, why: 'tìm lại không còn ở "Chưa cấu trúc"' };
    if (!r.rows.some(dom.isActionable)) {
      const st = r.rows.map((x) => x.approval || x.state).find(Boolean) || '';
      return { ok: true, why: `Tình trạng duyệt: ${st}` };
    }
    return { ok: false };
  }

  // ---------------- Bước 6: mở form ----------------
  async function step6(ctx) {
    await runStep(ctx, 6, async (a) => {
      if (dom.structureModal()) await dom.closeStructureModal(ctx);
      let row = dom.readTable(dom.tableEl()).rows.find((r) => C.sameHsct(r.hsct, ctx.hsct) && dom.isActionable(r) && r.iconLink);
      if (!row && a > 1) {
        const s = await searchOnce(ctx);
        row = s.rows.find((r) => dom.isActionable(r) && r.iconLink);
        ctx.setStep(6, a, ctx.cfg.stepRetries);
      }
      if (!row) throw new C.Retry('Không thấy nút cấu trúc của HSCT trong bảng');
      C.click(row.iconLink);
      await sleep(ctx.cfg.action);
      await C.waitFor(() => dom.structureModal(), { ctx, timeout: ctx.cfg.timeout, what: 'form cấu trúc mở ra' });
      await dom.waitModalReady(ctx);
    }, {
      onRetry: async () => { if (dom.structureModal()) await dom.closeStructureModal(ctx); },
    });
  }

  // ---------------- Bước 7–13: điền & đối chiếu ----------------
  async function fillForm(ctx) {
    const { cfg } = ctx;
    const closeDd = () => dom.closeDropdowns(ctx);
    for (let round = 1; round <= cfg.stepRetries; round++) {
      await runStep(ctx, 7, () => dom.ensureChecked(ctx, dom.applyAllLabel, 'Áp dụng cho tất cả các nhân khẩu còn lại trong hộ'));
      await runStep(ctx, 8, () => dom.chooseSingle(ctx, () => dom.permField(SEL.fLocal), cfg.thonTdp, 'select', 'Địa bàn dưới cấp xã'), { onRetry: closeDd });
      await runStep(ctx, 9, () => dom.chooseSingle(ctx, () => dom.permField(SEL.fResidenceType), cfg.loaiHinh, 'tree', 'Loại hình nơi cư trú'), { onRetry: closeDd });
      await runStep(ctx, 10, () => dom.chooseSingle(ctx, () => dom.permField(SEL.fOwnership), SEL.FIXED_OWNERSHIP, 'select', 'Tính chất sở hữu'), { onRetry: closeDd });
      await runStep(ctx, 11, () => dom.chooseMultiExact(ctx, () => dom.permField(SEL.fPurpose), SEL.FIXED_PURPOSE, 'Mục đích sử dụng'), { onRetry: closeDd });
      await runStep(ctx, 12, async () => {
        await dom.ensureChecked(ctx, dom.sameAsPermLabel, 'Giống nơi thường trú');
        // Kiểm tra mềm: khối Nơi ở hiện nay mang giá trị như thường trú
        const t0 = Date.now();
        while (Date.now() - t0 < Math.max(2 * cfg.settle, 3000)) {
          ctx.check();
          if (C.same(dom.displayValue(dom.curField(SEL.fLocal)), cfg.thonTdp)) break;
          ctx.waiting('khối "Nơi ở hiện nay" sao chép giá trị', Date.now() - t0);
          await sleep(200);
        }
      });
      // Bước 13
      ctx.setStep(13, round, cfg.stepRetries);
      await sleep(cfg.settle);
      ctx.check();
      const diff = dom.verifyForm(cfg);
      if (!diff.length) return;
      ctx.say(`đối chiếu chưa khớp: ${diff.join('; ')} → làm lại từ bước 7`, true);
      if (!dom.structureModal()) throw new C.StepFail(13, 'Form cấu trúc bị đóng trong lúc điền');
      if (round === cfg.stepRetries) throw new C.StepFail(13, 'Đối chiếu không khớp: ' + diff.join('; '));
      await sleep(cfg.action);
    }
  }

  // ---------------- Bước 14: gửi phê duyệt ----------------
  async function watchSubmit(ctx, t0, auto) {
    const { cfg } = ctx;
    const errors = [];
    let lastErrAt = 0;
    const addErr = (t, at) => {
      if (!t) return;
      lastErrAt = Math.max(lastErrAt, at || Date.now());
      if (!errors.includes(t)) errors.push(t);
    };
    let successAt = null;
    let goneSince = null;
    let formErrSince = null;
    let userClickedAt = auto ? t0 : null;

    // Chế độ chờ cán bộ: ghi nhận thời điểm cán bộ bấm nút gửi
    let detach = () => {};
    if (!auto) {
      const onClick = (ev) => {
        const b = ev.target && ev.target.closest && ev.target.closest('button');
        if (b && C.text(b).includes(SEL.submitButtonText) && b.closest(SEL.structureRoot)) {
          userClickedAt = Date.now();
          patchCurrent({ submitClicked: true });
        }
      };
      document.addEventListener('click', onClick, true);
      detach = () => document.removeEventListener('click', onClick, true);
    }

    try {
      for (;;) {
        ctx.check();
        const since = userClickedAt || t0;
        if (auto) {
          for (const d of dom.handleDialogs({ accept: true })) if (d.kind === 'alert') addErr(d.text, Date.now());
        }
        for (const m of C.messagesSince(since)) {
          if (m.type === 'success') successAt = Math.max(successAt || 0, m.at);
          else if (m.type === 'error' || m.type === 'warning') addErr(m.text, m.at);
        }
        // Thành công SAU lỗi gần nhất (cán bộ đã sửa và gửi lại) thì vẫn tính là thành công
        const successWins = successAt && successAt > lastErrAt;
        const wrap = dom.structureModal();
        if (!wrap) goneSince = goneSince || Date.now(); else goneSince = null;

        if (goneSince && Date.now() - goneSince > 700) {
          if (successWins) return { ok: true, why: 'Có thông báo thành công' };
          if (errors.length) throw new C.SubmitFail(errors.join(' | '));
          return { ok: null }; // không rõ → tìm lại
        }
        if (wrap && successWins && Date.now() - successAt > 5000) {
          await safeCloseModal(cfg);
          return { ok: true, why: 'Có thông báo thành công' };
        }
        if (auto && wrap) {
          const busy = !!wrap.querySelector('.ant-btn-loading, ' + SEL.modalBusy);
          if (errors.length && !successWins && !busy) { await sleep(500); throw new C.SubmitFail(errors.join(' | ')); }
          const fe = dom.formErrors(wrap);
          if (fe.length && !busy) {
            formErrSince = formErrSince || Date.now();
            if (Date.now() - formErrSince > cfg.settle) throw new C.SubmitFail('Form báo lỗi: ' + fe.join('; '));
          } else formErrSince = null;
          const limit = cfg.timeout * (busy ? 3 : 1);
          if (Date.now() - t0 > limit) throw new C.SubmitFail(`Không thấy phản hồi sau ${Math.round(limit / 1000)} giây`);
        }
        ctx.waiting(auto ? 'hệ thống phản hồi sau khi gửi'
          : (userClickedAt ? 'hệ thống phản hồi sau khi cán bộ gửi' : 'cán bộ bấm "Ghi và gửi phê duyệt" trên form'), Date.now() - t0);
        await sleep(200);
      }
    } finally {
      detach();
    }
  }

  async function step14(ctx) {
    const { cfg } = ctx;
    ctx.setStep(14, 1, 1);
    let out;
    if (cfg.autoSubmit) {
      const wrap = dom.structureModal();
      if (!wrap) throw new C.StepFail(14, 'Form cấu trúc đã đóng trước khi gửi');
      const btn = await C.waitFor(() => {
        const b = dom.findButton(dom.structureModal() || document.createElement('div'), SEL.submitButtonText);
        return b && !b.disabled ? b : null;
      }, { ctx, timeout: cfg.timeout, what: 'nút "Ghi và gửi phê duyệt"' });
      await patchCurrent({ submitClicked: true });
      const t0 = Date.now();
      C.click(btn);
      await sleep(cfg.action);
      out = await watchSubmit(ctx, t0, true);
    } else {
      await store.set({ state: 'WAITING_USER' });
      ctx.say('Chờ cán bộ kiểm tra form và bấm "Ghi và gửi phê duyệt"', true);
      try {
        out = await watchSubmit(ctx, Date.now(), false);
      } finally {
        const st = await store.get1('state');
        if (st === 'WAITING_USER') await store.set({ state: 'RUNNING' });
      }
    }
    if (out.ok) return out.why;
    ctx.say('không bắt được thông báo – tìm lại HSCT để xác nhận', true);
    const v = await verifySubmittedBySearch(ctx);
    if (v.ok) return 'Xác nhận bằng tìm lại: ' + v.why;
    throw new C.SubmitFail('Tìm lại vẫn là "Chưa cấu trúc"');
  }

  // ---------------- Xử lý một HSCT ----------------
  async function processOne(ctx) {
    const cur = await getCurrent();
    if (dom.structureModal()) await runStep(ctx, 6, () => dom.closeStructureModal(ctx));
    await step1(ctx);
    await step2(ctx);
    const found = await searchHousehold(ctx);
    if (found.empty) {
      if (cur && cur.submitClicked) return { result: 'OK', reason: 'Đã gửi phê duyệt (tìm lại không còn ở "Chưa cấu trúc")' };
      return { result: 'SKIP', reason: 'Không có trong "Chưa cấu trúc" ở tab Công dân đến (đã tìm 2 lần)' };
    }
    const actionable = found.rows.filter(dom.isActionable);
    if (!actionable.length) {
      const st = found.rows.map((x) => x.approval || x.state).find(Boolean) || '';
      if (cur && cur.submitClicked) return { result: 'OK', reason: `Đã gửi phê duyệt (Tình trạng duyệt: ${st})` };
      return { result: 'SKIP', reason: `Đã gửi phê duyệt / đã cấu trúc trước đó (${st})` };
    }
    if (!actionable.some((r) => r.iconLink)) return { result: 'SKIP', reason: 'Không có quyền cấu trúc (không có nút cấu trúc ở cột Thao tác)' };

    await step6(ctx);
    await fillForm(ctx);
    const why = await step14(ctx);
    ctx.setStep(15, 1, 0);
    return { result: 'OK', reason: why || '' };
  }

  // ---------------- Vòng lặp lô ----------------
  async function setState(state, notice) {
    const patch = { state };
    if (notice !== undefined) patch.notice = notice;
    await store.set(patch);
  }

  async function logResult(idx, hsct, result, reason) {
    await store.appendLog({ stt: idx + 1, hsct, result, reason: reason || '', at: C.nowIso() });
  }
  async function advance(idx) {
    await store.set({ cursor: idx + 1, current: null });
  }

  function startHeartbeat() {
    const beat = () => store.set({ runner: { id: E.instanceId, hb: Date.now() } });
    beat();
    E.hbTimer = setInterval(beat, 3000);
  }
  function stopHeartbeat() {
    if (E.hbTimer) clearInterval(E.hbTimer);
    E.hbTimer = null;
  }

  async function sleepAbortable(ms) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (E.abortKind === 'stop') return;
      await sleep(Math.min(200, ms));
    }
  }

  async function runLoop() {
    if (E.running) return;
    E.running = true;
    E.abortKind = null;
    const startedAt = Date.now();
    startHeartbeat();
    await store.set({ state: 'RUNNING', notice: null, pauseRequested: false });
    try {
      for (;;) {
        const s = await store.get(['config', 'queue', 'cursor', 'current', 'pauseRequested']);
        const cfg = makeCfg(s.config);
        if (s.cursor >= s.queue.length) {
          await setState('DONE', { level: 'info', text: 'Đã chạy hết danh sách. Xem nhật ký và xuất file để đối chiếu.' });
          writeProgress({ text: `Hoàn tất ${s.queue.length}/${s.queue.length}`, step: 0, at: Date.now() }, true);
          break;
        }
        if (s.pauseRequested) {
          await store.set({ pauseRequested: false });
          await setState('PAUSED', { level: 'info', text: `Đã tạm dừng trước HSCT ${s.queue[s.cursor]} (dòng ${s.cursor + 1}). Bấm Tiếp tục để chạy tiếp.` });
          break;
        }
        const idx = s.cursor;
        const hsct = s.queue[idx];
        const current = s.current && s.current.hsct === hsct ? s.current : { hsct, submitAttempt: 0, submitClicked: false };
        await store.set({ current, state: 'RUNNING' });
        const ctx = makeCtx(cfg, hsct, idx, s.queue.length);
        ctx.say('bắt đầu', true);
        try {
          const res = await processOne(ctx);
          await logResult(idx, hsct, res.result, res.reason);
          await advance(idx);
          E.abortKind = E.abortKind === 'stop' ? 'stop' : null;
          if (E.abortKind === 'stop') throw new C.AbortErr('stop');
          ctx.step = 0;
          ctx.say(`xong (${res.result}) – nghỉ ${cfg.between / 1000} giây trước hộ sau`, true);
          await sleepAbortable(cfg.between);
          if (E.abortKind === 'stop') throw new C.AbortErr('stop');
        } catch (e) {
          if (e instanceof C.AbortErr) {
            if (e.kind === 'skip') {
              E.abortKind = null;
              await safeCloseModal(cfg);
              await logResult(idx, hsct, 'USER_SKIP', 'Cán bộ bỏ qua');
              await advance(idx);
              continue;
            }
            E.abortKind = null;
            await safeCloseModal(cfg);
            const c2 = await store.get1('cursor');
            await setState('IDLE', { level: 'info', text: `Đã dừng hẳn ở dòng ${c2 + 1}. Bấm Bắt đầu để chạy tiếp hoặc chạy lại từ đầu.` });
            break;
          }
          if (e instanceof C.Navigating) {
            // Trang sẽ tải lại; main.js tự chạy tiếp sau khi tải xong
            return;
          }
          if (e instanceof C.LoginLost) {
            await setState('PAUSED', { level: 'warn', text: 'Mất đăng nhập. Hãy đăng nhập lại rồi bấm Tiếp tục – addon sẽ chạy lại HSCT đang dở.' });
            break;
          }
          if (e instanceof C.ConfigError) {
            await safeCloseModal(cfg);
            await logResult(idx, hsct, 'NOTE', 'Dừng lô do lỗi cấu hình: ' + e.message);
            await setState('HALTED', { level: 'error', text: `Lỗi cấu hình: ${e.message}. Sửa Thôn/TDP hoặc Loại hình rồi bấm Tiếp tục.` });
            break;
          }
          if (e instanceof C.SubmitFail) {
            await safeCloseModal(cfg);
            const cur = await patchCurrent({ submitAttempt: ((await getCurrent())?.submitAttempt || 0) + 1 });
            await logResult(idx, hsct, 'SUBMIT_FAIL', 'Gửi phê duyệt không thành công: ' + e.message);
            if (cur.submitAttempt >= cfg.submitRetries) {
              await setState('PAUSED', {
                level: 'error', code: 'submitExhausted',
                text: `HSCT ${hsct} gửi phê duyệt không thành công ${cur.submitAttempt} lần (lỗi gần nhất: ${e.message}). Bấm Thử lại hoặc Bỏ qua hộ này.`,
              });
              break;
            }
            ctx.step = 0;
            ctx.say(`gửi không thành công (lần ${cur.submitAttempt}/${cfg.submitRetries}) – chạy lại chính HSCT này`, true);
            await sleepAbortable(cfg.between);
            continue;
          }
          if (e instanceof C.StepFail) {
            await safeCloseModal(cfg);
            const msg = `Tạm dừng ở bước ${e.step} (${C.STEP_NAMES[e.step] || ''}) do trang không phản hồi đúng: ${e.message}`;
            await logResult(idx, hsct, 'NOTE', msg);
            await setState('PAUSED', { level: 'warn', text: msg + '. Bấm Tiếp tục để chạy lại HSCT này, hoặc Bỏ qua hộ này.' });
            break;
          }
          console.error('[CSKV] Lỗi không mong muốn', e);
          await safeCloseModal(cfg);
          await setState('PAUSED', { level: 'error', text: 'Lỗi không mong muốn: ' + (e && e.message) + '. Bấm Tiếp tục để thử lại.' });
          break;
        }
      }
    } finally {
      E.running = false;
      stopHeartbeat();
      const stats = await store.get1('stats');
      stats.activeMs = (stats.activeMs || 0) + (Date.now() - startedAt);
      stats.lastEndAt = Date.now();
      await store.set({ stats, runner: null });
    }
  }

  // ---------------- Lệnh từ bảng điều khiển ----------------
  C.store.onChanged((changes, area) => {
    if (area !== 'local' || !changes.ctl || !E.running) return;
    const ctl = changes.ctl.newValue;
    if (!ctl || Date.now() - (ctl.at || 0) > 15000) return;
    if (ctl.type === 'stop') E.abortKind = 'stop';
    if (ctl.type === 'skip') {
      getCurrent().then((cur) => { if (cur && cur.hsct === ctl.hsct) E.abortKind = 'skip'; });
    }
  });

  async function start({ resetSubmitAttempts = false } = {}) {
    if (E.running) return;
    const stats = await store.get1('stats');
    if (!stats.firstStartAt) { stats.firstStartAt = Date.now(); await store.set({ stats }); }
    if (resetSubmitAttempts) {
      const cur = await getCurrent();
      if (cur) await store.set({ current: { ...cur, submitAttempt: 0 } });
    }
    runLoop();
  }

  C.engine = {
    start,
    isRunning: () => E.running,
    instanceId: E.instanceId,
    makeCfg,
  };
})();
