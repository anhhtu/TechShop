export const money = (n) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';

export const STATUS = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã hủy',
};

export const METHOD = { COD: 'Thanh toán khi nhận hàng', BANK_QR: 'Chuyển khoản QR' };