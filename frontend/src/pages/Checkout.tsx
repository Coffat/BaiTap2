import { useState, useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { MaterialIcon } from "@/components/ui/MaterialIcon";
import { RootState, AppDispatch } from "@/store";
import { clearCart } from "@/features/cart/cartSlice";
import { formatVND } from "./ProductList";
import { isAxiosError } from "axios";
import { api } from "@/lib/api";
import { CashVNIcon, MomoIcon, VNPayIcon } from "@/icons";
import { fetchProfile } from "@/features/profile/profileSlice";
import { useToast } from "@/components/ui/ToastContext";
import { isValidMongoObjectId } from "@/lib/variant";
import { isValidVietnameseMobilePhone, normalizeVietnamesePhone } from "@/lib/phone";
import { AddressDto, fetchAddresses, formatAddressLine } from "@/features/address/addressApi";
import { VietnamAddressPicker } from "@/features/address/VietnamAddressPicker";
import { useShippingFee } from "@/hooks/useShippingFee";
import { MyVouchersModal } from "@/features/profile/MyVouchersModal";
import { CustomerVoucherDto, fetchMyVouchers } from "@/features/voucher/voucherApi";

export function Checkout() {
  const dispatch = useDispatch<AppDispatch>();
  const { items, subtotal } = useSelector((state: RootState) => state.cart);
  const navigate = useNavigate();
  const { showToast } = useToast();

  // Get user profile state
  const { profile, fetchStatus } = useSelector((state: RootState) => state.profile);

  // Form states
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [giftNote, setGiftNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "MOMO" | "VNPAY">("COD");
  const [savedAddresses, setSavedAddresses] = useState<AddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressBookStatus, setAddressBookStatus] = useState<"idle" | "loading">("idle");
  const [streetLine, setStreetLine] = useState("");
  const [toDistrictId, setToDistrictId] = useState<number | null>(null);
  const [toWardCode, setToWardCode] = useState<string | null>(null);
  const [initialProvince, setInitialProvince] = useState<string | undefined>(undefined);
  const [initialDistrict, setInitialDistrict] = useState<string | undefined>(undefined);
  const [initialWard, setInitialWard] = useState<string | undefined>(undefined);

  // Coupon states
  const reduxCouponCode = useSelector((state: RootState) => state.cart.couponCode);
  const [couponCode, setCouponCode] = useState(reduxCouponCode || "");
  const [couponApplied, setCouponApplied] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [showVouchersModal, setShowVouchersModal] = useState(false);
  const [userVouchers, setUserVouchers] = useState<CustomerVoucherDto[]>([]);

  // Points states
  const [pointsInput, setPointsInput] = useState<number | "">("");
  const [pointsApplied, setPointsApplied] = useState(0);
  const [pointsError, setPointsError] = useState<string | null>(null);

  // Fetch profile on mount if idle
  useEffect(() => {
    if (fetchStatus === "idle") {
      dispatch(fetchProfile());
    }
  }, [dispatch, fetchStatus]);

  // Autofill form fields when profile is loaded
  useEffect(() => {
    if (profile) {
      if (profile.fullName && !fullName) setFullName(profile.fullName);
      if (profile.phone && !phone) setPhone(normalizeVietnamesePhone(profile.phone));
    }
  }, [profile]);

  useEffect(() => {
    const loadSavedAddresses = async () => {
      if (!profile) return;
      setAddressBookStatus("loading");
      try {
        const data = await fetchAddresses();
        setSavedAddresses(data);
        const defaultAddress = data.find((item) => item.isDefault);
        if (defaultAddress) {
          const formatted = formatAddressLine(defaultAddress);
          setAddress((current) => current || formatted);
          setSelectedAddressId((current) => current || defaultAddress._id);
          setInitialProvince(defaultAddress.city);
          setInitialDistrict(defaultAddress.district);
          setInitialWard(defaultAddress.ward);
        }
      } catch (err) {
        if (isAxiosError(err) && (err.response?.status === 401 || err.response?.status === 403)) {
          navigate("/login", { replace: true });
          return;
        }
        console.error("Load saved addresses error", err);
      } finally {
        setAddressBookStatus("idle");
      }
    };

    void loadSavedAddresses();
  }, [profile, navigate]);

  // Flow states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // GHN Shipping Fee Hook
  const { shippingFee: shippingCost, isLoading: isCalculatingShipping, error: shippingError } = useShippingFee({
    toDistrictId,
    toWardCode,
    subtotal
  });

  // Tính toán giới hạn điểm
  const pointsAvailable = profile?.points || 0;
  const maxPointsAllowed = Math.floor((subtotal * 0.5) / 1000); // Tối đa 50% giá trị đơn hàng
  const maxPointsCanUse = Math.min(pointsAvailable, maxPointsAllowed);
  const pointsDiscount = pointsApplied * 1000;

  const finalPrice = Math.max(0, subtotal + shippingCost - discountAmount - pointsDiscount);

  const handleResolvedAreaChange = useCallback(
    (parts: { province?: string; district?: string; ward?: string; provinceCode?: number | null; districtCode?: number | null; wardCode?: string | null }) => {
      setToDistrictId(parts.districtCode ?? null);
      setToWardCode(parts.wardCode ?? null);
      
      setAddress((current) => {
        const fallbackStreet = current.split(",")[0]?.trim() || "";
        const street = streetLine.trim() || fallbackStreet;
        const next = [street, parts.ward, parts.district, parts.province].filter(Boolean).join(", ");
        return next || current;
      });
    },
    [streetLine]
  );

  const handleApplyCoupon = async (codeToApply?: string | React.MouseEvent) => {
    const code = typeof codeToApply === "string" ? codeToApply.trim() : couponCode.trim();
    if (!code) return;
    setCouponError(null);
    try {
      const response = await api.post("/api/v1/vouchers/validate", {
        code,
        orderTotal: subtotal,
      });
      if (response.data.success && response.data.data) {
        setDiscountAmount(response.data.data.discountAmount);
        setCouponApplied(true);
        if (code !== couponCode) {
          setCouponCode(code);
        }
        showToast("Áp dụng mã giảm giá thành công!", "success");
      } else {
        setCouponError(response.data.message || "Mã không hợp lệ.");
      }
    } catch (err: any) {
      console.error(err);
      let errMsg = "Mã giảm giá không hợp lệ hoặc đã hết hạn.";
      if (isAxiosError(err)) {
        const body = err.response?.data as { message?: string };
        errMsg = body?.message || errMsg;
      }
      setCouponError(errMsg);
    }
  };

  useEffect(() => {
    if (reduxCouponCode && !couponApplied && discountAmount === 0 && !couponError) {
      void handleApplyCoupon(reduxCouponCode);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduxCouponCode]);

  const openVouchersModal = async () => {
    setShowVouchersModal(true);
    try {
      const data = await fetchMyVouchers();
      setUserVouchers(data.items);
    } catch (err) {
      console.error("Failed to fetch vouchers", err);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponCode("");
    setCouponApplied(false);
    setDiscountAmount(0);
    setCouponError(null);
  };

  const handleApplyPoints = () => {
    setPointsError(null);
    const pts = Number(pointsInput);
    if (!pts || pts <= 0) {
      setPointsError("Vui lòng nhập số điểm hợp lệ.");
      return;
    }
    if (pts > pointsAvailable) {
      setPointsError(`Bạn chỉ có ${pointsAvailable} điểm.`);
      return;
    }
    if (pts > maxPointsAllowed) {
      setPointsError(`Bạn chỉ được dùng tối đa ${maxPointsAllowed} điểm cho đơn hàng này.`);
      return;
    }
    setPointsApplied(pts);
    showToast(`Áp dụng thành công ${pts} điểm!`, "success");
  };

  const handleUseMaxPoints = () => {
    setPointsError(null);
    if (maxPointsCanUse <= 0) {
      setPointsError("Không có điểm nào có thể sử dụng cho đơn hàng này.");
      return;
    }
    setPointsInput(maxPointsCanUse);
    setPointsApplied(maxPointsCanUse);
    showToast(`Áp dụng tối đa ${maxPointsCanUse} điểm thành công!`, "success");
  };

  const handleRemovePoints = () => {
    setPointsInput("");
    setPointsApplied(0);
    setPointsError(null);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      showToast("Vui lòng điền đầy đủ thông tin giao hàng.", "warning");
      return;
    }

    const normalizedPhone = normalizeVietnamesePhone(phone);
    if (!isValidVietnameseMobilePhone(normalizedPhone)) {
      showToast("Số điện thoại không hợp lệ. Vui lòng nhập dạng 0901234567.", "warning");
      return;
    }

    const invalidItems = items.filter((item) => !isValidMongoObjectId(item.variantId));
    if (invalidItems.length > 0) {
      showToast(
        "Giỏ hàng có sản phẩm không hợp lệ. Vui lòng xóa và thêm lại từ trang chi tiết sản phẩm.",
        "warning"
      );
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Sync cart to backend
      const syncedItems = items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      }));
      
      const syncResponse = await api.post("/api/v1/orders/cart/sync", {
        items: syncedItems,
      });
      
      const { cartId } = syncResponse.data.data;

      // 2. Place order
      const orderResponse = await api.post("/api/v1/orders", {
        cartId,
        recipientInfo: {
          fullName: fullName.trim(),
          phone: normalizedPhone,
          deliveryNote: address.trim(),
        },
        deliveryAddressId: selectedAddressId || undefined,
        paymentMethod,
        note: giftNote.trim(),
        voucherCode: couponApplied ? couponCode.trim() : undefined,
        pointsToUse: pointsApplied > 0 ? pointsApplied : undefined,
      });

      const orderData = orderResponse.data.data;
      const orderId = orderData._id;

      if (paymentMethod === "MOMO" || paymentMethod === "VNPAY") {
        const createPaymentEndpoint =
          paymentMethod === "MOMO" ? "/api/v1/payments/momo/create" : "/api/v1/payments/vnpay/create";
        const processResponse = await api.post(createPaymentEndpoint, { orderId });
        const processResult = processResponse.data.data;
        const redirectUrl = processResult?.payUrl || processResult?.paymentUrl;
        if (!redirectUrl) {
          throw new Error(
            `Không thể tạo liên kết thanh toán trực tuyến ${paymentMethod === "MOMO" ? "MoMo" : "VNPay"}.`
          );
        }
        window.location.href = redirectUrl;
      } else {
        dispatch(clearCart());
        navigate(`/order-success/${orderId}`);
      }
    } catch (err: unknown) {
      console.error("Checkout submit error:", err);
      let message = "Có lỗi xảy ra trong quá trình thanh toán. Vui lòng thử lại.";
      if (isAxiosError(err)) {
        const body = err.response?.data as {
          message?: string;
          errors?: { message?: string }[];
        };
        const fieldMessages = body?.errors?.map((e) => e.message).filter(Boolean).join(" ");
        message = fieldMessages || body?.message || err.message || message;
      } else if (err instanceof Error) {
        message = err.message;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (fetchStatus === "loading" || fetchStatus === "idle") {
    return (
      <div className="min-h-screen bg-lavender-mist pt-32 pb-20 flex items-center justify-center motion-safe:animate-fade-in">
        <div className="mx-auto max-w-lg px-4 text-center">
          <div className="glass-panel p-10 rounded-[32px] shadow-[0_10px_40px_rgba(49,27,146,0.06)] relative overflow-hidden flex flex-col items-center">
            <div className="relative w-16 h-16 mb-6 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-primary/20 animate-pulse"></div>
              <div className="absolute inset-0 rounded-full border-4 border-t-primary border-r-transparent border-b-transparent border-l-transparent animate-spin"></div>
              <MaterialIcon name="lock" className="text-primary text-[28px] animate-pulse" />
            </div>
            <h3 className="font-hero-display text-xl font-bold text-deep-plum mb-2">Đang xác thực thông tin</h3>
            <p className="text-midnight-purple/60 text-sm">Vui lòng chờ trong giây lát...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-lavender-mist pt-32 pb-20 flex items-center justify-center motion-safe:animate-fade-in">
        <div className="mx-auto max-w-xl px-4 text-center">
          <div className="glass-panel p-8 sm:p-10 rounded-[32px] shadow-[0_15px_45px_rgba(49,27,146,0.08)] border-white/80 relative overflow-hidden group">
            
            {/* Decorative background glow */}
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-colors duration-700"></div>
            <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-[#ff758c]/10 rounded-full blur-3xl group-hover:bg-[#ff758c]/20 transition-colors duration-700"></div>
            
            {/* Shield Icon container with pulsing ring */}
            <div className="relative mx-auto w-20 h-20 mb-6 bg-pure-ivory/80 rounded-3xl flex items-center justify-center shadow-md border border-crystal-border flex-shrink-0 transition-transform duration-500 group-hover:scale-110">
              <div className="absolute inset-0 rounded-3xl border-2 border-primary/30 animate-ping opacity-75"></div>
              <MaterialIcon name="lock_person" className="text-primary text-[40px]" />
            </div>

            {/* Content */}
            <h1 className="font-hero-display text-2xl sm:text-3xl font-bold text-deep-plum mb-3 tracking-tight">
              Yêu Cầu Đăng Nhập
            </h1>
            <p className="text-midnight-purple/80 text-sm sm:text-base leading-relaxed mb-8 max-w-md mx-auto">
              Để bảo mật thông tin đơn hàng và tiếp tục các bước thanh toán, vui lòng đăng nhập tài khoản UTESHOP của bạn.
            </p>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link 
                to="/login?redirect=/checkout" 
                className="w-full sm:w-auto btn-hero-cta-gradient px-8 py-3.5 rounded-full font-bold shadow-md flex items-center justify-center gap-2 hover-lift active-press"
              >
                <MaterialIcon name="login" className="text-[20px]" />
                Đăng nhập ngay
              </Link>
              <Link 
                to="/cart" 
                className="w-full sm:w-auto px-8 py-3.5 rounded-full font-semibold border border-crystal-border bg-pure-ivory/60 text-deep-plum hover:bg-pure-ivory/95 transition flex items-center justify-center gap-2 shadow-sm hover-lift active-press"
              >
                <MaterialIcon name="shopping_cart" className="text-[20px] text-dusk-gray" />
                Quay lại giỏ hàng
              </Link>
            </div>
            
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-lavender-mist pt-32 pb-20 flex items-center justify-center motion-safe:animate-fade-in">
        <div className="mx-auto max-w-lg px-4 text-center">
          <div className="glass-panel p-10 rounded-[32px] shadow-[0_10px_40px_rgba(49,27,146,0.06)] relative overflow-hidden">
            <h1 className="font-hero-display text-2xl font-bold text-deep-plum mb-4">Không có sản phẩm để thanh toán</h1>
            <p className="text-midnight-purple/80 mb-6">Hãy thêm bó hoa vào giỏ hàng trước khi tiếp tục nhé!</p>
            <Link to="/products" className="btn-hero-cta-gradient px-8 py-3 rounded-full font-bold inline-block hover-lift active-press">
              Khám Phá Hoa Tươi
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-lavender-mist pt-28 pb-20 motion-safe:animate-fade-in">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Header Title */}
        <div className="mb-8">
          <h1 className="font-hero-display text-4xl font-bold text-deep-plum">Xác Nhận Đặt Hàng</h1>
          <p className="text-dusk-gray text-sm mt-1">Vui lòng kiểm tra lại thông tin nhận hoa của bạn</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Delivery Form */}
          <div className="lg:col-span-7 space-y-6">
            
            <form onSubmit={handlePlaceOrder} className="glass-panel p-6 sm:p-8 rounded-[2rem] shadow-[0_10px_35px_rgba(49,27,146,0.04)] border-white/60 space-y-6 motion-safe:animate-fade-up">
              
              <h2 className="font-hero-display text-2xl font-bold text-deep-plum pb-3 border-b border-crystal-border/60 flex items-center gap-2">
                <MaterialIcon name="local_shipping" className="text-primary text-[24px]" />
                Thông tin giao hàng
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Full name input */}
                <div>
                  <label className="text-xs font-semibold text-dusk-gray block mb-1.5">Họ và tên người nhận</label>
                  <div className="flex items-center gap-2 rounded-xl border border-crystal-border bg-pure-ivory/90 px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-primary/30 transition">
                    <MaterialIcon name="person" className="text-[18px] text-dusk-gray" />
                    <input
                      type="text"
                      required
                      placeholder="Nguyễn Văn A"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-transparent text-sm text-deep-plum outline-none"
                    />
                  </div>
                </div>

                {/* Phone input */}
                <div>
                  <label className="text-xs font-semibold text-dusk-gray block mb-1.5">Số điện thoại liên lạc</label>
                  <div className="flex items-center gap-2 rounded-xl border border-crystal-border bg-pure-ivory/90 px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-primary/30 transition">
                    <MaterialIcon name="phone" className="text-[18px] text-dusk-gray" />
                    <input
                      type="tel"
                      required
                      placeholder="0901234567"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
                      onBlur={() => setPhone((current) => normalizeVietnamesePhone(current))}
                      className="w-full bg-transparent text-sm text-deep-plum outline-none"
                    />
                  </div>
                </div>

              </div>

              {/* Address input */}
              <div>
                <label className="text-xs font-semibold text-dusk-gray block mb-1.5">Địa chỉ nhận hoa chính xác</label>
                {savedAddresses.length > 0 ? (
                  <div className="mb-3">
                    <p className="mb-2 text-xs font-semibold text-midnight-purple">Chọn từ sổ địa chỉ đã lưu</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {savedAddresses.map((savedAddress) => {
                        const formattedAddress = formatAddressLine(savedAddress);
                        const active = selectedAddressId === savedAddress._id;
                        return (
                          <button
                            key={savedAddress._id}
                            type="button"
                            onClick={() => {
                              setSelectedAddressId(savedAddress._id);
                              setAddress(formattedAddress);
                              setStreetLine(savedAddress.street ?? formattedAddress.split(",")[0] ?? "");
                              setInitialProvince(savedAddress.city);
                              setInitialDistrict(savedAddress.district);
                              setInitialWard(savedAddress.ward);
                            }}
                            className={`rounded-xl border px-3 py-2 text-left transition ${
                              active
                                ? "border-primary bg-soft-amethyst/30"
                                : "border-crystal-border bg-pure-ivory/70 hover:bg-pure-ivory/95"
                            }`}
                          >
                            <p className="text-xs font-semibold text-midnight-purple">
                              {savedAddress.label || "Địa chỉ giao hàng"}
                              {savedAddress.isDefault ? " (Mặc định)" : ""}
                            </p>
                            <p className="mt-1 line-clamp-2 text-xs text-dusk-gray">{formattedAddress}</p>
                          </button>
                        );
                      })}
                    </div>
                    {addressBookStatus === "loading" ? (
                      <p className="mt-2 text-xs text-dusk-gray">Đang tải sổ địa chỉ...</p>
                    ) : null}
                  </div>
                ) : null}
                <div className="hidden">
                  <VietnamAddressPicker 
                    onResolvedChange={handleResolvedAreaChange} 
                    initialProvinceName={initialProvince}
                    initialDistrictName={initialDistrict}
                    initialWardName={initialWard}
                  />
                  <div className="mt-2">
                    <label className="mb-1 block text-xs font-medium text-dusk-gray">Số nhà, tên đường</label>
                    <input
                      value={streetLine}
                      onChange={(e) => setStreetLine(e.target.value)}
                      placeholder="Ví dụ: 25 Nguyễn Huệ"
                      className="w-full rounded-xl border border-crystal-border bg-pure-ivory/90 px-3 py-2.5 text-sm text-deep-plum outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-crystal-border bg-pure-ivory/50 px-3.5 py-2.5 transition">
                  <MaterialIcon name="location_on" className="text-[18px] text-dusk-gray mt-0.5" />
                  <textarea
                    required
                    readOnly
                    rows={2}
                    placeholder="Vui lòng chọn địa chỉ từ sổ địa chỉ ở trên"
                    value={address}
                    className="w-full bg-transparent text-sm text-deep-plum outline-none resize-none cursor-not-allowed"
                  />
                </div>
                {savedAddresses.length === 0 && addressBookStatus !== "loading" ? (
                  <p className="mt-2 text-xs text-error font-medium">
                    Bạn chưa có địa chỉ giao hàng nào. Vui lòng thêm địa chỉ trong trang Hồ sơ trước khi thanh toán.
                  </p>
                ) : null}
                {savedAddresses.length > 0 && selectedAddressId && (!toDistrictId || !toWardCode) && !isCalculatingShipping ? (
                  <p className="mt-2 text-xs text-amber-600 font-medium bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                    <MaterialIcon name="warning" className="text-[14px] inline align-text-bottom mr-1" />
                    Địa chỉ này chưa có Quận/Huyện (hoặc không khớp với chuẩn giao hàng). Vui lòng vào trang Hồ sơ để Cập nhật lại địa chỉ, nếu không phí ship không thể tính và đơn hàng không thể đặt!
                  </p>
                ) : null}
              </div>

              {/* Message Note input */}
              <div>
                <label className="text-xs font-semibold text-dusk-gray block mb-1.5">Lời nhắn ghi trên thiệp hoa (Mễn phí)</label>
                <div className="flex items-start gap-2 rounded-xl border border-crystal-border bg-pure-ivory/90 px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-primary/30 transition">
                  <MaterialIcon name="card_giftcard" className="text-[18px] text-dusk-gray mt-0.5" />
                  <textarea
                    rows={3}
                    placeholder="Chúc mừng sinh nhật mẹ kính yêu! Mong mẹ luôn tươi trẻ như những đóa hoa này."
                    value={giftNote}
                    onChange={(e) => setGiftNote(e.target.value)}
                    className="w-full bg-transparent text-sm text-deep-plum outline-none resize-none"
                  />
                </div>
              </div>

              {/* Payment Methods */}
              <div className="pt-4 border-t border-crystal-border/60">
                <label className="text-xs font-semibold text-dusk-gray block mb-3">Phương thức thanh toán</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Tiền mặt (COD) */}
                  <label
                    className={`rounded-2xl border p-4 flex items-center gap-3.5 cursor-pointer relative overflow-hidden select-none hover-lift active-press ${
                      paymentMethod === "COD"
                        ? "bg-soft-amethyst/20 border-primary shadow-[0_4px_12px_rgba(49,27,146,0.06)]"
                        : "bg-pure-ivory/50 border-crystal-border hover:bg-pure-ivory/80"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payMethod"
                      checked={paymentMethod === "COD"}
                      onChange={() => setPaymentMethod("COD")}
                      className="accent-primary w-4 h-4 cursor-pointer"
                    />
                    <div className="flex-shrink-0 flex items-center justify-center bg-white rounded-xl p-1 shadow-sm border border-crystal-border/30">
                      <CashVNIcon size={44} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-deep-plum truncate">Tiền mặt (COD)</p>
                      <p className="text-xs text-dusk-gray mt-0.5 truncate">Thanh toán trực tiếp khi nhận hoa</p>
                    </div>
                  </label>

                  {/* MoMo Pay */}
                  <label
                    className={`rounded-2xl border p-4 flex items-center gap-3.5 cursor-pointer relative overflow-hidden select-none hover-lift active-press ${
                      paymentMethod === "MOMO"
                        ? "bg-soft-amethyst/20 border-primary shadow-[0_4px_12px_rgba(49,27,146,0.06)]"
                        : "bg-pure-ivory/50 border-crystal-border hover:bg-pure-ivory/80"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payMethod"
                      checked={paymentMethod === "MOMO"}
                      onChange={() => setPaymentMethod("MOMO")}
                      className="accent-primary w-4 h-4 cursor-pointer"
                    />
                    <div className="flex-shrink-0 flex items-center justify-center bg-white rounded-xl p-1 shadow-sm border border-crystal-border/30">
                      <MomoIcon size={44} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-deep-plum truncate">Ví Điện Tử MoMo</p>
                      <p className="text-xs text-dusk-gray mt-0.5 truncate">Thanh toán siêu tốc qua ví MoMo</p>
                    </div>
                  </label>

                  {/* VNPay Pay */}
                  <label
                    className={`rounded-2xl border p-4 flex items-center gap-3.5 cursor-pointer relative overflow-hidden select-none hover-lift active-press ${
                      paymentMethod === "VNPAY"
                        ? "bg-soft-amethyst/20 border-primary shadow-[0_4px_12px_rgba(49,27,146,0.06)]"
                        : "bg-pure-ivory/50 border-crystal-border hover:bg-pure-ivory/80"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payMethod"
                      checked={paymentMethod === "VNPAY"}
                      onChange={() => setPaymentMethod("VNPAY")}
                      className="accent-primary w-4 h-4 cursor-pointer"
                    />
                    <div className="flex-shrink-0 flex items-center justify-center bg-white rounded-xl p-1 shadow-sm border border-crystal-border/30">
                      <VNPayIcon size={44} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-deep-plum truncate">Cổng Ví VNPay</p>
                      <p className="text-xs text-dusk-gray mt-0.5 truncate">Thanh toán VNPay QR & Thẻ nội địa</p>
                    </div>
                  </label>

                </div>
              </div>

              {shippingError && (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-4 text-sm text-amber-600 flex items-center gap-2.5">
                  <MaterialIcon name="warning" className="text-amber-500 text-[20px]" />
                  <span className="font-medium">{shippingError}</span>
                </div>
              )}

              {error && (
                <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-4 text-sm text-rose-600 flex items-center gap-2.5">
                  <MaterialIcon name="error" className="text-rose-500 text-[20px]" />
                  <span className="font-medium">{error}</span>
                </div>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={loading || isCalculatingShipping || !toDistrictId || !toWardCode}
                className="w-full btn-hero-cta-gradient py-4 rounded-full font-bold tracking-wide text-lg shadow-md flex items-center justify-center gap-2 hover-lift active-press disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-pure-ivory border-t-transparent"></div>
                    Đang thiết lập đơn hàng...
                  </>
                ) : isCalculatingShipping ? (
                  <>
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-pure-ivory border-t-transparent"></div>
                    Đang tính phí vận chuyển...
                  </>
                ) : (
                  <>
                    <MaterialIcon name="shopping_bag" />
                    Xác Nhận Đặt Hàng ({formatVND(finalPrice)})
                  </>
                )}
              </button>

            </form>

          </div>

          {/* Right Column: Order items summary review */}
          <div className="lg:col-span-5 space-y-6">
            
            <div className="glass-panel p-6 rounded-[2rem] shadow-[0_10px_35px_rgba(49,27,146,0.04)] border-white/60 motion-safe:animate-fade-up">
              
              <h2 className="font-hero-display text-xl font-bold text-deep-plum pb-3 border-b border-crystal-border/60 mb-4 flex items-center gap-2">
                <MaterialIcon name="assignment" className="text-primary text-[20px]" />
                Đơn hàng tuyển chọn
              </h2>

              <ul className="space-y-4 max-h-[320px] overflow-y-auto pr-1">
                {items.map((item) => (
                  <li key={`${item.productId}-${item.variantId}`} className="flex items-center gap-3.5">
                    <div className="w-12 h-14 rounded-lg overflow-hidden border border-crystal-border bg-soft-amethyst/10 flex-shrink-0">
                      <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-semibold text-deep-plum truncate">{item.name}</h4>
                      <p className="text-xs text-dusk-gray mt-0.5">SL: {item.quantity} × Kích cỡ {item.variantName}</p>
                    </div>
                    <span className="text-sm font-bold text-deep-plum">{formatVND(item.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>

              <div className="h-px bg-crystal-border/60 my-5"></div>

              {/* Coupon Code Input Block */}
              <div className="bg-pure-ivory/50 rounded-2xl p-4 my-4 border border-crystal-border/40 space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-deep-plum flex items-center gap-1">
                    <MaterialIcon name="redeem" className="text-primary text-[15px]" />
                    Mã giảm giá
                  </label>
                  <button
                    type="button"
                    onClick={openVouchersModal}
                    className="text-xs font-bold text-primary hover:text-deep-plum transition flex items-center gap-1"
                  >
                    Chọn Voucher <MaterialIcon name="arrow_forward_ios" className="text-[10px]" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Nhập mã giảm giá..."
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    disabled={couponApplied}
                    className="flex-1 bg-pure-ivory border border-crystal-border text-sm px-3.5 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 font-semibold"
                  />
                  {couponApplied ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="bg-rose-500 hover:bg-rose-600 text-pure-ivory text-xs font-bold px-4 py-2.5 rounded-xl active-press transition cursor-pointer"
                    >
                      Hủy bỏ
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={!couponCode.trim()}
                      className="bg-deep-plum hover:bg-primary disabled:bg-dusk-gray/30 text-pure-ivory text-xs font-bold px-4 py-2.5 rounded-xl active-press disabled:opacity-50 transition cursor-pointer"
                    >
                      Áp dụng
                    </button>
                  )}
                </div>
                {couponError && (
                  <p className="text-xs text-error font-semibold flex items-center gap-1">
                    <MaterialIcon name="error" className="text-xs text-error" />
                    {couponError}
                  </p>
                )}
                {couponApplied && (
                  <p className="text-xs text-[#059669] font-bold flex items-center gap-1">
                    <MaterialIcon name="check_circle" className="text-xs text-[#059669]" />
                    Áp dụng thành công! Giảm {formatVND(discountAmount)}
                  </p>
                )}
              </div>

              {/* Points Usage Block */}
              <div className="bg-pure-ivory/50 rounded-2xl p-4 my-4 border border-crystal-border/40 space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-deep-plum flex items-center gap-1">
                    <MaterialIcon name="stars" className="text-primary text-[15px]" />
                    Sử dụng điểm tích lũy
                  </label>
                  <span className="text-xs font-semibold text-dusk-gray bg-white px-2 py-1 rounded-md border border-crystal-border/50 shadow-sm">
                    Hiện có: <span className="text-primary font-bold">{pointsAvailable}</span> điểm
                  </span>
                </div>
                <p className="text-[11px] text-dusk-gray leading-tight">
                  1 điểm = 1.000đ. Tối đa dùng 50% giá trị đơn hàng ({maxPointsAllowed} điểm).
                </p>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <input
                      type="number"
                      placeholder="Nhập số điểm..."
                      value={pointsInput}
                      onChange={(e) => setPointsInput(e.target.value ? Number(e.target.value) : "")}
                      disabled={pointsApplied > 0}
                      className="w-full bg-pure-ivory border border-crystal-border text-sm px-3.5 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 font-semibold"
                    />
                    {!pointsApplied && (
                      <button
                        type="button"
                        onClick={handleUseMaxPoints}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase tracking-wider bg-soft-amethyst/30 text-primary px-2 py-1 rounded-md hover:bg-soft-amethyst/50 transition cursor-pointer"
                      >
                        Dùng tối đa
                      </button>
                    )}
                  </div>
                  {pointsApplied > 0 ? (
                    <button
                      type="button"
                      onClick={handleRemovePoints}
                      className="bg-rose-500 hover:bg-rose-600 text-pure-ivory text-xs font-bold px-4 py-2.5 rounded-xl active-press transition cursor-pointer"
                    >
                      Hủy bỏ
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyPoints}
                      disabled={!pointsInput}
                      className="bg-deep-plum hover:bg-primary disabled:bg-dusk-gray/30 text-pure-ivory text-xs font-bold px-4 py-2.5 rounded-xl active-press disabled:opacity-50 transition cursor-pointer"
                    >
                      Sử dụng
                    </button>
                  )}
                </div>
                {pointsError && (
                  <p className="text-xs text-error font-semibold flex items-center gap-1">
                    <MaterialIcon name="error" className="text-xs text-error" />
                    {pointsError}
                  </p>
                )}
                {pointsApplied > 0 && (
                  <p className="text-xs text-[#059669] font-bold flex items-center gap-1">
                    <MaterialIcon name="check_circle" className="text-xs text-[#059669]" />
                    Áp dụng thành công {pointsApplied} điểm! Giảm {formatVND(pointsDiscount)}
                  </p>
                )}
              </div>

              {/* Price rows */}
              <div className="space-y-3.5 text-sm font-medium text-midnight-purple">
                <div className="flex justify-between">
                  <span className="text-dusk-gray">Tạm tính</span>
                  <span className="text-deep-plum font-semibold">{formatVND(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-dusk-gray">Phí vận chuyển</span>
                  {isCalculatingShipping ? (
                    <div className="h-5 w-16 bg-gray-200 animate-pulse rounded-md"></div>
                  ) : (!toDistrictId || !toWardCode) ? (
                    <span className="text-amber-500 font-semibold italic text-xs mt-0.5">Chưa xác định</span>
                  ) : shippingCost === 0 ? (
                    <span className="text-safe-mint font-semibold">Miễn phí</span>
                  ) : (
                    <span className="text-deep-plum font-semibold">{formatVND(shippingCost)}</span>
                  )}
                </div>
                {couponApplied && (
                  <div className="flex justify-between text-[#059669] font-semibold">
                    <span>Mã giảm giá</span>
                    <span>-{formatVND(discountAmount)}</span>
                  </div>
                )}
                {pointsApplied > 0 && (
                  <div className="flex justify-between text-[#059669] font-semibold">
                    <span>Điểm tích lũy ({pointsApplied})</span>
                    <span>-{formatVND(pointsDiscount)}</span>
                  </div>
                )}
                <div className="h-px bg-crystal-border/40 my-1"></div>
                <div className="flex justify-between items-end">
                  <span className="text-deep-plum font-bold text-base">Tổng số tiền</span>
                  <span className="font-price-display font-bold text-xl text-primary">{formatVND(finalPrice)}</span>
                </div>
              </div>

            </div>

          </div>

        </div>

      </div>

      {showVouchersModal && (
        <MyVouchersModal
          vouchers={userVouchers}
          onClose={() => setShowVouchersModal(false)}
          onSelectVoucher={(code) => {
            handleApplyCoupon(code);
          }}
        />
      )}
    </div>
  );
}
