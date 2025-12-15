// Razorpay payment service
// IMPORTANT: Secret key should NEVER be used in frontend code
// Secret key (Mkh6GscEPKbxkovZDiWklejU) should only be used on backend for payment verification

const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_RqhqNkibVOEPEu';

/**
 * Initialize Razorpay checkout
 * @param {Object} options - Payment options
 * @param {number} options.amount - Amount in paise (multiply by 100 for INR)
 * @param {string} options.currency - Currency code (default: INR)
 * @param {string} options.orderId - Razorpay order ID (optional, if you have a backend)
 * @param {string} options.name - Company name
 * @param {string} options.description - Order description
 * @param {string} options.prefill - Prefill customer details
 * @param {Object} options.handler - Success handler callback
 * @param {Object} options.modal - Modal options
 */
export const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

/**
 * Create Razorpay order (for production, this should be done on your backend)
 * For now, we'll use client-side integration
 * Note: In production, order creation should happen on your backend for security
 */
export const createRazorpayOrder = async (amount, currency = 'INR') => {
  // TODO: Replace this with a call to your backend API
  // For now, we'll use direct payment without order creation
  // In production, create order on backend and return order_id
  return null;
};

/**
 * Initialize Razorpay payment
 * @param {Object} paymentData - Payment data
 */
export const initializePayment = async (paymentData) => {
  const {
    amount,
    currency = 'INR',
    orderId,
    name = 'Tishe Jewellery',
    description = 'Order Payment',
    prefill = {},
    handler,
    onError
  } = paymentData;

  // Load Razorpay script
  const scriptLoaded = await loadRazorpayScript();
  if (!scriptLoaded) {
    throw new Error('Failed to load Razorpay SDK');
  }

  if (!window.Razorpay) {
    throw new Error('Razorpay SDK not available');
  }

  const options = {
    key: RAZORPAY_KEY_ID,
    amount: Math.round(amount * 100), // Convert to paise
    currency: currency,
    name: name,
    description: description,
    prefill: {
      email: prefill.email || '',
      contact: prefill.contact || '',
      name: prefill.name || ''
    },
    theme: {
      color: '#d91a72' // Pink color matching the theme
    },
    handler: function (response) {
      // Payment success
      if (handler) {
        handler({
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_order_id: response.razorpay_order_id || orderId,
          razorpay_signature: response.razorpay_signature
        });
      }
    },
    modal: {
      ondismiss: function() {
        // Payment closed/modal dismissed
        if (onError) {
          onError(new Error('Payment cancelled by user'));
        }
      }
    }
  };

  // If orderId is provided, add it to options
  if (orderId) {
    options.order_id = orderId;
  }

  const razorpay = new window.Razorpay(options);
  razorpay.open();

  return razorpay;
};

/**
 * Verify payment signature (should be done on backend in production)
 * For now, this is a placeholder
 */
export const verifyPayment = async (paymentId, orderId, signature) => {
  // TODO: In production, send this to your backend for verification
  // The backend should verify using your Razorpay secret key
  return true;
};

