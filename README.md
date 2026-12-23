# StatMate Manager

**Learning Management & Analytics** — ứng dụng quản lý người học độc lập dành riêng cho chủ sở hữu nền tảng **StatMate**.

Hai ứng dụng hoạt động tách biệt trên hai repository và hai tên miền Hosting khác nhau, nhưng **dùng chung một dự án Firebase**, **một Firebase Authentication** và **một cơ sở dữ liệu Cloud Firestore** hiện hữu:

- **StatMate** (người học): repository và website gốc giữ nguyên.
- **StatMate Manager** (chủ sở hữu): repository `StatMate-Manager`, site Hosting `statmate-manager` (`https://statmate-manager.web.app`, dự kiến tên miền tùy chỉnh `https://manage.statmate.vn`).

> Không tạo dự án Firebase thứ hai, không tạo cơ sở dữ liệu thứ hai, không sao chép dữ liệu người học sang nơi khác và không mở đăng ký công khai tài khoản Manager.

---

## 1. Cấu hình kết nối Firebase hiện hữu

1. Mở Firebase Console của dự án **StatMate** hiện có.
2. Trong *Project settings → General → Your apps*, đăng ký thêm một Web App mới tên **`StatMate Manager`** (trong cùng project đó).
3. Sao chép `.env.example` thành `.env.local` và điền thông tin client:

```env
VITE_FIREBASE_API_KEY="..."
VITE_FIREBASE_AUTH_DOMAIN="..."
VITE_FIREBASE_PROJECT_ID="..."
VITE_FIREBASE_STORAGE_BUCKET="..."
VITE_FIREBASE_MESSAGING_SENDER_ID="..."
VITE_FIREBASE_APP_ID="..."
VITE_FIREBASE_DATABASE_ID="" # Để trống nếu dùng (default); điền đúng ID nếu dùng database có tên riêng
```

4. Nếu repo `StatMate` gốc dùng tên bộ sưu tập khác với mặc định, cấu hình lại bằng các biến `VITE_COLLECTION_*` trong `.env.local` (xem `.env.example`).

---

## 2. Cấp quyền Manager cho chủ sở hữu (lần đầu)

Ứng dụng sử dụng danh bạ quyền bảo vệ **`admin_roles/{uid}`**. Người dùng thường không thể tự ghi hoặc đọc danh bạ này.

1. Đăng nhập một lần bằng tài khoản chủ sở hữu trên StatMate (hoặc lấy UID từ *Firebase Console → Authentication → Users*).
2. Mở *Firestore Database* (đúng Database ID mà StatMate sử dụng).
3. Tạo tài liệu tại đường dẫn `admin_roles/<UID_CHỦ_SỞ_HỮU>` với các trường:
   - `uid` (`string`): đúng UID của chủ sở hữu
   - `role` (`string`): `"manager"`
   - `enabled` (`boolean`): `true`
   - `createdAt` (`timestamp`): thời điểm tạo

---

## 3. Security Rules & Composite Indexes

- File đề xuất **`firestore.rules`** bảo vệ `admin_roles`, chỉ cho Manager đọc các bộ sưu tập hoạt động học tập được liệt kê rõ ràng, **chặn hoàn toàn quyền đọc `notes` / Sổ tay cá nhân**, và chỉ cho phép Manager cập nhật 4 trường hành chính (`className`, `semester`, `enrollmentStatus`, `updatedAt`).
- **Quan trọng:** Không ghi đè mù quáng lên rules đang chạy của StatMate. Hãy hợp nhất cẩn thận với rules gốc và kiểm thử bằng Firebase Emulator Suite trước khi triển khai.
- Triển khai indexes khi cần:

```bash
firebase deploy --only firestore:indexes
```

---

## 4. Triển khai lên Firebase Hosting độc lập (`statmate-manager`)

```bash
# 1. Cài đặt phụ thuộc & build production
npm install
npm run build

# 2. Sao chép .firebaserc.example thành .firebaserc và thay <EXISTING_STATMATE_FIREBASE_PROJECT_ID>

# 3. Tạo Hosting site mới trong CÙNG dự án Firebase (chỉ chạy một lần nếu site chưa tồn tại)
firebase hosting:sites:create statmate-manager --project <EXISTING_STATMATE_FIREBASE_PROJECT_ID>

# 4. Gắn deployment target "manager" vào site "statmate-manager"
firebase target:apply hosting manager statmate-manager --project <EXISTING_STATMATE_FIREBASE_PROJECT_ID>

# 5. Chỉ triển khai target manager (tuyệt đối không chạm vào site StatMate gốc)
firebase deploy --only hosting:manager --project <EXISTING_STATMATE_FIREBASE_PROJECT_ID>
```

### Authorized Domains & Custom Domain

- Vào *Firebase Console → Authentication → Settings → Authorized domains*, thêm **`statmate-manager.web.app`** (giữ nguyên toàn bộ domain hiện có của StatMate).
- Khi sẵn sàng dùng tên miền **`manage.statmate.vn`**, thêm domain trực tiếp trong *Firebase Hosting → site `statmate-manager` → Add custom domain* và cấu hình đúng bản ghi DNS do Firebase cung cấp.

---

## 5. Tạo repository GitHub riêng `StatMate-Manager`

Đảm bảo không commit `.env.local`, service account JSON, thông tin mật, `node_modules` hoặc dữ liệu học viên thật:

```bash
git init
git add .
git commit -m "feat: initial StatMate Manager application"
git branch -M main
git remote add origin https://github.com/<tai-khoan>/StatMate-Manager.git
git push -u origin main
```

---

## 6. Ghi chú về theo dõi hành vi

Xem file **`STATMATE_TRACKING_PATCH.md`** để đối chiếu các sự kiện cần có trong mã nguồn `StatMate` gốc (tách biệt login session với page refresh, active time vs elapsed time, không cộng trùng thời gian).
