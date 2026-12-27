-- ========================================================
-- Dữ liệu khởi tạo (Seed data) cho hệ thống Website Bán Laptop
-- Phù hợp với cấu trúc 12 bảng trong Doc/TL.docx
-- ========================================================

USE laptop_store_db;

-- 1. Thêm tài khoản mẫu (Mật khẩu mặc định là: 123456)
-- Hash bcrypt chuẩn của chuỗi "123456": $2a$10$M9E/A3JYZdmLpqzw0i4n4.H1wgBeTYy75lqLKFxbnVbDumlEPycd.
INSERT INTO staffs (name, email, password, phone, address) VALUES
('Quản trị viên', 'admin@laptop.com', '$2a$10$M9E/A3JYZdmLpqzw0i4n4.H1wgBeTYy75lqLKFxbnVbDumlEPycd.', '0912345678', 'Khu II, Đại học Cần Thơ, Đường 3/2, Ninh Kiều, Cần Thơ');

INSERT INTO customers (name, email, password, phone, address) VALUES
('Nguyễn Văn An', 'customer@gmail.com', '$2a$10$M9E/A3JYZdmLpqzw0i4n4.H1wgBeTYy75lqLKFxbnVbDumlEPycd.', '0987654321', 'Số 123, Đường 30/4, Ninh Kiều, Cần Thơ');

-- 2. Thêm nhà cung cấp mẫu (suppliers)
INSERT INTO suppliers (name, email, phone, address, is_active) VALUES
('Công ty TNHH Phân phối Công nghệ Viễn Sơn', 'sales@vienson.vn', '02838333999', '162B Bùi Thị Xuân, Quận 1, TP. Hồ Chí Minh', TRUE),
('Công ty Cổ phần Thế Giới Số (Digiworld)', 'contact@dgw.com.vn', '02839290059', '195-197 Nguyễn Thái Bình, Quận 1, TP. Hồ Chí Minh', TRUE),
('Nhà phân phối FPT Synnex', 'support@synnexfpt.com', '02473006666', 'Tòa nhà FPT, Cầu Giấy, Hà Nội', TRUE);

-- 3. Thêm thương hiệu (brands)
INSERT INTO brands (name, `desc`, img) VALUES
('Dell', 'Thương hiệu laptop nổi tiếng của Mỹ về độ bền bỉ, hiệu năng cao và dịch vụ bảo hành chu đáo.', '/uploads/brands/dell.svg'),
('Asus', 'Hãng laptop Đài Loan đa dạng mẫu mã từ dòng ZenBook cao cấp đến ROG/TUF Gaming đỉnh cao.', '/uploads/brands/asus.svg'),
('Apple', 'Dòng máy tính bảng và MacBook cao cấp sử dụng chip Apple Silicon (M-Series) với hiệu năng và thời lượng pin vượt trội.', '/uploads/brands/apple.svg'),
('Lenovo', 'Thương hiệu hàng đầu với dòng ThinkPad cho doanh nhân và Legion cho game thủ.', '/uploads/brands/lenovo.svg'),
('HP', 'Thương hiệu laptop phong phú với Pavilion thời trang, Envy cao cấp và OMEN gaming.', '/uploads/brands/hp.svg'),
('Acer', 'Thương hiệu phổ thông với tỷ lệ hiệu năng trên giá thành (P/P) rất tốt, nổi bật với Nitro và Aspire.', '/uploads/brands/acer.svg');

-- 4. Thêm danh mục (categories)
INSERT INTO categories (name, `desc`, img) VALUES
('Laptop Gaming', 'Dòng laptop chuyên dụng cho chơi game và tác vụ đồ họa nặng với GPU rời mạnh mẽ.', '/uploads/categories/gaming.svg'),
('Laptop Văn phòng & Sinh viên', 'Mỏng nhẹ, pin lâu, bàn phím êm ái tối ưu cho học tập và làm việc văn phòng.', '/uploads/categories/office.svg'),
('Laptop Đồ họa & Kỹ thuật', 'Màn hình chuẩn màu, cấu hình CPU và RAM mạnh mẽ cho render và xử lý hình ảnh 2D/3D.', '/uploads/categories/graphic.svg'),
('Ultrabook Cao cấp', 'Thiết kế sang trọng, siêu nhẹ, vỏ kim loại nguyên khối và màn hình độ phân giải cao.', '/uploads/categories/ultrabook.svg');

-- 5. Thêm sản phẩm mẫu (products)
INSERT INTO products (name, brand_id, category_id, price, cpu, ram, storage, gpu, screen, `desc`, image_url, stock_quantity, is_active) VALUES
('Asus TUF Gaming F15 FX507ZC4', 2, 1, 19490000.00, 'Intel Core i5-12500H', '16GB DDR4', '512GB NVMe SSD', 'RTX 3050 4GB', '15.6 inch FHD 144Hz IPS', 'Laptop gaming quốc dân, độ bền chuẩn quân đội, tản nhiệt mát mẻ.', 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=800&q=80', 15, TRUE),
('Dell XPS 13 Plus 9320', 1, 4, 38990000.00, 'Intel Core i7-1360P', '16GB LPDDR5', '1TB NVMe SSD', 'Intel Iris Xe', '13.4 inch 3.5K OLED Touch', 'Thiết kế tương lai với hàng phím cảm ứng điện dung và touchpad vô hình.', 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=800&q=80', 8, TRUE),
('MacBook Air 13 inch M2 2022', 3, 2, 23990000.00, 'Apple M2 8-core', '8GB Unified', '256GB SSD', 'Apple M2 8-core GPU', '13.6 inch Liquid Retina', 'Siêu mỏng nhẹ chỉ 1.24kg, pin lên đến 18 tiếng liên tục.', 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80', 20, TRUE),
('Lenovo Legion 5 16IRX9', 4, 1, 32490000.00, 'Intel Core i7-14650HX', '16GB DDR5', '1TB NVMe SSD', 'RTX 4060 8GB', '16.0 inch WQXGA 165Hz 100% sRGB', 'Laptop gaming cao cấp với khả năng tản nhiệt Legion Coldfront đỉnh cao.', 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=800&q=80', 10, TRUE),
('HP Pavilion 14-dv2075TU', 5, 2, 14290000.00, 'Intel Core i5-1235U', '8GB DDR4', '512GB SSD', 'Intel Iris Xe', '14.0 inch FHD IPS', 'Laptop học tập văn phòng thanh lịch, vỏ kim loại sáng bóng.', 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80', 25, TRUE),
('Acer Nitro V 15 ANV15-51', 6, 1, 21990000.00, 'Intel Core i5-13420H', '16GB DDR5', '512GB SSD', 'RTX 4050 6GB', '15.6 inch FHD 144Hz IPS', 'Hiệu năng gaming ấn tượng trong phân khúc giá phổ thông.', 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=800&q=80', 12, TRUE);

-- 6. Thêm đánh giá mẫu (feedback)
INSERT INTO feedback (customer_id, product_id, rating, comment) VALUES
(1, 1, 5, 'Máy chạy mượt, tản nhiệt tốt khi chơi game và làm đồ họa.'),
(1, 5, 4, 'Thiết kế gọn nhẹ, pin ổn định phù hợp cho sinh viên.');
