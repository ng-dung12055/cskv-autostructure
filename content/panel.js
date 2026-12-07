/* Bảng điều khiển nổi ở góc phải trang (Shadow DOM – không ảnh hưởng CSS của hệ thống). */
(() => {
  const C = (globalThis.CSKV = globalThis.CSKV || {});
  const { store } = C;

  const STATE_LABEL = {
    IDLE: 'Chưa chạy',
    READY: 'Sẵn sàng',
    RUNNING: 'Đang chạy',
    WAITING_USER: 'Chờ cán bộ gửi',
    PAUSED: 'Tạm dừng',
    HALTED: 'Dừng do lỗi cấu hình',
    DONE: 'Hoàn tất',
    REMOTE: 'Đang chạy ở tab khác',
  };

  const CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: "Segoe UI", Roboto, Arial, sans-serif; }
  .panel { position: fixed; top: 64px; right: 12px; width: 380px; max-height: calc(100vh - 80px);
    display: flex; flex-direction: column; background: #fff; color: #1f2329; font-size: 13px; line-height: 1.4;
    border: 1px solid #c9d3e0; border-radius: 8px; box-shadow: 0 6px 24px rgba(15,35,70,.22); z-index: 2147483000; overflow: hidden; }
  .hdr { display: flex; align-items: center; gap: 8px; padding: 8px 10px; background: #1565c0; color: #fff; cursor: move; user-select: none; }
  .hdr .t { font-weight: 600; flex: 1; font-size: 13px; }
  .badge { font-size: 11px; padding: 2px 7px; border-radius: 10px; background: rgba(255,255,255,.2); white-space: nowrap; }
  .badge.RUNNING, .badge.REMOTE { background: #2e7d32; } .badge.WAITING_USER { background: #ef6c00; }
  .badge.PAUSED { background: #f9a825; color: #222; } .badge.HALTED { background: #c62828; } .badge.DONE { background: #00695c; }
  .hdr button { background: transparent; color: #fff; border: 0; font-size: 16px; cursor: pointer; padding: 0 4px; line-height: 1; }
  .body { padding: 10px; overflow-y: auto; display: flex; flex-direction: column; gap: 9px; }
  .collapsed .body { display: none; }
  label.f { display: block; font-weight: 600; margin-bottom: 3px; color: #33415c; }
  .req { color: #c62828; }
  input[type=text], input[type=number], select { width: 100%; padding: 5px 7px; border: 1px solid #b8c2d0; border-radius: 4px; font-size: 13px; background: #fff; color: #1f2329; }
  input:disabled, select:disabled { background: #f2f4f7; color: #6b7280; }
  input.invalid { border-color: #c62828; }
  .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .btn { padding: 6px 11px; border-radius: 4px; border: 1px solid #b8c2d0; background: #fff; cursor: pointer; font-size: 13px; color: #1f2329; }
  .btn:hover:not(:disabled) { border-color: #1565c0; color: #1565c0; }
  .btn:disabled { opacity: .45; cursor: not-allowed; }
  .btn.primary { background: #1565c0; color: #fff; border-color: #1565c0; }
  .btn.primary:hover:not(:disabled) { background: #0d47a1; color: #fff; }
  .btn.warn { background: #fff8e1; border-color: #f9a825; }
  .btn.danger { background: #fff; border-color: #c62828; color: #c62828; }
  .btn.small { padding: 3px 8px; font-size: 12px; }
  .muted { color: #6b7280; font-size: 12px; }
  .fixed { background: #f5f7fa; border-radius: 4px; padding: 6px 8px; font-size: 12px; color: #4b5563; }
  .chk { display: flex; gap: 6px; align-items: flex-start; cursor: pointer; }
  .chk input { margin-top: 2px; }
  details { border: 1px solid #e3e8ef; border-radius: 4px; padding: 4px 8px; }
  summary { cursor: pointer; font-weight: 600; color: #33415c; padding: 2px 0; }
  .grid { display: grid; grid-template-columns: 1fr 90px; gap: 5px 8px; align-items: center; margin-top: 6px; font-size: 12px; }
  .notice { padding: 7px 9px; border-radius: 4px; font-size: 12.5px; white-space: pre-wrap; }
  .notice.info { background: #e8f1fd; border: 1px solid #b6d2f8; }
  .notice.warn { background: #fff8e1; border: 1px solid #ffe08a; }
  .notice.error { background: #fdecea; border: 1px solid #f5b4ae; color: #8a1c13; }
  .warnbox { background: #fff8e1; border: 1px solid #ffe08a; border-radius: 4px; padding: 6px 8px; font-size: 12px; max-height: 110px; overflow: auto; }
  .bar { height: 8px; background: #e3e8ef; border-radius: 4px; overflow: hidden; }
  .bar > div { height: 100%; background: #2e7d32; width: 0; transition: width .3s; }
  .prog { font-size: 12px; color: #1f2329; background: #f5f7fa; padding: 6px 8px; border-radius: 4px; min-height: 30px; word-break: break-word; }
  .stats { display: flex; gap: 10px; flex-wrap: wrap; font-size: 12px; }
  .stats b { font-weight: 700; }
  .log { max-height: 210px; overflow: auto; border: 1px solid #e3e8ef; border-radius: 4px; }
  table { border-collapse: collapse; width: 100%; font-size: 11.5px; }
  th, td { padding: 3px 5px; border-bottom: 1px solid #eef1f5; text-align: left; vertical-align: top; }
  th { position: sticky; top: 0; background: #f5f7fa; font-weight: 600; }
  .r-OK { color: #2e7d32; font-weight: 600; } .r-SKIP { color: #6b7280; font-weight: 600; }
  .r-SUBMIT_FAIL { color: #c62828; font-weight: 600; } .r-USER_SKIP { color: #ef6c00; font-weight: 600; } .r-NOTE { color: #1565c0; }
  .hidden { display: none !important; }
  .sep { border-top: 1px solid #eef1f5; }
  `;

  const HTML = `
  <div class="panel" id="panel">
    <div class="hdr" id="hdr">
      <span class="t">CSKV · Tự động cấu trúc dữ liệu</span>
      <span class="badge" id="badge">…</span>
      <button id="btnCollapse" title="Thu gọn / mở rộng">–</button>
    </div>
    <div class="body">
      <div>
        <label class="f">Danh sách Số HSCT <span class="req">*</span></label>
        <div class="row">
          <button class="btn" id="btnFile">📂 Tải danh sách lên</button>
          <input type="file" id="file" accept=".xlsx,.xls,.csv,.txt" class="hidden">
        </div>
        <div class="muted" id="fileInfo" style="margin-top:4px">Chưa có danh sách (.xlsx, .xls, .csv, .txt)</div>
        <div class="warnbox hidden" id="fileWarn" style="margin-top:4px"></div>
      </div>
      <div>
        <label class="f" for="thon">Thôn/TDP <span class="req">*</span></label>
        <input type="text" id="thon" placeholder='Đúng tên trong "Địa bàn dưới cấp xã", VD: KHU 5'>
      </div>
      <div>
        <label class="f" for="loai">Loại hình nơi cư trú <span class="req">*</span></label>
        <select id="loai"></select>
      </div>
      <div class="fixed">Cố định: Tính chất sở hữu = <b>Chính chủ</b> · Mục đích sử dụng = <b>Để ở</b> ·
        ☑ Áp dụng cho tất cả nhân khẩu còn lại trong hộ · ☑ Giống nơi thường trú</div>
      <label class="chk"><input type="checkbox" id="auto"><span><b>Ghi và gửi phê duyệt tự động</b><br>
        <span class="muted">Không tích: addon điền xong sẽ chờ cán bộ tự bấm gửi, thấy gửi xong thì chạy tiếp hộ sau.</span></span></label>
      <details id="waitBox">
        <summary>Tham số chờ (cho trang tải chậm)</summary>
        <div class="grid">
          <span>Chờ tối đa mỗi bước (giây)</span><input type="number" min="5" step="5" data-w="stepTimeoutSec">
          <span>Thời gian ổn định (ms)</span><input type="number" min="200" step="100" data-w="settleMs">
          <span>Nghỉ sau mỗi thao tác (ms)</span><input type="number" min="100" step="100" data-w="actionDelayMs">
          <span>Số lần thử lại một bước</span><input type="number" min="1" max="20" step="1" data-w="stepRetries">
          <span>Số lần gửi lại một HSCT</span><input type="number" min="1" max="20" step="1" data-w="submitRetries">
          <span>Nghỉ giữa hai hộ (giây)</span><input type="number" min="0" step="0.5" data-w="betweenHouseholdsSec">
        </div>
        <div class="row" style="margin-top:6px"><button class="btn small" id="btnWaitReset">Khôi phục mặc định</button></div>
      </details>
      <div class="row">
        <button class="btn primary" id="btnStart">▶ Bắt đầu</button>
        <button class="btn primary hidden" id="btnResume">▶ Tiếp tục</button>
        <button class="btn warn hidden" id="btnPause">⏸ Tạm dừng</button>
        <button class="btn hidden" id="btnSkip">⏭ Bỏ qua hộ này</button>
        <button class="btn danger hidden" id="btnStop">■ Dừng hẳn</button>
      </div>
      <div class="notice hidden" id="notice"></div>
      <div>
        <div class="bar"><div id="barFill"></div></div>
        <div class="prog" id="prog" style="margin-top:5px">—</div>
      </div>
      <div class="stats" id="stats"></div>
      <div class="sep"></div>
      <div class="row" style="justify-content:space-between">
        <b>Nhật ký</b>
        <span class="row"><button class="btn small" id="btnCsv">⬇ Xuất .csv</button><button class="btn small" id="btnXlsx">⬇ Xuất .xlsx</button></span>
      </div>
      <div class="log"><table><thead><tr><th>STT</th><th>Số HSCT</th><th>Kết quả</th><th>Lý do</th><th>Giờ</th></tr></thead><tbody id="logBody"></tbody></table></div>
    </div>
  </div>`;

  let root = null;
  let host = null;
  const $ = (id) => root.getElementById(id);
  let snap = null;
  let lastLogKey = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // --------- Trạng thái hiển thị ---------
  function effectiveState(s) {
    const local = C.engine.isRunning();
    if (s.state === 'RUNNING' || s.state === 'WAITING_USER') {
      if (local) return s.state;
      const r = s.runner;
      if (r && r.id !== C.engine.instanceId && Date.now() - r.hb < 12000) return 'REMOTE';
      if (s.nav && Date.now() - s.nav.at < 120000) return s.state; // đang tải lại trang 1
      return 'PAUSED';
    }
    if (s.state === 'IDLE') return inputsValid(s) ? 'READY' : 'IDLE';
    return s.state;
  }
  function inputsValid(s) {
    return s.queue.length > 0 && C.norm(s.config.thonTdp) && C.RESIDENCE_TYPES.includes(s.config.loaiHinh);
  }

  // --------- Vẽ ---------
  function render(s) {
    snap = s;
    const st = effectiveState(s);
    const editable = !['RUNNING', 'WAITING_USER', 'REMOTE'].includes(st);
    $('badge').textContent = STATE_LABEL[st] || st;
    $('badge').className = 'badge ' + st;
    $('panel').classList.toggle('collapsed', !!s.ui.collapsed);
    $('btnCollapse').textContent = s.ui.collapsed ? '+' : '–';

    // File
    const m = s.queueMeta;
    if (m) {
      $('fileInfo').textContent = `${m.fileName} – ${m.total} Số HSCT` +
        (m.headerFound ? ` (cột ${m.column}, có tiêu đề)` : ' (không thấy tiêu đề "HSCT" → lấy cột đầu tiên)') +
        (m.duplicates ? ` · bỏ ${m.duplicates} dòng trùng` : '');
      if (m.invalid && m.invalid.length) {
        $('fileWarn').classList.remove('hidden');
        $('fileWarn').innerHTML = `<b>⚠ ${m.invalid.length} Số HSCT sai định dạng xxxxx-xxxxxx</b> (vẫn giữ trong danh sách, hãy kiểm tra trước khi chạy):<br>` +
          m.invalid.slice(0, 50).map((x) => `dòng ${x.row}: <code>${esc(x.value)}</code>`).join('<br>') +
          (m.invalid.length > 50 ? `<br>… và ${m.invalid.length - 50} dòng khác` : '');
      } else $('fileWarn').classList.add('hidden');
    } else {
      $('fileInfo').textContent = 'Chưa có danh sách (.xlsx, .xls, .csv, .txt)';
      $('fileWarn').classList.add('hidden');
    }
    $('btnFile').disabled = !editable;

    // Cấu hình (không ghi đè ô đang gõ)
    const thon = $('thon');
    if (root.activeElement !== thon) thon.value = s.config.thonTdp || '';
    thon.disabled = !editable;
    thon.classList.toggle('invalid', !C.norm(s.config.thonTdp));
    const loai = $('loai');
    if (root.activeElement !== loai) loai.value = s.config.loaiHinh;
    loai.disabled = !editable;
    $('auto').checked = !!s.config.autoSubmit;
    $('auto').disabled = !editable;
    for (const inp of root.querySelectorAll('[data-w]')) {
      if (root.activeElement !== inp) inp.value = s.config.wait[inp.dataset.w];
      inp.disabled = !editable;
    }
    $('btnWaitReset').disabled = !editable;
    if (s.ui.waitOpen !== undefined && $('waitBox').open !== !!s.ui.waitOpen) $('waitBox').open = !!s.ui.waitOpen;

    // Nút
    const show = (id, on) => $(id).classList.toggle('hidden', !on);
    const isPaused = st === 'PAUSED' || st === 'HALTED';
    show('btnStart', st === 'IDLE' || st === 'READY' || st === 'DONE');
    $('btnStart').disabled = !inputsValid(s);
    show('btnResume', isPaused);
    $('btnResume').textContent = s.notice && s.notice.code === 'submitExhausted' ? '↻ Thử lại' : '▶ Tiếp tục';
    $('btnResume').disabled = !inputsValid(s);
    show('btnPause', st === 'RUNNING' || st === 'WAITING_USER' || st === 'REMOTE');
    $('btnPause').disabled = !!s.pauseRequested;
    $('btnPause').textContent = s.pauseRequested ? '⏸ Sẽ dừng sau hộ này' : '⏸ Tạm dừng';
    show('btnSkip', st === 'WAITING_USER' || st === 'PAUSED' || (st === 'REMOTE' && s.state === 'WAITING_USER'));
    show('btnStop', ['RUNNING', 'WAITING_USER', 'REMOTE', 'PAUSED', 'HALTED'].includes(st));

    // Thông báo
    let notice = s.notice;
    if (st === 'PAUSED' && (s.state === 'RUNNING' || s.state === 'WAITING_USER') && !C.engine.isRunning()) {
      notice = { level: 'warn', text: 'Trang đã tải lại hoặc tab đang chạy đã đóng. Bấm Tiếp tục để chạy lại HSCT đang dở (addon sẽ kiểm tra để không gửi trùng).' };
    }
    if (st === 'REMOTE') notice = { level: 'info', text: 'Lô đang chạy ở một tab khác. Tạm dừng / Dừng hẳn ở đây vẫn có tác dụng.' };
    if (st === 'WAITING_USER') notice = { level: 'warn', text: 'Form đã điền xong. Hãy kiểm tra rồi bấm "Ghi và gửi phê duyệt" trên form – addon sẽ tự chạy tiếp hộ sau.' };
    if (notice && notice.text) {
      $('notice').className = 'notice ' + (notice.level || 'info');
      $('notice').textContent = notice.text;
    } else $('notice').className = 'notice hidden';

    // Tiến độ
    const total = s.queue.length;
    const done = Math.min(s.cursor, total);
    $('barFill').style.width = total ? `${(done / total) * 100}%` : '0';
    let ptxt = s.progress && s.progress.text ? s.progress.text : '—';
    if (st === 'DONE') ptxt = `Hoàn tất ${total}/${total}`;
    else if (!['RUNNING', 'WAITING_USER', 'REMOTE'].includes(st) && total) ptxt = `Đã xong ${done}/${total}` + (done < total ? ` · dòng tiếp theo: ${s.queue[done]}` : '') + (s.progress && s.progress.text ? `\nLần cuối: ${s.progress.text}` : '');
    $('prog').textContent = ptxt;
    $('prog').style.whiteSpace = 'pre-wrap';

    // Thống kê
    const sum = C.report.summarize(s.log, s.queue, s.stats);
    $('stats').innerHTML = `<span>Tổng: <b>${sum.total}</b></span><span class="r-OK">OK: <b>${sum.ok}</b></span>` +
      `<span class="r-SKIP">SKIP: <b>${sum.skip}</b></span><span class="r-SUBMIT_FAIL">Gửi lỗi: <b>${sum.submitFail}</b></span>` +
      `<span class="r-USER_SKIP">Cán bộ bỏ qua: <b>${sum.userSkip}</b></span><span class="muted">${sum.duration}</span>`;

    // Nhật ký (mới nhất ở trên) – chỉ vẽ lại khi có dòng mới
    const logKey = s.log.length + '|' + (s.log.length ? s.log[s.log.length - 1].at : '');
    if (logKey !== lastLogKey) {
      lastLogKey = logKey;
      const rows = s.log.slice(-400).reverse();
      $('logBody').innerHTML = rows.map((x) => `<tr><td>${esc(x.stt)}</td><td>${esc(x.hsct)}</td>` +
        `<td class="r-${esc(x.result)}">${esc(x.result)}</td><td>${esc(x.reason)}</td><td>${esc((x.at || '').slice(11, 19))}</td></tr>`).join('');
    }
    $('btnCsv').disabled = !s.log.length;
    $('btnXlsx').disabled = !s.log.length;
  }

  let renderTimer = null;
  function refresh() {
    if (renderTimer) return;
    renderTimer = setTimeout(async () => {
      renderTimer = null;
      try { render(await store.get()); } catch (e) { console.warn('[CSKV] render', e); }
    }, 80);
  }

  // --------- Hành động ---------
  async function saveConfig(patch) {
    const config = await store.get1('config');
    Object.assign(config, patch);
    await store.set({ config });
  }
  async function saveWait(k, v) {
    const config = await store.get1('config');
    config.wait = { ...config.wait, [k]: v };
    await store.set({ config });
  }
  async function saveUi(patch) {
    const ui = await store.get1('ui');
    await store.set({ ui: { ...ui, ...patch } });
  }

  async function onFile(file) {
    if (!file) return;
    const s = await store.get(['log', 'cursor', 'queue']);
    if (s.log.length && !confirm('Tải danh sách mới sẽ xoá nhật ký và tiến độ hiện tại.\nBạn đã xuất nhật ký chưa? Bấm OK để tiếp tục tải danh sách mới.')) return;
    try {
      const { queue, meta } = await C.parser.parseHsctFile(file);
      if (!queue.length) { alert('Không đọc được Số HSCT nào trong file.'); return; }
      await store.set({
        queue, queueMeta: meta, cursor: 0, current: null, log: [], state: 'IDLE', pauseRequested: false,
        notice: meta.invalid.length ? { level: 'warn', text: `Có ${meta.invalid.length} Số HSCT sai định dạng – xem cảnh báo ở trên trước khi chạy.` } : null,
        progress: null, stats: { activeMs: 0, firstStartAt: null, lastEndAt: null },
      });
    } catch (e) {
      console.error(e);
      alert('Không đọc được file: ' + e.message);
    }
  }

  async function onStart() {
    const s = await store.get();
    if (!inputsValid(s)) return;
    if (s.cursor > 0 && s.cursor < s.queue.length) {
      const cont = confirm(`Danh sách đang dở ở dòng ${s.cursor + 1}/${s.queue.length}.\nOK = chạy tiếp từ dòng ${s.cursor + 1}.\nHuỷ = chạy lại từ đầu (xoá nhật ký).`);
      if (!cont) await store.set({ cursor: 0, current: null, log: [], stats: { activeMs: 0, firstStartAt: null, lastEndAt: null } });
    } else if (s.cursor >= s.queue.length) {
      if (!confirm('Đã chạy hết danh sách này. Chạy lại từ đầu (nhật ký cũ sẽ bị xoá)?')) return;
      await store.set({ cursor: 0, current: null, log: [], stats: { activeMs: 0, firstStartAt: null, lastEndAt: null } });
    }
    await store.set({ notice: null, pauseRequested: false });
    C.engine.start();
  }
  async function onResume() {
    const s = await store.get();
    if (!inputsValid(s)) return;
    await store.set({ notice: null, pauseRequested: false });
    C.engine.start({ resetSubmitAttempts: true });
  }
  async function onPause() {
    await store.set({ pauseRequested: true });
  }
  async function onStop() {
    const s = await store.get();
    const st = effectiveState(s);
    if (st === 'RUNNING' || st === 'WAITING_USER' || st === 'REMOTE') {
      if (!confirm('Dừng hẳn lô ngay bây giờ? Form đang mở (nếu có) sẽ được đóng bằng nút Quay lại, không gửi.')) return;
      await store.set({ ctl: { type: 'stop', at: Date.now(), nonce: Math.random() }, pauseRequested: false });
    } else {
      await store.set({ state: 'IDLE', notice: { level: 'info', text: `Đã dừng ở dòng ${s.cursor + 1}. Bấm Bắt đầu để chạy tiếp hoặc chạy lại từ đầu.` } });
    }
  }
  async function onSkip() {
    const s = await store.get();
    const st = effectiveState(s);
    const hsct = s.queue[s.cursor];
    if (!hsct) return;
    if (!confirm(`Bỏ qua HSCT ${hsct}? Nhật ký sẽ ghi "Cán bộ bỏ qua".`)) return;
    if (st === 'WAITING_USER' || st === 'REMOTE' || C.engine.isRunning()) {
      await store.set({ ctl: { type: 'skip', hsct, at: Date.now(), nonce: Math.random() } });
      return;
    }
    // Đang tạm dừng: ghi nhận rồi chạy tiếp hộ sau
    await store.appendLog({ stt: s.cursor + 1, hsct, result: 'USER_SKIP', reason: 'Cán bộ bỏ qua', at: C.nowIso() });
    await store.set({ cursor: s.cursor + 1, current: null, notice: null, pauseRequested: false });
    C.engine.start();
  }
  async function onExport(kind) {
    const s = await store.get(['log', 'queue', 'stats', 'config']);
    if (kind === 'csv') C.report.exportCsv(s); else C.report.exportXlsx(s);
  }

  // --------- Kéo thả ---------
  function enableDrag(panel, handle) {
    let sx = 0; let sy = 0; let ox = 0; let oy = 0; let dragging = false;
    handle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      const r = panel.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const x = Math.max(0, Math.min(window.innerWidth - 120, ox + e.clientX - sx));
      const y = Math.max(0, Math.min(window.innerHeight - 40, oy + e.clientY - sy));
      panel.style.left = x + 'px'; panel.style.top = y + 'px'; panel.style.right = 'auto';
    });
    handle.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      const r = panel.getBoundingClientRect();
      saveUi({ x: r.left, y: r.top });
    });
  }

  // --------- Khởi tạo ---------
  async function mount() {
    if (document.getElementById('cskv-autostructure-host')) return;
    host = document.createElement('div');
    host.id = 'cskv-autostructure-host';
    // Chặn sự kiện từ bảng điều khiển lan ra trang (tránh đóng dropdown/modal của hệ thống)
    ['click', 'pointerdown', 'mousedown', 'keydown'].forEach((t) => host.addEventListener(t, (e) => e.stopPropagation()));
    root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>${CSS}</style>${HTML}`;
    document.documentElement.appendChild(host);

    $('loai').innerHTML = C.RESIDENCE_TYPES.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');

    $('btnFile').addEventListener('click', () => $('file').click());
    $('file').addEventListener('change', (e) => { onFile(e.target.files[0]); e.target.value = ''; });
    $('thon').addEventListener('input', (e) => saveConfig({ thonTdp: e.target.value }));
    $('thon').addEventListener('blur', (e) => saveConfig({ thonTdp: C.norm(e.target.value) }));
    $('loai').addEventListener('change', (e) => saveConfig({ loaiHinh: e.target.value }));
    $('auto').addEventListener('change', (e) => saveConfig({ autoSubmit: e.target.checked }));
    for (const inp of root.querySelectorAll('[data-w]')) {
      inp.addEventListener('change', () => {
        const v = Number(inp.value);
        if (Number.isFinite(v) && v >= 0) saveWait(inp.dataset.w, v);
        else refresh();
      });
    }
    $('btnWaitReset').addEventListener('click', async () => {
      const config = await store.get1('config');
      config.wait = { ...store.DEFAULT_WAIT };
      await store.set({ config });
    });
    $('waitBox').addEventListener('toggle', () => saveUi({ waitOpen: $('waitBox').open }));
    $('btnCollapse').addEventListener('click', async () => { const ui = await store.get1('ui'); saveUi({ collapsed: !ui.collapsed }); });
    $('btnStart').addEventListener('click', onStart);
    $('btnResume').addEventListener('click', onResume);
    $('btnPause').addEventListener('click', onPause);
    $('btnStop').addEventListener('click', onStop);
    $('btnSkip').addEventListener('click', onSkip);
    $('btnCsv').addEventListener('click', () => onExport('csv'));
    $('btnXlsx').addEventListener('click', () => onExport('xlsx'));
    enableDrag($('panel'), $('hdr'));

    const ui = await store.get1('ui');
    if (ui.x != null && ui.y != null) {
      const p = $('panel');
      p.style.left = Math.min(ui.x, window.innerWidth - 120) + 'px';
      p.style.top = Math.min(ui.y, window.innerHeight - 40) + 'px';
      p.style.right = 'auto';
    }

    C.store.onChanged((ch, area) => { if (area === 'local') refresh(); });
    setInterval(refresh, 3000); // cập nhật trạng thái tab khác / heartbeat
    refresh();
  }

  C.panel = { mount, refresh };
})();
