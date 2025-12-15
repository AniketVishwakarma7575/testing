import React, { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { initializePayment } from '../services/razorpay';
import { createOrder } from '../services/orders';
import toast from 'react-hot-toast';

const DELIVERY_OPTIONS = [
  { id: 'standard', name: 'Standard Delivery', eta: '3-5 business days', price: 0 },
  { id: 'express', name: 'Express Delivery', eta: '1-2 business days', price: 249 }
];

const Checkout = () => {
  const navigate = useNavigate();
  const { items, subtotal, clearCart } = useCart();
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [delivery, setDelivery] = useState('standard');

  // Form state
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: currentUser?.email || '',
    phone: '',
    street: '',
    apartment: '',
    city: '',
    state: '',
    postalCode: ''
  });

  // Validation errors
  const [errors, setErrors] = useState({});

  // Redirect if cart is empty
  useEffect(() => {
    if (items.length === 0) {
      toast.error('Your cart is empty');
      navigate('/cart');
    }
  }, [items.length, navigate]);

  // Calculate totals
  const { shippingCost, taxEstimate, orderTotal } = useMemo(() => {
    const shippingCostCalc = delivery === 'express' ? 249 : 0;
    const taxCalc = subtotal * 0.07;
    return {
      shippingCost: shippingCostCalc,
      taxEstimate: taxCalc,
      orderTotal: subtotal + shippingCostCalc + taxCalc
    };
  }, [delivery, subtotal]);

  // Handle input change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  // Validation
  const validateForm = () => {
    const newErrors = {};

    // First name validation
    if (!formData.firstName.trim()) {
      newErrors.firstName = 'First name is required';
    } else if (formData.firstName.trim().length < 2) {
      newErrors.firstName = 'First name must be at least 2 characters';
    }

    // Last name validation
    if (!formData.lastName.trim()) {
      newErrors.lastName = 'Last name is required';
    } else if (formData.lastName.trim().length < 2) {
      newErrors.lastName = 'Last name must be at least 2 characters';
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    // Phone validation (Indian phone number)
    const phoneRegex = /^[6-9]\d{9}$/;
    const phoneCleaned = formData.phone.replace(/\D/g, '');
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (phoneCleaned.length !== 10 || !phoneRegex.test(phoneCleaned)) {
      newErrors.phone = 'Please enter a valid 10-digit phone number';
    }

    // Street address validation
    if (!formData.street.trim()) {
      newErrors.street = 'Street address is required';
    }

    // City validation
    if (!formData.city.trim()) {
      newErrors.city = 'City is required';
    }

    // State validation
    if (!formData.state.trim()) {
      newErrors.state = 'State is required';
    }

    // Postal code validation
    const postalRegex = /^\d{6}$/;
    if (!formData.postalCode.trim()) {
      newErrors.postalCode = 'Postal code is required';
    } else if (!postalRegex.test(formData.postalCode.trim())) {
      newErrors.postalCode = 'Please enter a valid 6-digit postal code';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle payment
  const handlePlaceOrder = async () => {
    if (!items.length) {
      navigate('/cart');
      return;
    }

    // Validate form
    if (!validateForm()) {
      toast.error('Please fix the errors in the form');
      return;
    }

    // Ensure user is authenticated
    if (!currentUser || !currentUser.uid) {
      toast.error('You must be logged in to place an order');
      navigate('/login');
      return;
    }

    setLoading(true);

    try {
      const phoneCleaned = formData.phone.replace(/\D/g, '');
      const fullPhone = phoneCleaned.length === 10 ? `+91${phoneCleaned}` : formData.phone;

      // Initialize Razorpay payment
      await initializePayment({
        amount: orderTotal,
        currency: 'INR',
        name: 'Tishe Jewellery',
        description: `Order for ${items.length} item(s)`,
        prefill: {
          name: `${formData.firstName} ${formData.lastName}`,
          email: formData.email,
          contact: fullPhone
        },
        handler: async (paymentResponse) => {
          console.log('Payment successful, response:', paymentResponse);
          
          try {
            // Create order in Firestore
            const selectedDelivery = DELIVERY_OPTIONS.find(opt => opt.id === delivery);
            
            if (!selectedDelivery) {
              throw new Error('Invalid delivery option');
            }

            console.log('Preparing order data...');
            console.log('Current user:', currentUser);
            
            if (!currentUser || !currentUser.uid) {
              throw new Error('User not authenticated');
            }

            const orderData = {
              userId: currentUser.uid,
              userEmail: formData.email || currentUser.email,
              items,
              shippingAddress: {
                street: formData.street,
                apartment: formData.apartment,
                city: formData.city,
                state: formData.state,
                postalCode: formData.postalCode,
                country: 'India'
              },
              contactInfo: {
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                phone: fullPhone
              },
              paymentInfo: {
                paymentId: paymentResponse.razorpay_payment_id,
                paymentMethod: 'razorpay',
                amount: orderTotal,
                currency: 'INR',
                status: 'completed',
                razorpay_order_id: paymentResponse.razorpay_order_id,
                razorpay_signature: paymentResponse.razorpay_signature
              },
              orderTotal,
              shippingCost,
              taxEstimate,
              deliveryOption: {
                type: delivery,
                eta: selectedDelivery.eta,
                price: selectedDelivery.price
              },
              status: 'confirmed'
            };

            console.log('Calling createOrder with data:', orderData);
            const orderId = await createOrder(orderData);
            console.log('Order created with ID:', orderId);

            // Clear cart
            clearCart();

            // Navigate to success page
            navigate(`/order-success?orderId=${orderId}&paymentId=${paymentResponse.razorpay_payment_id}`);
          } catch (error) {
            console.error('Error in payment handler:', error);
            console.error('Error details:', {
              message: error.message,
              code: error.code,
              stack: error.stack
            });
            toast.error(`Order creation failed: ${error.message || 'Unknown error'}. Please contact support with payment ID: ${paymentResponse.razorpay_payment_id}`);
            navigate(`/order-failure?reason=order_creation_failed&paymentId=${paymentResponse.razorpay_payment_id}`);
          }
        },
        onError: (error) => {
          console.error('Payment error:', error);
          toast.error('Payment failed or was cancelled');
          navigate('/order-failure?reason=payment_failed');
        }
      });
    } catch (error) {
      console.error('Error initializing payment:', error);
      toast.error('Failed to initialize payment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return null; // Will redirect via useEffect
  }

  return (
    <div className="bg-gray-50 min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Contact Information */}
          <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Contact Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  First Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  className={`mt-1 w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400 ${
                    errors.firstName ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Aditi"
                />
                {errors.firstName && (
                  <p className="mt-1 text-sm text-red-500">{errors.firstName}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Last Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  className={`mt-1 w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400 ${
                    errors.lastName ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Sharma"
                />
                {errors.lastName && (
                  <p className="mt-1 text-sm text-red-500">{errors.lastName}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={`mt-1 w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400 ${
                    errors.email ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="you@example.com"
                />
                {errors.email && (
                  <p className="mt-1 text-sm text-red-500">{errors.email}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className={`mt-1 w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400 ${
                    errors.phone ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="9876543210"
                  maxLength="10"
                />
                {errors.phone && (
                  <p className="mt-1 text-sm text-red-500">{errors.phone}</p>
                )}
              </div>
            </div>
          </section>

          {/* Shipping Address */}
          <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Shipping Address</h2>
              <p className="text-sm text-gray-500">We currently ship across India.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Street Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="street"
                  value={formData.street}
                  onChange={handleChange}
                  className={`mt-1 w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400 ${
                    errors.street ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="123 Serenity Lane"
                />
                {errors.street && (
                  <p className="mt-1 text-sm text-red-500">{errors.street}</p>
                )}
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Apartment, suite, etc. (Optional)
                </label>
                <input
                  type="text"
                  name="apartment"
                  value={formData.apartment}
                  onChange={handleChange}
                  className="mt-1 w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400"
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  City <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  className={`mt-1 w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400 ${
                    errors.city ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Mumbai"
                />
                {errors.city && (
                  <p className="mt-1 text-sm text-red-500">{errors.city}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    State <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="state"
                    value={formData.state}
                    onChange={handleChange}
                    className={`mt-1 w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400 ${
                      errors.state ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="Maharashtra"
                  />
                  {errors.state && (
                    <p className="mt-1 text-sm text-red-500">{errors.state}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Postal Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="postalCode"
                    value={formData.postalCode}
                    onChange={handleChange}
                    className={`mt-1 w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-pink-300 focus:border-pink-400 ${
                      errors.postalCode ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="400001"
                    maxLength="6"
                  />
                  {errors.postalCode && (
                    <p className="mt-1 text-sm text-red-500">{errors.postalCode}</p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Delivery Speed */}
          <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-xl font-semibold text-gray-900">Delivery Speed</h2>
            <div className="space-y-3">
              {DELIVERY_OPTIONS.map((option) => (
                <label
                  key={option.id}
                  className={`flex items-center justify-between border rounded-xl p-4 cursor-pointer transition ${
                    delivery === option.id ? 'border-pink-400 bg-pink-50' : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <input
                      type="radio"
                      name="delivery"
                      value={option.id}
                      checked={delivery === option.id}
                      onChange={() => setDelivery(option.id)}
                      className="text-pink-500 focus:ring-pink-400"
                    />
                    <div>
                      <p className="font-medium text-gray-900">{option.name}</p>
                      <p className="text-sm text-gray-500">{option.eta}</p>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">
                    {option.price > 0 ? `₹${option.price}` : 'Free'}
                  </p>
                </label>
              ))}
            </div>
          </section>

          {/* Payment Method */}
          <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-xl font-semibold text-gray-900">Payment Method</h2>
            <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-pink-100 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">💳</span>
                </div>
                <div>
                  <p className="font-medium text-gray-900">Razorpay</p>
                  <p className="text-sm text-gray-500">Secure payment gateway</p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sticky top-4">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Order Summary</h2>
            <div className="space-y-4 border-b border-gray-100 pb-4 max-h-64 overflow-y-auto pr-2">
              {items.map((item) => (
                <div key={item.id} className="flex items-center">
                  <div className="h-16 w-16 rounded-lg bg-gray-100 overflow-hidden flex-shrink-0">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="ml-3 flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                    <p className="text-xs text-gray-500">
                      Qty {item.quantity} · {item.category || 'Jewelry'}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-gray-900 ml-2 flex-shrink-0">
                    ₹{(item.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
            <div className="space-y-2 text-sm text-gray-600 border-b border-gray-100 py-4">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>{shippingCost > 0 ? `₹${shippingCost.toFixed(2)}` : 'Free'}</span>
              </div>
              <div className="flex justify-between">
                <span>Taxes</span>
                <span>₹{taxEstimate.toFixed(2)}</span>
              </div>
            </div>
            <div className="flex justify-between text-gray-900 text-lg font-semibold mt-4">
              <span>Total</span>
              <span>₹{orderTotal.toFixed(2)}</span>
            </div>
            <button
              onClick={handlePlaceOrder}
              disabled={!items.length || loading}
              className={`w-full mt-6 bg-pink-600 hover:bg-pink-700 text-white py-3 rounded-xl font-semibold text-sm tracking-wide transition ${
                !items.length || loading ? 'opacity-60 cursor-not-allowed' : ''
              }`}
            >
              {loading ? 'Processing...' : `Pay ₹${orderTotal.toFixed(2)}`}
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-3 text-sm text-gray-600">
            <div className="flex items-start space-x-3">
              <span className="text-xl">🛡️</span>
              <p>Secure checkout — your personal data is encrypted end‑to‑end.</p>
            </div>
            <div className="flex items-start space-x-3">
              <span className="text-xl">🔁</span>
              <p>30-day returns on ready-to-ship pieces. Custom orders are final sale.</p>
            </div>
            <div className="flex items-start space-x-3">
              <span className="text-xl">💬</span>
              <p>Need help? Chat with our stylists or email care@tishe.com</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Checkout;
