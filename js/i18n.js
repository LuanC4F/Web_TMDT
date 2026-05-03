/* =========================================
   KhoBau Digital — i18n System
   Shared across all customer-facing pages
   ========================================= */

const I18N = {
  en: {
    // Nav
    'nav.all': 'All',
    'nav.streaming': 'Streaming',
    'nav.creative': 'Creative',
    'nav.learning': 'Learning',
    'nav.cloud': 'Cloud',

    // Hero
    'hero.tag': 'Digital Services 2026',
    'hero.title': 'Premium Subs,<br /><em>Instant Access</em>',
    'hero.desc': 'Get the best digital subscriptions at unbeatable prices. YouTube Premium, CapCut Pro, Duolingo, Google One — activated within minutes.',
    'hero.cta': 'Browse Services',
    'hero.scroll': 'Scroll',

    // Products
    'products.title': 'Our Services',
    'products.addToCart': 'Add to Cart',
    'products.noResults': 'No products found',
    'products.noResultsHint': 'Try a different category or search term',
    'products.loadFailed': 'Failed to load products',
    'products.loadFailedHint': 'Please check your connection and refresh',
    'products.from': 'From',
    'products.options': 'options',
    'products.inStock': 'In Stock',
    'products.soldOut': 'Sold Out',
    'products.remaining': 'remaining',
    'modal.selectDuration': 'Select Duration',

    // Product Modal
    'modal.serviceInfo': 'Service Info',
    'modal.delivery': 'Delivery',
    'modal.activation': 'Activation',
    'modal.duration': 'Duration',

    // Cart
    'cart.title': 'Your Cart',
    'cart.empty': 'Your cart is empty',
    'cart.emptyHint': 'Add services to get started',
    'cart.subtotal': 'Subtotal',
    'cart.total': 'Total',
    'cart.placeOrder': 'Place Order',
    'cart.remove': 'Remove',
    'cart.items': 'items',
    'cart.item': 'item',

    // Search
    'search.placeholder': 'Search our collection...',

    // Auth
    'auth.welcomeBack': 'Welcome Back',
    'auth.signInSubtitle': 'Sign in to your KhoBau Digital account',
    'auth.email': 'Email',
    'auth.password': 'Password',
    'auth.confirmPassword': 'Confirm Password',
    'auth.signIn': 'Sign In',
    'auth.createAccount': 'Create Account',
    'auth.registerSubtitle': 'Join KhoBau Digital for premium subscriptions',
    'auth.noAccount': "Don't have an account?",
    'auth.createOne': 'Create one',
    'auth.hasAccount': 'Already have an account?',
    'auth.signInLink': 'Sign in',
    'auth.signOut': 'Sign Out',
    'auth.emailPlaceholder': 'your@email.com',
    'auth.passwordPlaceholder': 'Your password',
    'auth.minChars': 'Min 6 characters',
    'auth.repeatPassword': 'Repeat password',
    'auth.sendOtp': 'Send Verification Code',
    'auth.otpCode': 'Verification Code (6 digits)',
    'auth.otpSentTo': 'Verification code sent to:',
    'auth.otpPlaceholder': '123456',
    'auth.resendOtp': 'Resend code',
    'auth.otpResent': 'New OTP code sent!',
    'auth.otpSendFailed': 'Failed to send verification code',

    // Footer
    'footer.tagline': 'Premium digital subscriptions and services, delivered instantly at the best prices.',
    'footer.services': 'Services',
    'footer.allServices': 'All Services',
    'footer.streamingServices': 'Streaming',
    'footer.creativeTools': 'Creative Tools',
    'footer.cloudStorage': 'Cloud Storage',
    'footer.company': 'Company',
    'footer.aboutUs': 'About Us',
    'footer.contact': 'Contact',
    'footer.terms': 'Terms of Service',
    'footer.privacy': 'Privacy Policy',
    'footer.support': 'Support',
    'footer.howItWorks': 'How It Works',
    'footer.activationHelp': 'Activation Help',
    'footer.refundPolicy': 'Refund Policy',
    'footer.faq': 'FAQ',
    'footer.copyright': '© 2026 KhoBau Digital. All rights reserved.',
    'footer.delivery': 'Instant digital delivery',

    // Chat Widget
    'chat.title': 'KhoBau Support',
    'chat.emptyTitle': '👋 Hello!',
    'chat.emptyHint': 'Send a message to get support',
    'chat.loginRequired': 'Sign in to chat with us',
    'chat.placeholder': 'Type a message...',
    'chat.sendFailed': 'Failed to send. Try again.',
    'chat.today': 'Today',
    'chat.yesterday': 'Yesterday',
    'chat.justNow': 'Just now',
    'chat.minutesAgo': 'min ago',

    // Toasts
    'toast.addedToCart': 'added to your cart',
    'toast.signInToAdd': 'Please sign in to add items to cart',
    'toast.signInToOrder': 'Please sign in to place an order',
    'toast.addFailed': 'Failed to add to cart',
    'toast.removeFailed': 'Failed to remove item',
    'toast.updateFailed': 'Failed to update quantity',
    'toast.accountCreated': 'Account created! Welcome,',
    'toast.loginFailed': 'Login failed',
    'toast.registerFailed': 'Registration failed',
    'toast.passwordMismatch': 'Passwords do not match',

    // Checkout
    'checkout.title': 'Checkout',
    'checkout.yourItems': 'Your Items',
    'checkout.orderSummary': 'Order Summary',
    'checkout.subtotal': 'Subtotal',
    'checkout.total': 'Total',
    'checkout.discountCode': 'Discount Code',
    'checkout.apply': 'Apply',
    'checkout.remove': 'Remove',
    'checkout.processing': 'Processing...',
    'checkout.securePay': 'Secure payment via PayOS',
    'checkout.continueShopping': '← Continue Shopping',
    'checkout.enterVoucher': 'Enter voucher code',
    'checkout.emptyCart': 'Your cart is empty',
    'checkout.addItems': 'Add some items before checking out',
    'checkout.browseProducts': 'Browse Products',
    'checkout.loading': 'Loading your cart...',
    'checkout.error': 'Something went wrong',
    'checkout.backToStore': 'Back to Store',
    'checkout.digitalService': 'Digital Service',
    'checkout.discountBadge': 'Discount',
    'checkout.discountOnSelect': 'Discount on select items',
    'checkout.discount': 'Discount',
    'checkout.payFailed': 'Payment failed. Please try again.',

    // Voucher
    'voucher.required': 'Please enter a voucher code',
    'voucher.checking': 'Checking...',
    'voucher.applied': '✓ Voucher applied:',
    'voucher.invalid': 'Invalid voucher code',
    'voucher.noMatch': 'This voucher does not apply to any items in your cart',

    // Receipt
    'receipt.title': 'Payment Receipt',
    'receipt.loading': 'Loading receipt...',
    'receipt.orderCode': 'Order Code',
    'receipt.status': 'Status',
    'receipt.items': 'Items',
    'receipt.backToStore': '← Back to Store',
    'receipt.error': 'Receipt not found',
    'receipt.errorHint': 'We could not find this order',

    // Orders
    'orders.myOrders': 'My Orders',
    'orders.title': 'Purchase History',
    'orders.loading': 'Loading your orders...',
    'orders.empty': 'No orders yet',
    'orders.emptyHint': 'Your purchase history will appear here',
    'orders.startShopping': 'Start Shopping',
    'orders.orderCode': 'Order',
    'orders.date': 'Date',
    'orders.total': 'Total',
    'orders.status': 'Status',
    'orders.items': 'Items',
    'orders.viewReceipt': 'View Receipt',
    'orders.paid': 'Paid',
    'orders.unpaid': 'Unpaid',
    'orders.pending': 'Pending',
    'orders.cancelled': 'Cancelled',
    'orders.completed': 'Completed',
    'orders.continueShopping': '← Continue Shopping',
    'orders.loadFailed': 'Failed to load orders',
    'orders.signInRequired': 'Please sign in to view your orders',
    'orders.backToStore': 'Back to Store',
    'orders.cancelOrder': 'Cancel Order',
    'orders.payNow': 'Pay Now',
    'orders.confirmCancel': 'Are you sure you want to cancel this order? This cannot be undone.',
    'orders.cancelSuccess': 'Order cancelled successfully',
    'orders.cancelFailed': 'Failed to cancel order',

    // Profile
    'profile.title': 'Profile',
    'profile.subtitle': 'Manage your personal information',
    'profile.backToStore': 'Back to Store',
    'profile.personalInfo': 'Personal Information',
    'profile.email': 'Email',
    'profile.displayName': 'Display Name',
    'profile.phone': 'Phone',
    'profile.address': 'Address',
    'profile.dob': 'Date of Birth',
    'profile.namePlaceholder': 'Enter your name',
    'profile.phonePlaceholder': 'Enter phone number',
    'profile.addressPlaceholder': 'Enter your address',
    'profile.verified': 'Verified',
    'profile.notVerified': 'Not verified',
    'profile.save': 'Save Changes',
    'profile.saveSuccess': 'Profile updated successfully!',
    'profile.saveError': 'Failed to save profile',
    'profile.loadError': 'Failed to load profile',
    'profile.memberSince': 'Member since',
    'profile.lastLogin': 'Last login:',
    'profile.changePassword': 'Change Password',
    'profile.currentPassword': 'Current Password',
    'profile.newPassword': 'New Password',
    'profile.confirmPassword': 'Confirm New Password',
    'profile.updatePassword': 'Update Password',
    'profile.pwdRequired': 'Current and new password are required',
    'profile.pwdMinLength': 'New password must be at least 6 characters',
    'profile.pwdMismatch': 'Passwords do not match',
    'profile.pwdSuccess': 'Password changed successfully!',
    'profile.pwdError': 'Failed to change password',

    // Language
    'lang.switch': 'Tiếng Việt',
  },

  vi: {
    // Nav
    'nav.all': 'Tất cả',
    'nav.streaming': 'Giải trí',
    'nav.creative': 'Sáng tạo',
    'nav.learning': 'Học tập',
    'nav.cloud': 'Đám mây',

    // Hero
    'hero.tag': 'Dịch Vụ Số 2026',
    'hero.title': 'Gói Premium,<br /><em>Kích Hoạt Ngay</em>',
    'hero.desc': 'Đăng ký dịch vụ số tốt nhất với giá không thể tốt hơn. YouTube Premium, CapCut Pro, Duolingo, Google One — kích hoạt trong vài phút.',
    'hero.cta': 'Xem Dịch Vụ',
    'hero.scroll': 'Lướt',

    // Products
    'products.title': 'Dịch Vụ Của Chúng Tôi',
    'products.addToCart': 'Thêm vào giỏ',
    'products.noResults': 'Không tìm thấy sản phẩm',
    'products.noResultsHint': 'Thử danh mục hoặc từ khóa khác',
    'products.loadFailed': 'Không thể tải sản phẩm',
    'products.loadFailedHint': 'Kiểm tra kết nối và tải lại trang',
    'products.from': 'Từ',
    'products.options': 'lựa chọn',
    'products.inStock': 'Còn hàng',
    'products.soldOut': 'Hết hàng',
    'products.remaining': 'còn lại',
    'modal.selectDuration': 'Thời hạn sử dụng',

    // Product Modal
    'modal.serviceInfo': 'Thông Tin Dịch Vụ',
    'modal.delivery': 'Giao hàng',
    'modal.activation': 'Kích hoạt',
    'modal.duration': 'Thời hạn',

    // Cart
    'cart.title': 'Giỏ Hàng',
    'cart.empty': 'Giỏ hàng trống',
    'cart.emptyHint': 'Thêm dịch vụ để bắt đầu',
    'cart.subtotal': 'Tạm tính',
    'cart.total': 'Tổng cộng',
    'cart.placeOrder': 'Đặt Hàng',
    'cart.remove': 'Xóa',
    'cart.items': 'sản phẩm',
    'cart.item': 'sản phẩm',

    // Search
    'search.placeholder': 'Tìm kiếm sản phẩm...',

    // Auth
    'auth.welcomeBack': 'Chào Mừng Bạn',
    'auth.signInSubtitle': 'Đăng nhập vào tài khoản KhoBau Digital',
    'auth.email': 'Email',
    'auth.password': 'Mật khẩu',
    'auth.confirmPassword': 'Xác nhận mật khẩu',
    'auth.signIn': 'Đăng Nhập',
    'auth.createAccount': 'Tạo Tài Khoản',
    'auth.registerSubtitle': 'Tham gia KhoBau Digital để mua dịch vụ số',
    'auth.noAccount': 'Chưa có tài khoản?',
    'auth.createOne': 'Tạo ngay',
    'auth.hasAccount': 'Đã có tài khoản?',
    'auth.signInLink': 'Đăng nhập',
    'auth.signOut': 'Đăng Xuất',
    'auth.emailPlaceholder': 'email@cuaban.com',
    'auth.passwordPlaceholder': 'Mật khẩu của bạn',
    'auth.minChars': 'Tối thiểu 6 ký tự',
    'auth.repeatPassword': 'Nhập lại mật khẩu',
    'auth.sendOtp': 'Gửi mã xác minh',
    'auth.otpCode': 'Mã xác minh (6 số)',
    'auth.otpSentTo': 'Mã xác minh đã gửi đến:',
    'auth.otpPlaceholder': '123456',
    'auth.resendOtp': 'Gửi lại mã',
    'auth.otpResent': 'Đã gửi lại mã OTP!',
    'auth.otpSendFailed': 'Không thể gửi mã xác minh',

    // Footer
    'footer.tagline': 'Đăng ký dịch vụ số cao cấp, giao hàng tức thì với giá tốt nhất.',
    'footer.services': 'Dịch Vụ',
    'footer.allServices': 'Tất cả dịch vụ',
    'footer.streamingServices': 'Giải trí',
    'footer.creativeTools': 'Công cụ sáng tạo',
    'footer.cloudStorage': 'Lưu trữ đám mây',
    'footer.company': 'Công Ty',
    'footer.aboutUs': 'Về chúng tôi',
    'footer.contact': 'Liên hệ',
    'footer.terms': 'Điều khoản dịch vụ',
    'footer.privacy': 'Chính sách bảo mật',
    'footer.support': 'Hỗ Trợ',
    'footer.howItWorks': 'Cách hoạt động',
    'footer.activationHelp': 'Hỗ trợ kích hoạt',
    'footer.refundPolicy': 'Chính sách hoàn tiền',
    'footer.faq': 'Câu hỏi thường gặp',
    'footer.copyright': '© 2026 KhoBau Digital. Đã đăng ký bản quyền.',
    'footer.delivery': 'Giao hàng kỹ thuật số tức thì',

    // Chat Widget
    'chat.title': 'Hỗ trợ KhoBau',
    'chat.emptyTitle': '👋 Xin chào!',
    'chat.emptyHint': 'Gửi tin nhắn để được hỗ trợ',
    'chat.loginRequired': 'Đăng nhập để chat với chúng tôi',
    'chat.placeholder': 'Nhập tin nhắn...',
    'chat.sendFailed': 'Gửi thất bại. Thử lại.',
    'chat.today': 'Hôm nay',
    'chat.yesterday': 'Hôm qua',
    'chat.justNow': 'Vừa xong',
    'chat.minutesAgo': 'phút trước',

    // Toasts
    'toast.addedToCart': 'đã thêm vào giỏ hàng',
    'toast.signInToAdd': 'Vui lòng đăng nhập để thêm sản phẩm',
    'toast.signInToOrder': 'Vui lòng đăng nhập để đặt hàng',
    'toast.addFailed': 'Không thể thêm vào giỏ',
    'toast.removeFailed': 'Không thể xóa sản phẩm',
    'toast.updateFailed': 'Không thể cập nhật số lượng',
    'toast.accountCreated': 'Tạo tài khoản thành công! Chào mừng,',
    'toast.loginFailed': 'Đăng nhập thất bại',
    'toast.registerFailed': 'Đăng ký thất bại',
    'toast.passwordMismatch': 'Mật khẩu không khớp',

    // Checkout
    'checkout.title': 'Thanh Toán',
    'checkout.yourItems': 'Sản Phẩm',
    'checkout.orderSummary': 'Tóm Tắt Đơn Hàng',
    'checkout.subtotal': 'Tạm tính',
    'checkout.total': 'Tổng cộng',
    'checkout.discountCode': 'Mã Giảm Giá',
    'checkout.apply': 'Áp dụng',
    'checkout.remove': 'Xóa',
    'checkout.processing': 'Đang xử lý...',
    'checkout.securePay': 'Thanh toán an toàn qua PayOS',
    'checkout.continueShopping': '← Tiếp tục mua sắm',
    'checkout.enterVoucher': 'Nhập mã giảm giá',
    'checkout.emptyCart': 'Giỏ hàng trống',
    'checkout.addItems': 'Thêm sản phẩm trước khi thanh toán',
    'checkout.browseProducts': 'Xem Sản Phẩm',
    'checkout.loading': 'Đang tải giỏ hàng...',
    'checkout.error': 'Đã xảy ra lỗi',
    'checkout.backToStore': 'Quay về cửa hàng',
    'checkout.digitalService': 'Dịch vụ số',
    'checkout.discountBadge': 'Giảm giá',
    'checkout.discountOnSelect': 'Giảm giá cho SP chọn',
    'checkout.discount': 'Giảm giá',
    'checkout.payFailed': 'Thanh toán thất bại. Vui lòng thử lại.',

    // Voucher
    'voucher.required': 'Vui lòng nhập mã giảm giá',
    'voucher.checking': 'Đang kiểm tra...',
    'voucher.applied': '✓ Đã áp dụng mã:',
    'voucher.invalid': 'Mã giảm giá không hợp lệ',
    'voucher.noMatch': 'Mã này không áp dụng cho sản phẩm trong giỏ hàng',

    // Receipt
    'receipt.title': 'Hóa Đơn Thanh Toán',
    'receipt.loading': 'Đang tải hóa đơn...',
    'receipt.orderCode': 'Mã Đơn Hàng',
    'receipt.status': 'Trạng thái',
    'receipt.items': 'Sản phẩm',
    'receipt.backToStore': '← Quay về Cửa Hàng',
    'receipt.error': 'Không tìm thấy hóa đơn',
    'receipt.errorHint': 'Chúng tôi không thể tìm thấy đơn hàng này',

    // Orders
    'orders.myOrders': 'Đơn hàng',
    'orders.title': 'Lịch Sử Mua Hàng',
    'orders.loading': 'Đang tải đơn hàng...',
    'orders.empty': 'Chưa có đơn hàng',
    'orders.emptyHint': 'Lịch sử mua hàng sẽ hiển thị ở đây',
    'orders.startShopping': 'Bắt Đầu Mua Sắm',
    'orders.orderCode': 'Đơn hàng',
    'orders.date': 'Ngày',
    'orders.total': 'Tổng',
    'orders.status': 'Trạng thái',
    'orders.items': 'Sản phẩm',
    'orders.viewReceipt': 'Xem hóa đơn',
    'orders.paid': 'Đã thanh toán',
    'orders.unpaid': 'Chưa thanh toán',
    'orders.pending': 'Đang chờ',
    'orders.cancelled': 'Đã hủy',
    'orders.completed': 'Hoàn thành',
    'orders.continueShopping': '← Tiếp tục mua sắm',
    'orders.loadFailed': 'Không thể tải đơn hàng',
    'orders.signInRequired': 'Vui lòng đăng nhập để xem đơn hàng',
    'orders.backToStore': 'Quay về cửa hàng',
    'orders.cancelOrder': 'Hủy đơn hàng',
    'orders.payNow': 'Thanh toán ngay',
    'orders.confirmCancel': 'Bạn có chắc muốn hủy đơn hàng này? Hành động này không thể hoàn tác.',
    'orders.cancelSuccess': 'Đã hủy đơn hàng thành công',
    'orders.cancelFailed': 'Không thể hủy đơn hàng',

    // Profile
    'profile.title': 'Thông tin cá nhân',
    'profile.subtitle': 'Quản lý thông tin cá nhân của bạn',
    'profile.backToStore': 'Quay lại cửa hàng',
    'profile.personalInfo': 'Thông tin cá nhân',
    'profile.email': 'Email',
    'profile.displayName': 'Tên hiển thị',
    'profile.phone': 'Số điện thoại',
    'profile.address': 'Địa chỉ',
    'profile.dob': 'Ngày sinh',
    'profile.namePlaceholder': 'Nhập tên của bạn',
    'profile.phonePlaceholder': 'Nhập số điện thoại',
    'profile.addressPlaceholder': 'Nhập địa chỉ',
    'profile.verified': 'Đã xác minh',
    'profile.notVerified': 'Chưa xác minh',
    'profile.save': 'Lưu thay đổi',
    'profile.saveSuccess': 'Cập nhật thành công!',
    'profile.saveError': 'Không thể lưu thông tin',
    'profile.loadError': 'Không thể tải thông tin',
    'profile.memberSince': 'Thành viên từ',
    'profile.lastLogin': 'Đăng nhập lần cuối:',
    'profile.changePassword': 'Đổi mật khẩu',
    'profile.currentPassword': 'Mật khẩu hiện tại',
    'profile.newPassword': 'Mật khẩu mới',
    'profile.confirmPassword': 'Xác nhận mật khẩu mới',
    'profile.updatePassword': 'Đổi mật khẩu',
    'profile.pwdRequired': 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới',
    'profile.pwdMinLength': 'Mật khẩu mới phải có ít nhất 6 ký tự',
    'profile.pwdMismatch': 'Mật khẩu xác nhận không khớp',
    'profile.pwdSuccess': 'Đổi mật khẩu thành công!',
    'profile.pwdError': 'Không thể đổi mật khẩu',

    // Language
    'lang.switch': 'English',
  },
};

/* --- Core i18n Functions --- */
let currentLang = localStorage.getItem('khobau_lang') || 'vi';

function t(key, fallback) {
  return (I18N[currentLang] && I18N[currentLang][key]) || (I18N.en && I18N.en[key]) || fallback || key;
}

function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('khobau_lang', lang);
  document.documentElement.lang = lang;
  applyTranslations();

  // Update toggle button text
  const langBtn = document.querySelector('#lang-toggle');
  if (langBtn) langBtn.textContent = t('lang.switch');
}

function toggleLanguage() {
  setLanguage(currentLang === 'en' ? 'vi' : 'en');

  // Re-render dynamic content if functions exist
  if (typeof renderProducts === 'function') renderProducts();
  if (typeof updateCartUI === 'function') updateCartUI();
  if (typeof renderCheckout === 'function') renderCheckout();
  if (typeof loadOrders === 'function') loadOrders();
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const val = t(key);
    el.innerHTML = val;
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = t(key);
  });

  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.getAttribute('data-i18n-aria');
    el.setAttribute('aria-label', t(key));
  });
}

/* Auto-apply on load — handles both timing cases */
function initI18n() {
  document.documentElement.lang = currentLang;
  applyTranslations();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initI18n);
} else {
  initI18n();
}
