// Đảm bảo cột `img` tồn tại trên bảng `brands` và `categories` và đồng bộ ảnh mặc định ban đầu
// Phần được bổ sung

const pool = require('../config/db');

const DEFAULT_BRAND_IMAGES = [
  { key: 'dell', img: '/uploads/brands/dell.svg' },
  { key: 'asus', img: '/uploads/brands/asus.svg' },
  { key: 'apple', img: '/uploads/brands/apple.svg' },
  { key: 'lenovo', img: '/uploads/brands/lenovo.svg' },
  { key: 'hp', img: '/uploads/brands/hp.svg' },
  { key: 'acer', img: '/uploads/brands/acer.svg' },
];

const DEFAULT_CATEGORY_IMAGES = [
  { keywords: ['gaming'], img: '/uploads/categories/gaming.svg' },
  { keywords: ['văn phòng', 'van phong', 'sinh viên', 'sinh vien', 'office'], img: '/uploads/categories/office.svg' },
  { keywords: ['đồ họa', 'do hoa', 'kỹ thuật', 'ky thuat', 'graphic'], img: '/uploads/categories/graphic.svg' },
  { keywords: ['ultrabook', 'cao cấp', 'cao cap'], img: '/uploads/categories/ultrabook.svg' },
];

const hasColumn = async (tableName, columnName) => {
  const [rows] = await pool.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [tableName, columnName]
  );
  return rows.length > 0;
};

const ensureCatalogImageColumns = async () => {
  const brandsHasImg = await hasColumn('brands', 'img');
  if (!brandsHasImg) {
    await pool.query('ALTER TABLE brands ADD COLUMN img VARCHAR(255) NULL AFTER `desc`');
    const [brandRows] = await pool.query('SELECT id, name FROM brands WHERE img IS NULL');
    for (const row of brandRows) {
      const lowerName = String(row.name || '').toLowerCase();
      const matched = DEFAULT_BRAND_IMAGES.find((item) => lowerName.includes(item.key));
      if (matched) {
        await pool.query('UPDATE brands SET img = ? WHERE id = ?', [matched.img, row.id]);
      }
    }
  }

  const categoriesHasImg = await hasColumn('categories', 'img');
  if (!categoriesHasImg) {
    await pool.query('ALTER TABLE categories ADD COLUMN img VARCHAR(255) NULL AFTER `desc`');
    const [catRows] = await pool.query('SELECT id, name FROM categories WHERE img IS NULL');
    for (const row of catRows) {
      const lowerName = String(row.name || '').toLowerCase();
      const matched = DEFAULT_CATEGORY_IMAGES.find((item) =>
        item.keywords.some((kw) => lowerName.includes(kw))
      );
      if (matched) {
        await pool.query('UPDATE categories SET img = ? WHERE id = ?', [matched.img, row.id]);
      }
    }
  }
};

module.exports = {
  ensureCatalogImageColumns,
};
