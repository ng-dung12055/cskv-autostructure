/*
 * Toàn bộ selector và chữ hiển thị của hệ thống CSKV – CTDL ở một chỗ.
 * Khi hệ thống đổi giao diện, chỉ cần sửa file này.
 * Nguồn: 2 file HTML đã lưu (trang 1 và trang 2 = modal) – Angular 16 + ng-zorro.
 */
(() => {
  const C = (globalThis.CSKV = globalThis.CSKV || {});

  C.SEL = {
    // ---- Địa chỉ ----
    PAGE1_URL: 'https://vneid3a.dancuquocgia.gov.vn/cskv-ct/cau-truc-du-lieu/danh-sach-cau-truc-du-lieu',
    PAGE1_PATH_SUFFIX: '/cau-truc-du-lieu/danh-sach-cau-truc-du-lieu',
    LOGIN_PATH_RE: /dang-nhap|\/login/i,

    // ---- Trang 1 ----
    hsctInput: 'app-input[formcontrolname="householdRegistrationNumber"] input',
    searchButton: 'button[type="submit"]',
    searchButtonText: 'Tìm kiếm',
    tab: 'div[role="tab"]',
    tabText: 'Công dân đến',
    table: 'nz-table',
    tableHeaderCells: 'thead th',
    tableBodyRows: 'tbody tr.ant-table-row', // thead tr cũng có lớp ant-table-row → phải giới hạn tbody
    tableBusy: '.ant-spin-spinning, .ant-spin-blur',
    tableEmpty: '.ant-table-placeholder, .ant-empty, nz-embed-empty',
    structureIcon: 'i.anticon-group', // icon xanh "cấu trúc" trong cột Thao tác (a.text-primary)
    colHsct: 'Số HSCT',
    colState: 'Tình trạng',
    colApproval: 'Tình trạng duyệt',
    // Vị trí cột dự phòng (td[0] là cột checkbox chọn dòng)
    colHsctFallback: 2,
    colStateFallback: 16,
    colApprovalFallback: 17,
    stateUnstructured: 'Chưa cấu trúc',
    // "Tình trạng duyệt" coi như đã gửi xong (không gửi lại)
    approvalSubmitted: ['Chờ duyệt', 'Đã duyệt', 'Chờ tiếp nhận', 'Đã tiếp nhận'],

    // ---- Modal "hộ nhân khẩu cấu trúc dữ liệu" (trang 2) ----
    modalWrap: '.ant-modal-wrap',
    structureRoot: 'app-citizen-structure-data',
    modalTitle: '.ant-modal-title, .ant-modal-header',
    modalBusy: '.ant-spin-spinning',
    citizenGroup: '[formgroupname="citizen"]',
    permanentGroup: '[formgroupname="permanent"]',
    currentGroup: '[formgroupname="current"]',
    fullNameInput: '[formcontrolname="fullName"] input',
    residenceInput: '[formcontrolname="residence"] input',
    applyAllCheckbox: 'app-checkbox[formcontrolname="applyAllForPermanent"] label.ant-checkbox-wrapper',
    sameAsPermanentCheckbox: 'app-checkbox[formcontrolname="sameAsPermanent"] label.ant-checkbox-wrapper',
    fLocal: '[formcontrolname="localId"] nz-select',
    fResidenceType: '[formcontrolname="characteristicResidenceId"] nz-tree-select',
    fOwnership: '[formcontrolname="characteristicOwnershipId"] nz-select',
    fPurpose: '[formcontrolname="characteristicPurposeIds"] nz-select',
    submitButtonText: 'Ghi và gửi phê duyệt',
    backButtonText: 'Quay lại',
    formError: '.ant-form-item-explain-error',

    // ---- ng-zorro select / tree-select ----
    selectSelector: '.ant-select-selector',
    selectSearchInput: 'input.ant-select-selection-search-input',
    selectDisplayItem: '.ant-select-selection-item',
    selectTagRemove: '.ant-select-selection-item-remove',
    overlay: '.cdk-overlay-container',
    selectDropdown: 'nz-option-container.ant-select-dropdown, .ant-select-dropdown:not(.ant-select-tree-dropdown)',
    treeDropdown: '.ant-select-tree-dropdown',
    option: 'nz-option-item',
    optionSelectedClass: 'ant-select-item-option-selected',
    treeNode: 'nz-tree-node-title, .ant-select-tree-node-content-wrapper',
    dropdownBusy: '.anticon-loading, .ant-spin-spinning',
    dropdownEmpty: '.ant-select-item-empty, .ant-empty, .ant-select-empty',

    // ---- Thông báo & hộp xác nhận ----
    messageNotice: '.ant-message-notice, .ant-notification-notice',
    confirmOkTexts: ['Đồng ý', 'OK', 'Ok', 'Có', 'Xác nhận', 'Tiếp tục'],
    alertCloseTexts: ['Đóng', 'Close'],

    // ---- Giá trị cố định ----
    FIXED_OWNERSHIP: 'Chính chủ',
    FIXED_PURPOSE: 'Để ở',
  };

  C.RESIDENCE_TYPES = [
    'Nhà ở riêng lẻ (không nằm trong khu đô thị)',
    'Nhà chung cư (không nằm trong khu đô thị)',
    'Nhà ở riêng lẻ (trong khu đô thị)',
    'Nhà chung cư (trong khu đô thị)',
  ];

  C.STEP_NAMES = {
    1: 'Kiểm tra trang 1 / đăng nhập',
    2: 'Chọn tab "Công dân đến"',
    3: 'Điền Số HSCT',
    4: 'Bấm Tìm kiếm',
    5: 'Đọc bảng kết quả',
    6: 'Mở form cấu trúc',
    7: 'Tích "Áp dụng cho tất cả nhân khẩu"',
    8: 'Chọn Địa bàn dưới cấp xã',
    9: 'Chọn Loại hình nơi cư trú',
    10: 'Chọn Tính chất sở hữu',
    11: 'Chọn Mục đích sử dụng',
    12: 'Tích "Giống nơi thường trú"',
    13: 'Đối chiếu giá trị',
    14: 'Ghi và gửi phê duyệt',
    15: 'Hoàn tất hộ',
  };
})();
