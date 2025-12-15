// Order service for Firestore operations
import { collection, addDoc, serverTimestamp, doc, getDoc, updateDoc, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';

/**
 * Create a new order in Firestore
 * @param {Object} orderData - Order data
 * @returns {Promise<string>} - Order document ID
 */
export const createOrder = async (orderData) => {
  try {
    console.log('Creating order with data:', orderData);
    
    const {
      userId,
      userEmail,
      items,
      shippingAddress,
      contactInfo,
      paymentInfo,
      orderTotal,
      shippingCost,
      taxEstimate,
      deliveryOption,
      status = 'pending'
    } = orderData;

    // Validate required fields
    if (!userId || !items || items.length === 0) {
      throw new Error('Missing required order data: userId or items');
    }

    if (!shippingAddress || !contactInfo || !paymentInfo) {
      throw new Error('Missing required order data: shippingAddress, contactInfo, or paymentInfo');
    }

    const order = {
      userId,
      userEmail: userEmail || '',
      items: items.map(item => ({
        id: item.id || '',
        name: item.name || 'Unknown Product',
        price: Number(item.price) || 0,
        quantity: Number(item.quantity) || 1,
        image: item.image || '',
        category: item.category || 'Jewelry'
      })),
      shippingAddress: {
        street: shippingAddress.street || '',
        apartment: shippingAddress.apartment || '',
        city: shippingAddress.city || '',
        state: shippingAddress.state || '',
        postalCode: shippingAddress.postalCode || '',
        country: shippingAddress.country || 'India'
      },
      contactInfo: {
        firstName: contactInfo.firstName || '',
        lastName: contactInfo.lastName || '',
        email: contactInfo.email || '',
        phone: contactInfo.phone || ''
      },
      paymentInfo: {
        paymentId: paymentInfo.paymentId || '',
        paymentMethod: paymentInfo.paymentMethod || 'razorpay',
        amount: Number(paymentInfo.amount) || 0,
        currency: paymentInfo.currency || 'INR',
        status: paymentInfo.status || 'completed',
        razorpay_order_id: paymentInfo.razorpay_order_id || null,
        razorpay_signature: paymentInfo.razorpay_signature || null
      },
      orderSummary: {
        subtotal: Number(orderTotal) - Number(shippingCost) - Number(taxEstimate),
        shippingCost: Number(shippingCost) || 0,
        taxEstimate: Number(taxEstimate) || 0,
        total: Number(orderTotal) || 0
      },
      deliveryOption: {
        type: deliveryOption?.type || 'standard',
        eta: deliveryOption?.eta || '3-5 business days',
        price: Number(deliveryOption?.price) || 0
      },
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    console.log('Order object prepared:', order);
    console.log('Attempting to save to Firestore...');

    const docRef = await addDoc(collection(db, 'orders'), order);
    console.log('Order created successfully with ID:', docRef.id);
    return docRef.id;
  } catch (error) {
    console.error('Error creating order:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      stack: error.stack
    });
    throw error;
  }
};

/**
 * Get order by ID
 * @param {string} orderId - Order document ID
 * @returns {Promise<Object>} - Order data
 */
export const getOrderById = async (orderId) => {
  try {
    const orderDoc = await getDoc(doc(db, 'orders', orderId));
    if (orderDoc.exists()) {
      return {
        id: orderDoc.id,
        ...orderDoc.data()
      };
    }
    return null;
  } catch (error) {
    console.error('Error fetching order:', error);
    throw error;
  }
};

/**
 * Get orders by user ID
 * @param {string} userId - User ID
 * @returns {Promise<Array>} - Array of orders
 */
export const getUserOrders = async (userId) => {
  try {
    // Try with orderBy first (requires Firestore index)
    try {
      const ordersQuery = query(
        collection(db, 'orders'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc')
      );
      const ordersSnapshot = await getDocs(ordersQuery);
      return ordersSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (orderByError) {
      // Fallback: fetch without orderBy if index doesn't exist, then sort client-side
      console.warn('OrderBy query failed, fetching without orderBy:', orderByError);
      const ordersQuery = query(
        collection(db, 'orders'),
        where('userId', '==', userId)
      );
      const ordersSnapshot = await getDocs(ordersQuery);
      const orders = ordersSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // Sort by createdAt descending (client-side)
      return orders.sort((a, b) => {
        const aTime = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
        const bTime = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
        return bTime - aTime;
      });
    }
  } catch (error) {
    console.error('Error fetching user orders:', error);
    throw error;
  }
};

/**
 * Update order status
 * @param {string} orderId - Order document ID
 * @param {string} status - New status
 * @param {Object} additionalData - Additional data to update
 */
export const updateOrderStatus = async (orderId, status, additionalData = {}) => {
  try {
    const orderRef = doc(db, 'orders', orderId);
    await updateDoc(orderRef, {
      status,
      updatedAt: serverTimestamp(),
      ...additionalData
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    throw error;
  }
};

