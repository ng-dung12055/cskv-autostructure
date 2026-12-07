/* Đọc file danh sách (.xlsx, .xls, .csv, .txt) và xuất nhật ký (.csv, .xlsx). */
(() => {
  const C = (globalThis.CSKV = globalThis.CSKV || {});
  const HSCT_RE = /^\d{5}-\d{6}$/;

  function parseDelimited(textIn) {
    const text = textIn.replace(/^﻿/, '');
    const lines = text.split(/\r\n|\n|\r/);
    const first = lines.find((l) => l.trim()) || '';
    const delim = [';', ',', '\t'].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0];
    const d = delim && delim[1] > 1 ? delim[0] : null;
    return lines.map((line) => {
      if (!d) return [line];
      const out = [];
      let cur = '';
      let q = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (q) {
          if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch;
        } else if (ch === '"') q = true;
        else if (ch === d) { out.push(cur); cur = ''; } else cur += ch;
      }
      out.push(cur);
      return out;
    });
  }

  async function readRows(file) {
    const name = file.name.toLowerCase();
    if (/\.(csv|txt)$/.test(name)) {
      const buf = await file.arrayBuffer();
      let txt = new TextDecoder('utf-8').decode(buf);
      // File CSV lưu bằng Excel cũ có thể là Windows-1258 (tiếng Việt)
      if (txt.includes('�')) {
        try { txt = new TextDecoder('windows-1258').decode(buf); } catch (_) { /* giữ utf-8 */ }
      }
      return parseDelimited(txt);
    }
    if (typeof XLSX === 'undefined') throw new Error('Thiếu thư viện đọc Excel (lib/xlsx.full.min.js)');
    const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellText: true, cellDates: false });
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (!ws || !ws['!ref']) return [];
    // Giữ dòng trống + bù vị trí bắt đầu vùng dữ liệu để số dòng báo cảnh báo khớp với Excel
    const start = XLSX.utils.decode_range(ws['!ref']).s.r;
    // raw:false → lấy chữ hiển thị của ô, giữ số 0 đầu nếu ô là text
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: true });
    return Array(start).fill([]).concat(rows);
  }

  /**
   * Quy tắc: sheet đầu tiên; cột có tiêu đề chứa "HSCT" (không phân biệt hoa thường), không có thì cột đầu;
   * cắt khoảng trắng; bỏ ô trống; giữ ô sai định dạng nhưng cảnh báo; bỏ trùng.
   */
  async function parseHsctFile(file) {
    const rows = await readRows(file);
    let col = 0;
    let start = 0;
    let headerFound = false;
    for (let r = 0; r < Math.min(rows.length, 30); r++) {
      const idx = (rows[r] || []).findIndex((c) => /HSCT/i.test(String(c)));
      if (idx >= 0) { col = idx; start = r + 1; headerFound = true; break; }
    }
    const queue = [];
    const seen = new Set();
    const invalid = [];
    let duplicates = 0;
    for (let r = start; r < rows.length; r++) {
      const v = C.norm((rows[r] || [])[col]);
      if (!v) continue;
      if (seen.has(v)) { duplicates++; continue; }
      seen.add(v);
      queue.push(v);
      if (!HSCT_RE.test(v)) invalid.push({ row: r + 1, value: v });
    }
    return {
      queue,
      meta: {
        fileName: file.name,
        total: queue.length,
        invalid,
        duplicates,
        headerFound,
        column: col + 1,
        loadedAt: Date.now(),
      },
    };
  }

  // ---------- Xuất nhật ký ----------
  const RESULT_LABEL = {
    OK: 'Thành công',
    SKIP: 'Bỏ qua',
    SUBMIT_FAIL: 'Gửi phê duyệt không thành công',
    USER_SKIP: 'Cán bộ bỏ qua',
    NOTE: 'Ghi chú',
  };

  function summarize(log, queue, stats) {
    const count = (r) => log.filter((x) => x.result === r).length;
    const ms = stats ? stats.activeMs || 0 : 0;
    const mins = Math.floor(ms / 60000);
    const secs = Math.round((ms % 60000) / 1000);
    return {
      total: queue.length,
      ok: count('OK'),
      skip: count('SKIP'),
      submitFail: count('SUBMIT_FAIL'),
      userSkip: count('USER_SKIP'),
      duration: `${mins} phút ${secs} giây`,
    };
  }

  function logRows(log) {
    return log.map((x) => [x.stt, x.hsct, x.result, RESULT_LABEL[x.result] || x.result, x.reason || '', (x.at || '').replace('T', ' ').slice(0, 19)]);
  }
  const HEAD = ['STT', 'Số HSCT', 'Mã kết quả', 'Kết quả', 'Lý do', 'Thời gian'];

  function summaryRows(s, cfg) {
    return [
      ['Tổng số dòng', s.total],
      ['Thành công (OK)', s.ok],
      ['Bỏ qua (SKIP)', s.skip],
      ['Số lần gửi không thành công', s.submitFail],
      ['Cán bộ bỏ qua', s.userSkip],
      ['Thời gian chạy', s.duration],
      ['Thôn/TDP', cfg.thonTdp],
      ['Loại hình nơi cư trú', cfg.loaiHinh],
    ];
  }

  function download(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  const stamp = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
  };

  function exportCsv({ log, queue, stats, config }) {
    const esc = (v) => {
      const s = String(v == null ? '' : v);
      return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const s = summarize(log, queue, stats);
    const lines = [HEAD, ...logRows(log), [], ...summaryRows(s, config)];
    const csv = '﻿' + lines.map((r) => r.map(esc).join(',')).join('\r\n');
    download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `nhat-ky-cau-truc_${stamp()}.csv`);
  }

  function exportXlsx({ log, queue, stats, config }) {
    const s = summarize(log, queue, stats);
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.aoa_to_sheet([HEAD, ...logRows(log)]);
    ws1['!cols'] = [{ wch: 6 }, { wch: 15 }, { wch: 12 }, { wch: 28 }, { wch: 60 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws1, 'Nhat ky');
    const ws2 = XLSX.utils.aoa_to_sheet(summaryRows(s, config));
    ws2['!cols'] = [{ wch: 30 }, { wch: 45 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'Tong hop');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    download(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `nhat-ky-cau-truc_${stamp()}.xlsx`);
  }

  C.parser = { parseHsctFile, parseDelimited, HSCT_RE };
  C.report = { summarize, exportCsv, exportXlsx, RESULT_LABEL };
})();
