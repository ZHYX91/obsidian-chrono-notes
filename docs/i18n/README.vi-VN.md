# Chrono Notes

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru-RU.md) · [Tiếng Việt](README.vi-VN.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [עברית](README.he.md) · [አማርኛ](README.am.md) · [हिन्दी](README.hi.md)

Chrono Notes bổ sung cho Obsidian một không gian lịch để quản lý ghi chú định kỳ, công việc, ngày lễ khu vực, sự kiện trên máy và ghi chú theo khoảng ngày.

> **Hướng dẫn theo phiên bản.** Trang này mô tả **mã nguồn phiên bản 0.11.0**. Nếu đã cài **bản phát hành 0.10.2**, hãy dùng [hướng dẫn 0.10.2](https://github.com/ZHYX91/obsidian-chrono-notes/blob/0.10.2/docs/i18n/README.vi-VN.md). Trong 0.10.2, hãy thiết lập ghi chú hằng ngày đầu tiên tại **Ghi chú định kỳ → Ghi chú hằng ngày**; **Tạo ghi chú định kỳ còn thiếu khi mở liên kết** được bật mặc định. Mã nguồn 0.11.0 thêm **Thiết lập ghi chú hằng ngày** bên dưới lịch tháng và chuyển việc tự tạo từ liên kết sang **Chung → Thao tác khi nhấp trong Obsidian**. Tùy chọn này mặc định tắt trong kho mới; nâng cấp vẫn giữ các lựa chọn đã lưu.

Đây là **hướng dẫn ngắn** cho các thao tác thường dùng. Cách thiết lập và các giới hạn chi tiết có trong tài liệu đầy đủ bằng [tiếng Anh](../../README.md) và [tiếng Trung giản thể](README.zh-CN.md).

**Mở ghi chú hằng ngày đầu tiên** · [Cài đặt](#cài-đặt)

1. Mở lịch Chrono Notes, chọn một ngày trong chế độ xem tháng rồi chọn **Thiết lập ghi chú hằng ngày** bên dưới lưới lịch. Dùng đường dẫn đề xuất `[Daily]/YYYY-MM-DD` hoặc mẫu đường dẫn của các ghi chú hằng ngày hiện có. Kiểm tra bản xem trước và chọn **Lưu cài đặt ghi chú hằng ngày**.
2. Chọn **Tạo ghi chú ngày** rồi kiểm tra đường dẫn đích, hoặc chọn **Mở ghi chú ngày** nếu ghi chú đã có.

## Tính năng

Lịch khi hiển thị trong khung rộng và khung hẹp.

![Chrono Notes · 840 px](../assets/chrono-notes-calendar-wide-en.png)

![Chrono Notes · 340 px](../assets/chrono-notes-calendar-narrow-en.png)

- Có thể chọn âm lịch Việt Nam và Hàn Quốc, lịch cổ và niên hiệu Nhật Bản, lịch Cộng hòa Pháp, chu kỳ 260 ngày của người K’iche’ hoặc ngày trăng lúc bình minh theo niên lịch quốc gia Ấn Độ. [Phạm vi ngày được hỗ trợ](../calendar-boundaries.md#5-calendar-extension-date-support)
- Xem lịch theo tuần, tháng, năm và thế kỷ, kèm trạng thái ghi chú, công việc, thống kê và xem trước.
- Ghi chú ngày, tuần, tháng, quý, năm, thập kỷ và thế kỷ với mẫu tích hợp hoặc Templater.
- Điều hướng giữa các ghi chú, theo dõi tiến độ công việc, bản đồ nhiệt và ghi chú cho khoảng ngày đã chọn.
- Hỗ trợ lịch âm Trung Quốc, can chi, lịch Ba Tư, Ethiopia, Do Thái, Ấn Độ, Hồi giáo.
- Bạn có thể chọn tối đa ba hệ lịch hoặc nhóm ngày lễ, đồng thời chọn riêng tối đa ba trong số 22 lịch nghỉ lễ theo khu vực. [Phạm vi từng khu vực](../holiday-data.md) Khi lịch ngày lễ chưa đầy đủ, chế độ xem tháng và tuần cho biết năm và khu vực còn thiếu dữ liệu. Các ngày lễ đã ghi nhận vẫn hiển thị.
- Đọc tệp ICS trên máy ở chế độ chỉ đọc. Có thể thay đổi cách hiển thị thuộc tính ngày mà không sửa giá trị YAML.

## Yêu cầu và khả năng tương thích

Yêu cầu Obsidian 1.12.7 trở lên trên máy tính hoặc thiết bị di động. Tệp ICS trong Vault dùng được trên các nền tảng tương thích; đường dẫn ngoài Vault chỉ dùng trên máy tính. Một số lịch, bao gồm niên hiệu Nhật Bản, dùng dữ liệu lịch do môi trường chạy của Obsidian cung cấp.

## Cài đặt

### Plugin cộng đồng

Mở **Cài đặt → Phần mở rộng của bên thứ ba → Duyệt**, tìm **Chrono Notes**, chọn **Cài đặt** rồi **Kích hoạt**.

### Cài thủ công

Tải `chrono-notes-<version>.zip` từ [bản phát hành mới nhất](https://github.com/ZHYX91/obsidian-chrono-notes/releases/latest), giải nén vào `Vault/.obsidian/plugins/`. Thư mục `chrono-notes/` chứa `main.js`, `manifest.json` và `styles.css`. Tải lại Obsidian rồi bật plugin.

### Nâng cấp

Sao lưu và giữ lại `data.json`; chỉ thay các tệp của plugin. Chỉ xóa `data.json` khi thật sự muốn đặt lại tùy chọn.

## Cách sử dụng

Khi kho chưa lưu cài đặt Chrono Notes, ngôn ngữ giao diện Obsidian quyết định lựa chọn ban đầu. Tiếng Việt bật âm lịch Việt Nam, còn tiếng Trung và tiếng Hàn bật âm lịch tương ứng. Tiếng Nhật bật âm dương lịch truyền thống và lịch ngày lễ của Nhật Bản. Nếu môi trường chạy của Obsidian hỗ trợ, tiếng Ba Tư, tiếng Do Thái và tiếng Amhara lần lượt bật lịch Ba Tư (Hijri mặt trời), lịch Do Thái và lịch Ethiopia. Với tiếng Anh, các vùng được gợi ý xuất hiện đầu danh sách cài đặt để bạn tự bật. Bạn cũng có thể tự bật các mục khác được gợi ý theo ngôn ngữ. Đổi ngôn ngữ sau đó vẫn giữ các lựa chọn, kể cả những mục bạn đã tắt.

Lịch chính, bộ chọn tháng và hộp thoại ngày luôn dùng lịch Gregory. Đổi ngôn ngữ sẽ đổi tên tháng và cách hiển thị chữ số, không đổi hệ lịch. Hãy chọn tiện ích lịch riêng nếu cần hiển thị thêm thông tin từ lịch khác.

Để đến thẳng một ngày, chọn **Chuyển đến ngày** trong bảng lệnh rồi nhập ngày dương lịch, chẳng hạn `2026-07-19`.

**Trước khi thêm ICS**, lưu ý Chrono Notes hiển thị các sự kiện diễn ra một lần từ tệp cục bộ. Chuỗi sự kiện lặp (`RRULE`, `RDATE`) và các ngoại lệ (`RECURRENCE-ID`) được bỏ qua và đếm. Vì vậy, lịch có nhiều sự kiện lặp có thể hiển thị thiếu. Đường dẫn ngoài Vault chỉ dùng được trên máy tính.

Trong **Phần mở rộng và tích hợp**, bật **Hiển thị sự kiện ICS**. Ở mục **Nguồn ICS cục bộ**, nhập mỗi đường dẫn tệp trên một dòng (ví dụ: `Calendars/team.ics`), rồi chọn **Làm mới ngay**.

Chọn loại ghi chú, đường dẫn và mẫu trong phần cài đặt Chrono Notes, rồi mở lịch bằng biểu tượng bên hoặc chọn **Mở lịch** trong bảng lệnh. **Nhấp một lần chỉ chọn ngày, không tự tạo ghi chú.** Nhấp đúp hoặc nhấn Enter để mở hay tạo ghi chú. Nhấp phải để mở menu của ngày; nếu có sự kiện ICS, bạn có thể xem toàn bộ danh sách sự kiện từ menu này. Ctrl/Cmd+nhấp hoặc nhấp nút giữa sẽ mở ghi chú trong thẻ mới. Bật thêm lịch và nguồn ICS khi cần.

Trên màn hình cảm ứng, nhấn giữ một ngày để mở menu, rồi chọn thao tác mở hoặc tạo ghi chú ngày. Nếu không có menu xuất hiện, ghi chú sẽ được mở hoặc tạo khi bạn nhấc ngón tay. Nhấn giữ một mục tuần, tháng hoặc khoảng thời gian khác sẽ mở trực tiếp ghi chú tương ứng.

Chọn một ngày trong chế độ xem tháng để đọc trạng thái ghi chú, thông tin lịch, ngày lễ và toàn bộ sự kiện ICS kèm nguồn bên dưới lưới. Khi bật xác nhận tạo, hộp thoại cho biết đường dẫn đích và các ghi chú chu kỳ lớn hơn sẽ được tạo hoặc giữ lại.

### Hiển thị công việc trên lịch

Thêm công việc có ô đánh dấu vào ghi chú và ghi ngày kèm ký hiệu:

```markdown
- [ ] Gửi báo cáo tuần 📅 2026-10-20
- [ ] Chuẩn bị tài liệu 🛫 2026-10-18 ⏳ 2026-10-19 📅 2026-10-20
- [ ] Kiểm tra báo cáo ⏳ 2026-10-20 📅 2026-10-20
```

`🛫` là ngày bắt đầu, `⏳` là ngày dự kiến và `📅` là hạn chót. Dùng định dạng `YYYY-MM-DD`. Chế độ xem tuần hiển thị công việc có một trong các ngày này nằm trong tuần đang xem. Một công việc xuất hiện ở từng ngày khác nhau; nhiều ký hiệu cùng chỉ một ngày sẽ được gộp thành một mục. Vì vậy, công việc cuối trong ví dụ chỉ xuất hiện một lần vào ngày 20 tháng 10. Công việc không có ngày vẫn được tính vào tiến độ của ghi chú.

Trong chế độ xem tuần, dùng danh sách chọn hạn chót để chuyển sang một ngày khác của tuần đó. Trên máy tính, bạn cũng có thể kéo công việc có hạn chót vào ngày muốn chọn. Các thao tác này sửa hạn chót đã có trong ghi chú gốc.

Ô đánh dấu trong chế độ xem tuần thay đổi trạng thái công việc trong ghi chú nguồn. Khi đang cập nhật, ô đánh dấu, hạn chót và thao tác kéo của công việc đó bị vô hiệu hóa; lỗi hoặc cảnh báo lưu xuất hiện bên cạnh. Nếu chưa rõ kết quả, hãy kiểm tra ghi chú trước khi thử lại. Danh sách hơn 100 mục có nút “Công việc trước” và “Công việc tiếp theo”; tổng số vẫn tính đầy đủ.

### Ghi chú thập kỷ và thế kỷ

Chế độ xem thế kỷ mở tại năm đang chọn. Dùng **Thế kỷ này** để quay về thập niên hiện tại.

Bật loại ghi chú thập kỷ và thế kỷ trong cài đặt rồi chọn Thế kỷ trên thanh bên. Thập kỷ và thế kỷ có ô riêng. Nhấp một lần chỉ để chọn; nhấp đúp hoặc nhấn Enter để mở hay tạo ghi chú. Ctrl/Cmd+nhấp hoặc nhấp chuột giữa để mở thẻ mới; trên màn hình cảm ứng có thể nhấn giữ. Dấu trạng thái, tiến độ công việc và xem trước giống chế độ xem năm. Đường dẫn mặc định là `[diary]/DEC[s]` (2020s) cho thập kỷ và `[diary]/[C]CEN` (C21) cho thế kỷ.

Một thập kỷ có thể gồm 2020–2029; thế kỷ 21 gồm 2001–2100. `DEC` và `CEN` luôn xuất chữ số cố định, bất kể ngôn ngữ giao diện. Nên chọn thư mục theo thế kỷ HOẶC thập kỷ thay vì lồng cả hai. Những năm 2000 trải qua C20/C21 nhưng ghi chú thập kỷ thuộc C20 do bắt đầu năm 2000. Ghi chú hiện có không bị di chuyển tự động.

Các mẫu hỗ trợ `{{date:DEC[s]}}`, `{{date:[C]CEN}}` và `{{start:YYYY}}–{{end:YYYY}}`. Mọi mẫu ghi chú định kỳ đều có ngày đầu, ngày cuối và số ngày `{{days}}` tính cả hai đầu. Từng trang cài đặt nêu các chỗ giữ nội dung, ví dụ và biểu thức Templater tương ứng; quy tắc chung nằm tại Chung → Cài đặt mẫu.

### Ghi chú khoảng thời gian

Theo mặc định, ghi chú khoảng thời gian được lưu vào `Calendar/Range Notes`. Bạn có thể đổi thư mục trong **Cài đặt → Chrono Notes → Ghi chú khoảng thời gian**. Trên máy tính, kéo từ ngày bắt đầu đến một ngày kết thúc khác trong lịch tháng để tạo ghi chú. Trong menu của ngày, chọn **Tạo ghi chú khoảng thời gian**. Nếu dùng bảng lệnh, hãy chọn **Mở danh sách ghi chú khoảng thời gian**, rồi nhấn **Tạo ghi chú khoảng thời gian**. Khi tạo mới, khoảng thời gian phải gồm ít nhất hai ngày trên lịch. Nếu ngày đầu và ngày cuối bị đảo ngược, plugin sẽ tự xếp lại đúng thứ tự.

Để một ghi chú có sẵn xuất hiện trên lịch như một khoảng thời gian, thêm các thuộc tính sau vào đầu tệp Markdown:

```yaml
---
chrono-notes: interval
start: 2026-10-18
end: 2026-10-20
---
```

Dùng ngày đầy đủ theo định dạng `YYYY-MM-DD`, với ngày đầu không muộn hơn ngày cuối. Khoảng hiển thị bao gồm cả hai ngày. Ghi chú có sẵn cũng có thể dùng ngày giờ ISO đầy đủ, ít nhất gồm giờ và phút, hoặc mô tả khoảng thời gian trong cùng một ngày.

Ghi chú khoảng thời gian cần có hai thuộc tính `start` và `end` với ngày hợp lệ. Ghi chú do Chrono Notes tạo còn có `chrono-notes: interval`, vì thế được nhận diện ở bất kỳ đâu trong Vault.

Nếu thiếu thuộc tính `chrono-notes`, ghi chú chỉ được nhận diện trong phạm vi tìm ghi chú chưa đánh dấu đã cài đặt. Nếu thuộc tính có giá trị khác `interval`, ghi chú không được nhận diện. Plugin không tự sửa các ghi chú hiện có.

## Thiết lập

Trong mục **Chung**, bấm **Xem hướng dẫn** ở hàng **Hướng dẫn sử dụng**. Để báo sự cố, chọn **Báo lỗi**.

Bạn có thể chọn ngôn ngữ, ngày bắt đầu tuần, kiểu hiển thị ngày, đường dẫn và mẫu. Đổi ngôn ngữ dùng trong tên tệp không đổi tên ghi chú đã có; hãy kiểm tra bản xem trước đường dẫn. Có các mục riêng cho giao diện, công việc, thống kê, ghi chú khoảng thời gian và phần mở rộng.

Trong **Chrono Notes → Chung → Thao tác khi nhấp trong Obsidian**, bật **Tạo ghi chú định kỳ còn thiếu từ liên kết ngày**. Tùy chọn này mặc định tắt trong Vault mới. Khi nâng cấp, tùy chọn giữ nguyên thiết lập trước đó. Trong chế độ đọc hoặc xem trước trực tiếp, hãy mở liên kết như bình thường. Sửa văn bản liên kết không tạo ghi chú. Nếu Folder Nodes cũng xử lý liên kết chưa có đích, Chrono Notes được ưu tiên với các ghi chú định kỳ khớp mẫu. Tệp đã có vẫn mở như thường. Nếu tệp chưa tồn tại, ghi chú chỉ được tạo khi tên tệp hoặc các phần liên tiếp ở cuối đường dẫn khớp trọn vẹn với đúng một mẫu đang bật. Bí danh vẫn hiển thị như cũ. Obsidian xử lý như thường các loại đã tắt, đường dẫn chưa đủ hoặc không rõ đích và đường dẫn tương đối được ghi rõ.

Với mẫu ghi chú ngày `[Journal]/YYYY-MM-DD/YYYY-MM-DD`, cả `[[2026-11-19|Hôm nay]]` và `[[2026-11-19/2026-11-19]]` đều có thể tạo ghi chú ngày đó. `[[Meetings/2026-11-19]]` vẫn là liên kết thường. `[[2026-11-19#Plan]]` và `[[2026-11-19#^todo]]` tạo ghi chú phù hợp rồi chuyển phần tham chiếu đến tiêu đề hoặc khối cho Obsidian. `[[#Plan]]` trỏ vào ghi chú hiện tại.

## Giới hạn

- Nguồn ICS chỉ được đọc trên máy; plugin không tự tải lịch đăng ký từ xa. Mặc định mỗi lần làm mới chỉ đọc tối đa 32 nguồn và thông báo những nguồn bị bỏ qua do vượt giới hạn. Chuỗi sự kiện lặp (`RRULE`, `RDATE`) và các ngoại lệ (`RECURRENCE-ID`) được bỏ qua và đếm.
- Múi giờ được định nghĩa trong tệp có thể dùng các ngày chuyển giờ ghi rõ và một số quy tắc theo năm (`FREQ=YEARLY`). Nếu định nghĩa không hợp lệ, không được hỗ trợ hoặc quá phức tạp, các sự kiện dùng múi giờ đó sẽ bị bỏ qua và được báo lại. Xem quy tắc và giới hạn trong [tài liệu về ngày và múi giờ](../calendar-boundaries.md) bằng tiếng Anh.
- Không dự đoán lịch nghỉ chưa được công bố chính thức. Lịch bổ sung chỉ thay đổi cách hiển thị; tên ghi chú, điều hướng ngày và ngày của công việc vẫn dùng lịch Gregory. Phần mở rộng mà môi trường không hỗ trợ sẽ được ẩn.

## Quyền riêng tư và bảo mật

Plugin đọc ghi chú Markdown cần thiết và các tệp ICS đã chọn để tạo chỉ mục và hiển thị lịch. Không tải nội dung lên mạng và không cần tài khoản. Chỉ mục dẫn xuất nằm trong IndexedDB trên thiết bị và có thể xây dựng lại. Plugin không đọc bộ nhớ tạm; nó chỉ ghi ngày khi bạn chọn 'Sao chép ngày'.

## Phát triển

Dùng Node.js 24.19.0 và npm 11.17.0; chạy `npm ci` và `npm run check`. Xem [kiến trúc](../architecture.md) và [chiến lược kiểm thử](../testing-strategy.md).

## Hỗ trợ

Đặt câu hỏi trong [Discussions](https://github.com/ZHYX91/obsidian-chrono-notes/discussions), báo lỗi tái hiện được qua [Issues](https://github.com/ZHYX91/obsidian-chrono-notes/issues/new/choose) và gửi vấn đề bảo mật [riêng tư](https://github.com/ZHYX91/obsidian-chrono-notes/security/advisories/new). Đừng công khai dữ liệu riêng trong Vault.

## Giấy phép

[MIT](../../LICENSE) © ZhengYX

## Lời cảm ơn

Lấy cảm hứng từ [Calendar](https://github.com/liamcain/obsidian-calendar-plugin) và [Dust Calendar](https://github.com/a-nano-dust/dust-obsidian-calendar).
