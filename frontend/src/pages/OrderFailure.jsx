import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';

const OrderFailure = () => {
  const [searchParams] = useSearchParams();
  const reason = searchParams.get('reason');

  const getFailureMessage = () => {
    switch (reason) {
      case 'payment_failed':
        return {
          title: 'Payment Failed',
          message: 'Your payment could not be processed. Please try again or use a different payment method.'
        };
      case 'payment_cancelled':
        return {
          title: 'Payment Cancelled',
          message: 'You cancelled the payment. Your order was not placed.'
        };
      case 'order_creation_failed':
        return {
          title: 'Order Creation Failed',
          message: 'Your payment was successful, but there was an issue creating your order. Please contact support with your payment ID.'
        };
      default:
        return {
          title: 'Something Went Wrong',
          message: 'We encountered an issue processing your order. Please try again or contact support if the problem persists.'
        };
    }
  };

  const failureInfo = getFailureMessage();

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 sm:p-12 text-center">
          {/* Failure Icon */}
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-6">
            <svg
              className="h-8 w-8 text-red-600"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path d="M6 18L18 6M6 6l12 12"></path>
            </svg>
          </div>

          {/* Failure Message */}
          <h1 className="text-3xl font-bold text-gray-900 mb-3">
            {failureInfo.title}
          </h1>
          <p className="text-gray-600 mb-8">
            {failureInfo.message}
          </p>

          {/* What to do next */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 mb-8 text-left">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">What to do next?</h2>
            <ul className="space-y-2 text-sm text-gray-700">
              <li className="flex items-start">
                <span className="text-yellow-600 mr-2">•</span>
                <span>Check if your payment method has sufficient funds</span>
              </li>
              <li className="flex items-start">
                <span className="text-yellow-600 mr-2">•</span>
                <span>Verify your payment details are correct</span>
              </li>
              <li className="flex items-start">
                <span className="text-yellow-600 mr-2">•</span>
                <span>Try using a different payment method</span>
              </li>
              <li className="flex items-start">
                <span className="text-yellow-600 mr-2">•</span>
                <span>Contact our support team if the issue persists</span>
              </li>
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/cart"
              className="inline-flex items-center justify-center px-6 py-3 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition"
            >
              Back to Cart
            </Link>
            <Link
              to="/checkout"
              className="inline-flex items-center justify-center px-6 py-3 bg-pink-600 text-white rounded-xl text-sm font-medium hover:bg-pink-700 transition"
            >
              Try Again
            </Link>
          </div>

          {/* Support Info */}
          <div className="mt-8 pt-8 border-t border-gray-200">
            <p className="text-sm text-gray-600 mb-2">
              Need help? Our support team is here for you.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center text-sm">
              <a
                href="mailto:care@tishe.com"
                className="text-pink-600 hover:text-pink-700 font-medium"
              >
                care@tishe.com
              </a>
              <span className="hidden sm:inline text-gray-300">|</span>
              <a
                href="tel:+919876543210"
                className="text-pink-600 hover:text-pink-700 font-medium"
              >
                +91 98765 43210
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderFailure;

