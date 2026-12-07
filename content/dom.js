/* Thao tác với giao diện ng-zorro của hệ thống: bảng, modal, select, tree-select, checkbox, hộp thoại. */
(() => {
  const C = (globalThis.CSKV = globalThis.CSKV || {});
  const { SEL, norm, same, sameHsct, sleep, visible, text, setInputValue, click, outsideClick, waitFor } = C;

  // ================= Trang & đăng nhập =================
  function isLoginPage() {
    if (SEL.LOGIN_PATH_RE.test(location.pathname)) return true;
    const pw = document.querySelector('input[type="password"]');
    return !!(pw && visible(pw) && !document.querySelector(SEL.hsctInput));
  }
  const onPage1 = () => location.pathname.replace(/\/+$/, '').endsWith(SEL.PAGE1_PATH_SUFFIX);
  const outsideModal = (el) => !el.closest(SEL.modalWrap) && !el.closest(SEL.overlay);

  function hsctInput() {
    const el = Array.from(document.querySelectorAll(SEL.hsctInput)).find((x) => outsideModal(x) && visible(x));
    return el && !el.disabled ? el : null;
  }
  function searchButton() {
    return Array.from(document.querySelectorAll(SEL.searchButton))
      .find((b) => outsideModal(b) && visible(b) && text(b).includes(SEL.searchButtonText));
  }
  function arrivalTab() {
    return Array.from(document.querySelectorAll(SEL.tab)).find((t) => outsideModal(t) && same(text(t), SEL.tabText));
  }

  // ================= Bảng kết quả =================
  function tableEl() {
    return Array.from(document.querySelectorAll(SEL.table)).find((t) => outsideModal(t) && visible(t)) || null;
  }
  function tableBusy(table) {
    return !!(table && table.querySelector(SEL.tableBusy));
  }
  function colIndex(table) {
    const names = Array.from(table.querySelectorAll(SEL.tableHeaderCells)).map((th) => text(th));
    const find = (n, fb) => { const i = names.findIndex((x) => same(x, n)); return i >= 0 ? i : fb; };
    return {
      hsct: find(SEL.colHsct, SEL.colHsctFallback),
      state: find(SEL.colState, SEL.colStateFallback),
      approval: find(SEL.colApproval, SEL.colApprovalFallback),
    };
  }
  function readTable(table) {
    if (!table) return { rows: [], empty: false };
    const ci = colIndex(table);
    const rows = [];
    for (const tr of table.querySelectorAll(SEL.tableBodyRows)) {
      if (tr.closest('thead') || tr.hasAttribute('nz-table-measure-row')) continue;
      const tds = Array.from(tr.children).filter((e) => e.tagName === 'TD');
      if (tds.length < 3) continue;
      let hsct = text(tds[ci.hsct]);
      if (!C.parser.HSCT_RE.test(hsct)) {
        const td = tds.find((x) => C.parser.HSCT_RE.test(text(x)));
        if (td) hsct = text(td);
      }
      const icon = tr.querySelector(SEL.structureIcon);
      rows.push({
        tr,
        hsct,
        state: text(tds[ci.state]),
        approval: text(tds[ci.approval]),
        iconLink: icon ? icon.closest('a') || icon : null,
      });
    }
    const empty = rows.length === 0 && !!table.querySelector(SEL.tableEmpty);
    return { rows, empty };
  }
  const tableSignature = (table) => {
    const { rows, empty } = readTable(table);
    return rows.map((r) => `${r.hsct}|${r.state}|${r.approval}`).join(';') + (empty ? '#EMPTY' : '');
  };
  const isSubmitted = (r) => SEL.approvalSubmitted.some((a) => same(a, r.approval));
  const isUnstructured = (r) => !r.state || same(r.state, SEL.stateUnstructured);
  const isActionable = (r) => isUnstructured(r) && !isSubmitted(r);

  async function waitTableLoaded(ctx, what = 'bảng kết quả tải xong') {
    return C.waitSettled({
      ctx,
      timeout: ctx.cfg.timeout,
      settleMs: ctx.cfg.settle,
      what,
      busy: () => { const t = tableEl(); return !t || tableBusy(t); },
      signature: () => tableSignature(tableEl()),
      ready: () => { const r = readTable(tableEl()); return r.rows.length > 0 || r.empty ? r : null; },
    });
  }

  // ================= Modal cấu trúc =================
  function structureModal() {
    for (const root of document.querySelectorAll(SEL.structureRoot)) {
      if (visible(root)) return root.closest(SEL.modalWrap) || root.closest('.ant-modal') || root;
    }
    return null;
  }
  function modalOrRetry() {
    const w = structureModal();
    if (!w) throw new C.Retry('Form cấu trúc đã bị đóng');
    return w;
  }
  const permGroup = (wrap) => (wrap || structureModal())?.querySelector(SEL.permanentGroup) || null;
  const currentGroup = (wrap) => (wrap || structureModal())?.querySelector(SEL.currentGroup) || null;
  const permField = (sel) => permGroup()?.querySelector(sel) || null;
  const curField = (sel) => currentGroup()?.querySelector(sel) || null;
  const applyAllLabel = () => structureModal()?.querySelector(SEL.applyAllCheckbox) || null;
  const sameAsPermLabel = () => structureModal()?.querySelector(SEL.sameAsPermanentCheckbox) || null;

  async function waitModalReady(ctx) {
    return C.waitSettled({
      ctx,
      timeout: ctx.cfg.timeout,
      settleMs: ctx.cfg.settle,
      what: 'form cấu trúc tải dữ liệu công dân',
      busy: () => { const w = structureModal(); return !w || !!w.querySelector(SEL.modalBusy); },
      signature: () => {
        const w = structureModal();
        const name = w.querySelector(`${SEL.citizenGroup} ${SEL.fullNameInput}`)?.value || '';
        const res = permGroup(w)?.querySelector(SEL.residenceInput)?.value || '';
        const loc = permGroup(w)?.querySelector(SEL.fLocal);
        return [name, res, loc ? loc.className : 'none'].join('|');
      },
      ready: () => {
        const w = structureModal();
        const name = w.querySelector(`${SEL.citizenGroup} ${SEL.fullNameInput}`)?.value || '';
        const res = permGroup(w)?.querySelector(SEL.residenceInput)?.value || '';
        const loc = permGroup(w)?.querySelector(SEL.fLocal);
        return norm(name) && norm(res) && loc && !loc.classList.contains('ant-select-disabled') ? w : null;
      },
    });
  }

  function formErrors(wrap) {
    return Array.from((wrap || document).querySelectorAll(SEL.formError)).map(text).filter(Boolean);
  }

  // ================= Hộp thoại xác nhận / thông báo =================
  function otherDialogs() {
    return Array.from(document.querySelectorAll(SEL.modalWrap)).filter((w) => {
      if (w.querySelector(SEL.structureRoot)) return false;
      const m = w.querySelector('.ant-modal');
      return m && visible(m);
    });
  }
  /** Xử lý hộp thoại nổi lên trên form. accept=true → bấm Đồng ý; hộp chỉ có nút Đóng coi là báo lỗi. */
  function handleDialogs({ accept = true } = {}) {
    const out = [];
    for (const w of otherDialogs()) {
      // Đã bấm rồi thì chờ 3 giây cho hộp đóng, chưa đóng mới bấm lại
      if (w.dataset.cskvHandled && Date.now() - Number(w.dataset.cskvHandled) < 3000) continue;
      const body = w.querySelector('.ant-modal-confirm-content, .ant-modal-body');
      const msg = text(body) || text(w);
      const buttons = Array.from(w.querySelectorAll('button')).filter(visible);
      const ok = buttons.find((b) => SEL.confirmOkTexts.some((t) => same(text(b), t)));
      const close = buttons.find((b) => SEL.alertCloseTexts.some((t) => same(text(b), t)));
      if (ok && accept) {
        w.dataset.cskvHandled = String(Date.now());
        click(ok);
        out.push({ kind: 'confirm', text: msg });
      } else if (close && !ok) {
        w.dataset.cskvHandled = String(Date.now());
        click(close);
        out.push({ kind: 'alert', text: msg });
      }
    }
    return out;
  }

  function findButton(root, label) {
    return Array.from(root.querySelectorAll('button')).find((b) => visible(b) && same(text(b), label))
      || Array.from(root.querySelectorAll('button')).find((b) => visible(b) && text(b).includes(label));
  }

  async function closeStructureModal(ctx) {
    let wrap = structureModal();
    if (!wrap) return;
    await closeDropdowns(ctx);
    wrap = structureModal();
    if (!wrap) return;
    const back = findButton(wrap, SEL.backButtonText);
    if (back) click(back);
    else {
      const x = wrap.querySelector('.ant-modal-close');
      if (x) click(x);
    }
    let goneAt = null;
    const t0 = Date.now();
    while (Date.now() - t0 < 20000) {
      ctx.check();
      handleDialogs({ accept: true });
      if (!structureModal()) { goneAt = goneAt || Date.now(); if (Date.now() - goneAt > 500) return; } else goneAt = null;
      ctx.waiting('form cấu trúc đóng lại', Date.now() - t0);
      await sleep(200);
    }
    throw new C.StepTimeout('Không đóng được form cấu trúc (nút Quay lại)');
  }

  // ================= Checkbox ng-zorro =================
  function isChecked(label) {
    if (!label) return false;
    return label.classList.contains('ant-checkbox-wrapper-checked')
      || !!label.querySelector('.ant-checkbox-checked')
      || !!label.querySelector('input[type="checkbox"]')?.checked;
  }
  async function ensureChecked(ctx, getLabel, what) {
    modalOrRetry();
    const label = await waitFor(() => { const l = getLabel(); return l && visible(l) ? l : null; },
      { ctx, timeout: ctx.cfg.timeout, what: `ô tích "${what}"` });
    if (isChecked(label)) return 'already';
    if (label.classList.contains('ant-checkbox-wrapper-disabled')) throw new C.Retry(`Ô tích "${what}" đang bị khoá`);
    click(label);
    await sleep(ctx.cfg.action);
    try {
      await waitFor(() => isChecked(getLabel()), { ctx, timeout: Math.min(ctx.cfg.timeout, 10000), what: `"${what}" được tích` });
    } catch (e) {
      if (e instanceof C.StepTimeout) throw new C.Retry(`Chưa tích được "${what}"`);
      throw e;
    }
    return 'checked';
  }

  // ================= Select / tree-select ng-zorro =================
  const isLeaving = (el) => /-leave/.test(el.className || '');
  // Dropdown đang tải có thể chưa có kích thước → chỉ kiểm tra display/visibility, không dựa vào kích thước
  const shown = (el) => el && el.isConnected && (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : visible(el));
  function openDropdown(kind) {
    const ov = document.querySelector(SEL.overlay);
    if (!ov) return null;
    const all = Array.from(ov.querySelectorAll(`${SEL.treeDropdown}, .ant-select-dropdown, nz-option-container`))
      .filter((d) => shown(d) && !isLeaving(d));
    const isTree = (d) => d.matches(SEL.treeDropdown) || !!d.querySelector('nz-tree, .ant-select-tree');
    const list = all.filter((d) => (kind === 'tree' ? isTree(d) : !isTree(d)));
    return list[list.length - 1] || null;
  }
  const anyDropdownOpen = () => !!(openDropdown('select') || openDropdown('tree'));

  function dropdownOptions(dd, kind) {
    if (!dd) return [];
    if (kind === 'tree') {
      const seen = new Set();
      const out = [];
      for (const el of dd.querySelectorAll(SEL.treeNode)) {
        if (seen.has(el)) continue;
        seen.add(el);
        const node = el.closest('nz-tree-node, .ant-select-tree-treenode');
        if (node && /treenode-disabled/.test(node.className)) continue;
        const label = norm(el.getAttribute('title') || el.querySelector('.ant-select-tree-title, .ant-tree-title')?.textContent || el.textContent);
        if (label) out.push({ el, label, selected: /node-selected/.test(el.className) });
      }
      return out;
    }
    return Array.from(dd.querySelectorAll(SEL.option))
      .filter((el) => !el.classList.contains('ant-select-item-option-disabled'))
      .map((el) => ({
        el,
        label: norm(el.getAttribute('title') || el.querySelector('.ant-select-item-option-content')?.textContent || el.textContent),
        selected: el.classList.contains(SEL.optionSelectedClass),
      }));
  }

  function displayValue(selEl) {
    if (!selEl) return '';
    const it = selEl.querySelector(SEL.selectDisplayItem);
    if (!it) return '';
    return norm(it.getAttribute('title') || it.querySelector('.ant-select-selection-item-content')?.textContent || it.textContent);
  }
  function multiItems(selEl) {
    if (!selEl) return [];
    return Array.from(selEl.querySelectorAll(SEL.selectDisplayItem))
      .map((el) => ({ el, label: norm(el.querySelector('.ant-select-selection-item-content')?.textContent || el.getAttribute('title') || el.textContent) }))
      .filter((x) => x.label);
  }
  const multiValues = (selEl) => multiItems(selEl).map((x) => x.label);

  async function closeDropdowns(ctx) {
    if (!anyDropdownOpen()) return;
    const wrap = structureModal();
    const target = (wrap && wrap.querySelector(SEL.modalTitle)) || document.body;
    outsideClick(target);
    const t0 = Date.now();
    while (anyDropdownOpen() && Date.now() - t0 < 3000) { ctx.check(); await sleep(150); }
    if (anyDropdownOpen()) {
      const ae = document.activeElement || document.body;
      ae.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
      await sleep(300);
    }
  }

  async function waitSelectable(ctx, getSel, what) {
    modalOrRetry();
    return waitFor(() => {
      const s = getSel();
      return s && visible(s) && !s.classList.contains('ant-select-disabled') ? s : null;
    }, { ctx, timeout: ctx.cfg.timeout, what: `ô "${what}" sẵn sàng` });
  }

  /**
   * Chờ danh sách lựa chọn tải xong rồi tìm mục khớp CHÍNH XÁC.
   * Trả về { match, matches, count }. match=null nghĩa là danh sách đã tải xong (ổn định) mà không có mục khớp.
   */
  async function waitOptions(ctx, kind, target, selEl, what) {
    const { settle, timeout } = ctx.cfg;
    // Chưa thấy mục khớp thì chờ thêm (máy chủ có thể trả kết quả tìm kiếm chậm mà không hiện biểu tượng tải)
    const grace = Math.max(4 * settle, 8000);
    const t0 = Date.now();
    let last = null;
    let since = Date.now();
    for (;;) {
      ctx.check();
      const dd = openDropdown(kind);
      if (!dd) throw new C.Retry('Danh sách lựa chọn bị đóng giữa chừng');
      const busy = !!dd.querySelector(SEL.dropdownBusy) || !!selEl.querySelector('.anticon-loading');
      const opts = dropdownOptions(dd, kind);
      const empty = !!dd.querySelector(SEL.dropdownEmpty);
      const sig = busy ? '\u0000busy' : opts.map((o) => o.label).join('|') + (empty ? '#E' : '');
      if (sig !== last) { last = sig; since = Date.now(); }
      const stable = Date.now() - since;
      const loaded = opts.length > 0 || empty;
      if (!busy && stable >= settle) {
        const matches = opts.filter((o) => same(o.label, target));
        if (matches.length) return { match: matches[0], matches, count: opts.length };
        if (loaded && stable >= grace) return { match: null, matches: [], count: opts.length };
      }
      const el = Date.now() - t0;
      if (el > timeout) {
        if (loaded && !busy) return { match: null, matches: [], count: opts.length };
        throw new C.StepTimeout(`Quá ${Math.round(timeout / 1000)} giây chờ danh sách "${what}" tải`);
      }
      ctx.waiting(`danh sách "${what}" tải xong${busy ? ' (đang tải)' : ''}`, el);
      await sleep(150);
    }
  }

  async function openAndFind(ctx, selEl, kind, target, what) {
    await closeDropdowns(ctx);
    click(selEl.querySelector(SEL.selectSelector) || selEl);
    await sleep(ctx.cfg.action);
    await waitFor(() => openDropdown(kind), { ctx, timeout: ctx.cfg.timeout, what: `danh sách "${what}" mở ra` });
    const input = selEl.querySelector(SEL.selectSearchInput);
    let res;
    if (input && !input.disabled) {
      setInputValue(input, target);
      await sleep(ctx.cfg.action);
      res = await waitOptions(ctx, kind, target, selEl, what);
      if (!res.match) {
        // Thử lại không gõ tìm (phòng khi ô tìm phía máy chủ tìm theo mã)
        setInputValue(input, '');
        await sleep(ctx.cfg.action);
        res = await waitOptions(ctx, kind, target, selEl, what);
      }
    } else {
      res = await waitOptions(ctx, kind, target, selEl, what);
    }
    if (!res.match) {
      await closeDropdowns(ctx);
      throw new C.NoMatch(`Danh sách "${what}" đã tải xong (${res.count} mục) nhưng không có mục "${target}"`);
    }
    if (res.matches.length > 1) {
      await closeDropdowns(ctx);
      throw new C.ConfigError(`Danh sách "${what}" có ${res.matches.length} mục cùng tên "${target}" – không tự chọn được`);
    }
    return res.match;
  }

  /** Chọn 1 giá trị cho select đơn hoặc tree-select. */
  async function chooseSingle(ctx, getSel, target, kind, what) {
    const selEl = await waitSelectable(ctx, getSel, what);
    if (same(displayValue(selEl), target)) return 'already';
    const opt = await openAndFind(ctx, selEl, kind, target, what);
    click(opt.el);
    await sleep(ctx.cfg.action);
    try {
      await waitFor(() => same(displayValue(getSel()), target),
        { ctx, timeout: Math.min(ctx.cfg.timeout, 15000), what: `ô "${what}" hiện "${target}"` });
    } catch (e) {
      if (e instanceof C.StepTimeout) {
        await closeDropdowns(ctx);
        throw new C.Retry(`Ô "${what}" chưa hiện đúng "${target}" (đang là "${displayValue(getSel())}")`);
      }
      throw e;
    }
    await closeDropdowns(ctx);
    return 'chosen';
  }

  /** Select nhiều giá trị: kết quả phải có ĐÚNG 1 thẻ = target. */
  async function chooseMultiExact(ctx, getSel, target, what) {
    let selEl = await waitSelectable(ctx, getSel, what);
    // Xoá thẻ thừa
    for (const it of multiItems(selEl)) {
      if (!same(it.label, target)) {
        const rm = it.el.querySelector(SEL.selectTagRemove);
        if (rm) { click(rm); await sleep(ctx.cfg.action); }
      }
    }
    selEl = getSel();
    if (!multiValues(selEl).some((v) => same(v, target))) {
      const opt = await openAndFind(ctx, selEl, 'select', target, what);
      if (!opt.selected) click(opt.el);
      await sleep(ctx.cfg.action);
    }
    await closeDropdowns(ctx);
    try {
      await waitFor(() => {
        const v = multiValues(getSel());
        return v.length === 1 && same(v[0], target);
      }, { ctx, timeout: Math.min(ctx.cfg.timeout, 15000), what: `ô "${what}" chỉ còn "${target}"` });
    } catch (e) {
      if (e instanceof C.StepTimeout) throw new C.Retry(`Ô "${what}" chưa đúng (đang là: ${multiValues(getSel()).join(', ') || 'trống'})`);
      throw e;
    }
    return 'chosen';
  }

  /** Đối chiếu toàn bộ giá trị trên form với cấu hình. Trả về danh sách điểm chưa khớp. */
  function verifyForm(cfg) {
    const diff = [];
    const w = structureModal();
    if (!w) return ['Form cấu trúc đã đóng'];
    if (!isChecked(applyAllLabel())) diff.push('chưa tích "Áp dụng cho tất cả nhân khẩu"');
    const loc = displayValue(permField(SEL.fLocal));
    if (!same(loc, cfg.thonTdp)) diff.push(`Địa bàn = "${loc}"`);
    const lh = displayValue(permField(SEL.fResidenceType));
    if (!same(lh, cfg.loaiHinh)) diff.push(`Loại hình = "${lh}"`);
    const sh = displayValue(permField(SEL.fOwnership));
    if (!same(sh, SEL.FIXED_OWNERSHIP)) diff.push(`Tính chất sở hữu = "${sh}"`);
    const md = multiValues(permField(SEL.fPurpose));
    if (!(md.length === 1 && same(md[0], SEL.FIXED_PURPOSE))) diff.push(`Mục đích = "${md.join(', ')}"`);
    if (!isChecked(sameAsPermLabel())) diff.push('chưa tích "Giống nơi thường trú"');
    return diff;
  }

  C.dom = {
    isLoginPage, onPage1, hsctInput, searchButton, arrivalTab,
    tableEl, tableBusy, readTable, waitTableLoaded, isSubmitted, isUnstructured, isActionable,
    structureModal, waitModalReady, permField, curField, applyAllLabel, sameAsPermLabel, formErrors,
    handleDialogs, otherDialogs, findButton, closeStructureModal,
    isChecked, ensureChecked, displayValue, multiValues, closeDropdowns, chooseSingle, chooseMultiExact, verifyForm,
    sameHsct,
  };
})();
