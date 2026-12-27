import { useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { FALLBACK_LAPTOP_IMAGE, getErrorMessage, resolveImageUrl } from '../utils/format';

const ALLOWED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function ImageUrlField({
  label = 'Hình ảnh (nhập URL hoặc chọn file)',
  value,
  onChange,
  onUpload,
  onUploadingChange,
  placeholder = 'https://... hoặc chọn file ảnh từ máy',
  fallbackSrc = FALLBACK_LAPTOP_IMAGE,
}) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);

  const setUploadingState = (nextState) => {
    setUploading(nextState);
    onUploadingChange?.(nextState);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error('Chỉ hỗ trợ ảnh định dạng PNG, JPG, WEBP, GIF hoặc SVG.');
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Dung lượng file ảnh tối đa là 5MB.');
      return;
    }

    setUploadingState(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await onUpload({
          dataUrl: reader.result,
          filename: file.name,
        });
        onChange(res.image_url || '');
        toast.success(res.message || 'Tải ảnh lên thành công.');
      } catch (err) {
        toast.error(getErrorMessage(err, 'Không thể tải ảnh lên.'));
      } finally {
        setUploadingState(false);
      }
    };
    reader.onerror = () => {
      setUploadingState(false);
      toast.error('Không thể đọc file ảnh đã chọn.');
    };
    reader.readAsDataURL(file);
  };

  const previewUrl = resolveImageUrl(value);

  return (
    <div>
      <label className="block font-medium text-slate-700 mb-1">{label}</label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200"
        />
        <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer shrink-0">
          <ImagePlus className="w-4 h-4 text-primary-600" />
          <span>{uploading ? 'Đang tải...' : 'Chọn file'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      {previewUrl && (
        <div className="mt-2.5 flex items-center gap-3 p-2 rounded-xl border border-slate-200 bg-slate-50">
          <img
            src={previewUrl}
            alt="Xem trước hình ảnh"
            onError={(e) => {
              if (fallbackSrc) {
                e.currentTarget.src = fallbackSrc;
              }
            }}
            className="w-16 h-12 rounded-lg object-contain bg-white border border-slate-200 shrink-0 p-1"
          />
          <span className="text-xs text-slate-500 truncate flex-1">{value}</span>
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
            title="Xóa hình ảnh"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
