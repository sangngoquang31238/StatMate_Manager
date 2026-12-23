# StatMate Tracking Audit & Minimal Instrumentation Guide

> **Trạng thái kiểm tra:** Kho mã nguồn `StatMate` gốc **không có mặt** trong môi trường làm việc này. Do đó, các trường dữ liệu dưới đây là **cấu trúc chuẩn đề xuất** để bạn đối chiếu với mã nguồn `StatMate` hiện có và chỉ bổ sung phần còn thiếu (không tự suy diễn hoặc dựng lại lịch sử cũ chưa từng ghi nhận).

## 1. Bảng kiểm toán nguồn dữ liệu bắt buộc

| Chỉ số hiển thị trong Manager | Bộ sưu tập đề xuất | Trường cần có | Cách tính | Lưu ý chống đếm sai |
| --- | --- | --- | --- | --- |
| Phiên đăng nhập thành công | `learningSessions` | `uid`, `sessionType: "login"`, `startedAt`, `isRefreshRestored: false` | Đếm bản ghi `sessionType === 'login' && !isRefreshRestored` | Chỉ ghi sau khi `signInWithEmailAndPassword` / `signInWithPopup` thành công. **Không** ghi trong `onAuthStateChanged` khi F5 tải lại trang. |
| Phiên nền tảng & thời gian active | `learningSessions` | `uid`, `sessionType: "platform"`, `startedAt`, `lastActiveAt`, `endedAt`, `activeDurationSec`, `elapsedDurationSec` | Cộng `activeDurationSec` | Tạm dừng timer khi `document.hidden === true` hoặc không có tương tác quá ngưỡng (ví dụ 90 giây). |
| Lượt vào Learn / Practice / Challenge | `learningEvents` | `uid`, `eventType`, `module`, `timestamp` | Đếm theo `module` | Tách biệt khỏi lượt đăng nhập và lượt mở bài học. |
| Tiến độ từng bài học | `progress` | `uid`, `lessonId`, `lessonTitle`, `chapterId`, `chapterTitle`, `status`, `completionPct`, `visitCount`, `activeDurationSec`, `completedAt` | Đếm theo `eligibleLessons` | Không hardcode tổng số bài học; đọc từ bộ sưu tập `lessons` (`eligible && published`). |
| Kết quả Practice | `practiceAttempts` | `uid`, `exerciseId`, `exerciseTitle`, `mode` (`guided`/`independent`), `status`, `score`, `maxScore`, `accuracyPct`, `errorCategories`, `startedAt`, `submittedAt` | Tách theo trạng thái & `mode` | Phân biệt rõ `not_attempted`, `in_progress`, `submitted`, `completed`, `not_evaluated`. |
| Hoạt động Challenge | `challengeSessions` | `uid`, `activityType` (`strategic_thinking`/`observation_game`/`mock_exam`), `status`, `score`, `maxScore`, `accuracyPct`, `activeDurationSec`, `startedAt`, `completedAt` | Phân nhóm theo `activityType` | Không tạo điểm giả khi bài chưa chấm. |
| Đấu trường Duel Arena | `duelMatches` | `uid`, `opponentUid`, `result` (`win`/`loss`/`draw`), `playerScore`, `opponentScore`, `playedAt` | Đếm thắng / thua / hòa | Giữ read-only với client để bảo vệ tính toàn vẹn kết quả. |
| Huy hiệu | `badges` | `uid`, `title`, `description`, `awardedAt` | Đọc danh sách theo `uid` | Giữ read-only với Manager. |

## 2. Quy tắc tối thiểu khi vá nhánh tích hợp trên repo `StatMate`

1. Giữ nguyên 100% giao diện và điều hướng của người học (`Tổng quan`, `Learn`, `Practice`, `Challenge`, `Sổ tay`).
2. Không gửi dữ liệu `notes` / nội dung Sổ tay cá nhân sang bất kỳ bảng tổng hợp nào.
3. Dùng một bộ đếm active chung tránh cộng trùng thời gian giữa phiên `platform` cha và phiên `learn`/`practice`/`challenge` con.
4. Mọi dữ liệu lịch sử trước ngày triển khai bản vá sẽ hiển thị `"Chưa ghi nhận"` trên StatMate Manager thay vì dữ liệu ước lượng.
5. Tạo nhánh riêng (ví dụ `feat/learning-telemetry`) trên repo `StatMate`, kiểm thử bằng 2 tài khoản học viên trước khi merge.
