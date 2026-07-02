enum OrderPaymentStatus {
  UNPAID = 'UNPAID',
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REFUND_PENDING = 'REFUND_PENDING', // Đã thanh toán online, đang chờ hoàn tiền
  REFUNDED = 'REFUNDED',             // Đã hoàn tiền thành công
}

export default OrderPaymentStatus;
