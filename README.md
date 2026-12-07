# Addon tự động cấu trúc dữ liệu cư trú (CSKV – CTDL)

Tiện ích Chrome tự làm thao tác "Cấu trúc dữ liệu nơi thường trú" cho từng hộ theo danh sách Số HSCT.
Addon chạy hoàn toàn trên máy, dùng phiên đăng nhập đang mở và không gửi dữ liệu ra ngoài. Nhật ký chỉ lưu Số HSCT và kết quả.

## 1. Cài đặt (một lần)

1. Mở Chrome, vào địa chỉ `chrome://extensions`.
2. Bật **Chế độ dành cho nhà phát triển** (Developer mode) ở góc phải trên.
3. Bấm **Tải tiện ích đã giải nén** (Load unpacked), chọn thư mục `cskv-autostructure`.
4. Mở (hoặc tải lại) trang hệ thống. Bảng điều khiển hiện ở góc phải trang và kéo thả được bằng thanh tiêu đề màu xanh. Bấm icon addon trên thanh công cụ để mở nhanh trang Quản lý cấu trúc dữ liệu.

Khi sửa file trong thư mục addon, vào `chrome://extensions` bấm nút ↻ của addon rồi tải lại trang hệ thống.

## 2. Chuẩn bị danh sách

- File `.xlsx`, `.xls`, `.csv` hoặc `.txt`. Addon chỉ đọc sheet đầu tiên.
- Addon lấy cột có tiêu đề chứa chữ **HSCT**. Nếu không có tiêu đề này thì lấy cột đầu tiên.
- Định dạng đúng là `xxxxx-xxxxxx`, ví dụ `12345-000001`. Số sai định dạng vẫn được giữ lại, nhưng addon hiện cảnh báo để cán bộ kiểm tra trước khi chạy.
- Số trùng chỉ chạy một lần. Nên để ô ở dạng Text để Excel không làm mất số 0 ở đầu.
- Xem file mẫu `mau-danh-sach.csv`.

## 3. Chạy một lô

1. Đăng nhập hệ thống và mở trang **Quản lý cấu trúc dữ liệu**. Nếu đang ở trang khác, addon tự chuyển về trang này.
2. Bấm **Tải danh sách lên** và kiểm tra số HSCT đọc được.
3. Nhập **Thôn/TDP** đúng như tên trong ô "Địa bàn dưới cấp xã", ví dụ `KHU 5`. Addon so khớp cả chuỗi, nên `KHU 1` không bị nhầm với `KHU 10`.
4. Chọn **Loại hình nơi cư trú** (1 trong 4 mục đầu của nhóm "Nhà ở").
5. Ô **Ghi và gửi phê duyệt tự động**:
   - Không tích (mặc định): addon điền xong form rồi chờ. Cán bộ xem lại và tự bấm "Ghi và gửi phê duyệt". Addon thấy gửi xong thì tự chạy hộ tiếp theo.
   - Có tích: addon tự bấm gửi, tự bấm "Đồng ý" ở hộp xác nhận, rồi chạy tiếp.
6. Bấm **Bắt đầu**.

Với mỗi hộ, addon làm các bước sau: chọn tab "Công dân đến" → điền Số HSCT → Tìm kiếm → bấm icon cấu trúc màu xanh ở dòng đầu → tích "Áp dụng cho tất cả các nhân khẩu còn lại trong hộ" → chọn Địa bàn, Loại hình, **Chính chủ**, **Để ở** → tích "Giống nơi thường trú" → đối chiếu lại toàn bộ giá trị → gửi phê duyệt.

Nút điều khiển:

| Nút | Tác dụng |
| --- | --- |
| Tạm dừng | Dừng sau khi xong hộ đang làm, không bỏ dở form |
| Tiếp tục / Thử lại | Chạy lại từ HSCT đang dở |
| Bỏ qua hộ này | Chỉ hiện khi đang tạm dừng hoặc đang chờ cán bộ gửi. Nhật ký ghi "Cán bộ bỏ qua" rồi addon sang hộ sau |
| Dừng hẳn | Dừng ngay. Form đang mở được đóng bằng nút "Quay lại", không gửi |

## 4. Trang chậm: addon chờ, không bỏ sót hộ

Mỗi bước chỉ được làm khi bước trước đã xong trên màn hình. Addon không chờ một số giây cố định mà chờ đến khi trang "đã tải xong", tức là:
không còn biểu tượng đang tải, nội dung giữ nguyên trong khoảng "thời gian ổn định", và phần tử cần dùng đã hiện ra.
Sau mỗi lần chọn, addon đọc lại ô. Ô chưa đúng thì addon mở lại và chọn lại.

