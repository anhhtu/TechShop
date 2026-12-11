export const money = (n) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';

export const STATUS = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã hủy',
};

export const METHOD = { COD: 'Thanh toán khi nhận hàng', BANK_QR: 'Chuyển khoản QR' };

// Thông tin cửa hàng in trên hóa đơn: hãy sửa thành thông tin thật của bạn
export const SHOP = {
  name: 'TECHSHOP',
  address: '1 Trịnh Văn Bô, Xuân Phương, TP. Hà Nội',
  phone: '1900 0000',
  email: 'support@techshop.example',
  taxCode: '0123456789',
};

// Đọc số tiền thành chữ: 22990000 -> "Hai mươi hai triệu chín trăm chín mươi nghìn đồng"
const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function readTriple(n, full) {
  const tram = Math.floor(n / 100);
  const chuc = Math.floor((n % 100) / 10);
  const donvi = n % 10;
  const parts = [];
  if (tram > 0 || full) parts.push(`${DIGITS[tram]} trăm`);
  if (chuc > 1) parts.push(`${DIGITS[chuc]} mươi`);
  else if (chuc === 1) parts.push('mười');
  else if ((full || tram > 0) && donvi > 0) parts.push('lẻ');
  if (donvi > 0) {
    if (chuc > 1 && donvi === 1) parts.push('mốt');
    else if (chuc >= 1 && donvi === 5) parts.push('lăm');
    else parts.push(DIGITS[donvi]);
  }
  return parts.join(' ');
}

export function moneyToWords(value) {
  const n = Math.round(Number(value) || 0);
  if (n === 0) return 'Không đồng';
  const UNITS = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ'];
  const groups = [];
  for (let rest = n; rest > 0; rest = Math.floor(rest / 1000)) groups.push(rest % 1000);
  const words = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] === 0) continue;
    words.push(readTriple(groups[i], i < groups.length - 1) + UNITS[i]);
  }
  const s = `${words.join(' ')} đồng`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Màu nhãn trạng thái đơn hàng dùng chung cho mọi trang
export const STATUS_STYLE = {
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-200',
  CONFIRMED: 'bg-sky-50 text-sky-700 ring-sky-200',
  SHIPPING: 'bg-violet-50 text-violet-700 ring-violet-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-700 ring-rose-200',
};