| Tham số chờ | Mặc định | Ý nghĩa |
| --- | --- | --- |
| Chờ tối đa mỗi bước | 60 giây | Quá thời gian này mới tính là bước thất bại |
| Thời gian ổn định | 1500 ms | Bảng hoặc danh sách phải giữ nguyên trong khoảng này mới coi là tải xong |
| Nghỉ sau mỗi thao tác | 800 ms | Cho trang kịp phản hồi |
| Số lần thử lại một bước | 3 | Hết lượt thì tạm dừng cả lô và báo cán bộ, không bỏ qua hộ |
| Số lần gửi lại một HSCT | 3 | Gửi không thành công quá số lần này thì tạm dừng để cán bộ chọn Thử lại hoặc Bỏ qua |
| Nghỉ giữa hai hộ | 2 giây | Giảm tải cho hệ thống |

Giờ cao điểm nên tăng "Chờ tối đa mỗi bước" lên 90–120 giây và "Thời gian ổn định" lên 2000–3000 ms.

## 5. Kết quả trong nhật ký

| Mã | Ý nghĩa |
| --- | --- |
| OK | Đã gửi phê duyệt thành công |
| SKIP | Bỏ qua vì không có trong "Chưa cấu trúc" ở tab Công dân đến (đã tìm 2 lần), đã gửi phê duyệt trước đó, hoặc không có nút cấu trúc |
| SUBMIT_FAIL | Gửi phê duyệt không thành công, kèm nội dung lỗi. Addon **chạy lại chính HSCT đó**, không chuyển sang hộ sau |
| USER_SKIP | Cán bộ bấm "Bỏ qua hộ này" |
| NOTE | Ghi chú lý do tạm dừng hoặc dừng lô |

Bấm **Xuất .csv** hoặc **Xuất .xlsx** để tải nhật ký kèm phần tổng hợp. Dùng file này để xử lý tay các dòng SKIP/USER_SKIP và đối chiếu với màn hình Phê duyệt.

Trạng thái lô được lưu lại. Nếu trang bị tải lại hoặc hết phiên đăng nhập, hãy đăng nhập lại rồi bấm **Tiếp tục**.
Trước khi chạy lại dòng đang dở, addon tìm lại HSCT đó. Nếu hộ đã ở trạng thái "Chờ duyệt" thì addon ghi OK và không gửi trùng.

## 6. Khuyến nghị khi dùng

- Xin ý kiến lãnh đạo đơn vị trước khi dùng công cụ tự động trên hệ thống.
- Lô đầu tiên **không tích** ô tự động gửi. Chạy 3–5 hộ và tự xem form trước khi bấm gửi.
- Mỗi lô chỉ gồm một Thôn/TDP, và chỉ gồm các hộ đã xác minh là **Chính chủ, Để ở**.
- Kiểm tra tab "Lịch sử cấu trúc dữ liệu" của vài thành viên để chắc chắn "Áp dụng cho tất cả nhân khẩu" cho kết quả đúng.
- Xem file nhật ký sau mỗi lô.

## 7. Khi hệ thống đổi giao diện

Mọi selector và chữ hiển thị (tên nút, tên tab, tên cột, giá trị cố định) nằm trong `content/selectors.js`.
Nếu một bước hết số lần thử, addon tạm dừng và ghi rõ đang ở bước nào. Đó thường là chỗ cần sửa selector.

## Cấu trúc thư mục

```
cskv-autostructure/
├── manifest.json        quyền: storage; chỉ chạy trên vneid3a.dancuquocgia.gov.vn
├── content/
│   ├── selectors.js     toàn bộ selector & chữ hiển thị
│   ├── util.js          chờ, bắt thông báo hệ thống, thao tác DOM cơ bản
│   ├── store.js         lưu trạng thái (chrome.storage.local)
│   ├── parser.js        đọc file danh sách, xuất nhật ký
│   ├── dom.js           thao tác bảng, form, select / tree-select, checkbox, hộp xác nhận
│   ├── engine.js        máy trạng thái & vòng lặp từng HSCT
│   ├── panel.js         bảng điều khiển nổi (Shadow DOM)
│   └── main.js          khởi động, chạy tiếp sau khi tải lại trang
├── popup/             nút mở nhanh trang hệ thống
├── lib/xlsx.full.min.js SheetJS 0.20.3 (đọc/ghi Excel, đóng gói sẵn)
└── icons/
```
