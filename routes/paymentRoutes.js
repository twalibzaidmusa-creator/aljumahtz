import express from 'express';
import axios from 'axios';
const router = express.Router();

// OAuth 2.0 token caching
let cachedToken = null;
let tokenExpiry = 0;

const getAccessToken = async () => {
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  try {
    const response = await axios.post(
      'https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token',
      new URLSearchParams({
        client_id: process.env.FLW_CLIENT_ID,
        client_secret: process.env.FLW_CLIENT_SECRET,
        grant_type: 'client_credentials',
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    const data = response.data;
    if (!data.access_token) {
      throw new Error('No access token in response');
    }
    
    cachedToken = data.access_token;
    tokenExpiry = Date.now() + (data.expires_in * 1000) - 60000;

    return cachedToken;
  } catch (error) {
    console.error('Token error:', error.response?.data || error.message);
    throw error;
  }
};

// --- 1. CREATE PAYMENT LINK ---
router.post('/create-link', async (req, res) => {
  try {
    const { amount, email, name, paymentMethod, network, cardType } = req.body;

    console.log('📥 Request body received:', JSON.stringify(req.body, null, 2));

    // Validate required fields
    if (!amount || !email || !name) {
      const missing = [];
      if (!amount) missing.push('amount');
      if (!email) missing.push('email');
      if (!name) missing.push('name');
      
      return res.status(400).json({ 
        error: `Missing required fields: ${missing.join(', ')}`,
        received: req.body
      });
    }

    // Validate amount is a number
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ 
        error: "Amount must be a positive number",
        received: amount
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ 
        error: "Invalid email format",
        received: email
      });
    }

    console.log('✅ Validation passed');

    // Get OAuth token
    let token;
    try {
      token = await getAccessToken();
      console.log('✅ Successfully obtained access token');
    } catch (tokenError) {
      console.error('❌ Failed to get access token:', tokenError.response?.data || tokenError.message);
      return res.status(500).json({ 
        error: "Authentication failed with Flutterwave",
        details: tokenError.response?.data?.error?.message || tokenError.message 
      });
    }

    // Parse name properly
    const nameParts = name.trim().split(/\s+/);
    const firstName = nameParts[0] || 'Customer';
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'User';
    
    // Generate alphanumeric-only reference
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 9);
    const reference = `juma${timestamp}${random}`.toLowerCase();

    console.log('📤 Creating charge via Orchestrator Flow...');
    console.log('Reference:', reference);
    console.log('Payment Method:', paymentMethod);
    console.log('Network/Card:', network || cardType);

    const method = paymentMethod || 'mobile_money';
    const selectedNetwork = network || 'MTN';
    const selectedCard = cardType || 'visa';

    // Network to country mapping
    const networkCountryMap = {
      'MTN': { countryCode: '233', currency: 'GHS', name: 'Ghana' },
      'VODAFONE': { countryCode: '233', currency: 'GHS', name: 'Ghana' },
      'AIRTEL': { countryCode: '233', currency: 'GHS', name: 'Ghana' },
      'TIGO': { countryCode: '255', currency: 'TZS', name: 'Tanzania' },
      'MPESA': { countryCode: '254', currency: 'KES', name: 'Kenya' },
      'HALOTEL': { countryCode: '255', currency: 'TZS', name: 'Tanzania' }
    };

    let orchestratorPayload;

    if (method === 'mobile_money') {
      // Get country info based on selected network
      const countryInfo = networkCountryMap[selectedNetwork.toUpperCase()] || networkCountryMap['MTN'];
      
      // Mobile Money with user-selected network
      orchestratorPayload = {
        amount: parseFloat(amount),
        currency: countryInfo.currency,
        reference: reference,
        customer: {
          email: email,
          name: {
            first: firstName,
            last: lastName
          },
          phone: {
            country_code: countryInfo.countryCode,
            number: '9012345678'
          }
        },
        payment_method: {
          type: 'mobile_money',
          mobile_money: {
            country_code: countryInfo.countryCode,
            network: selectedNetwork.toUpperCase(),
            phone_number: '9012345678'
          }
        }
      };
      console.log('Mobile Money Network:', selectedNetwork);
      console.log('Country:', countryInfo.name);
      console.log('Currency:', countryInfo.currency);
    } else {
      // Card payment with user-selected card type
      orchestratorPayload = {
        amount: parseFloat(amount),
        currency: 'USD',
        reference: reference,
        customer: {
          email: email,
          name: {
            first: firstName,
            last: lastName
          }
        },
        payment_method: {
          type: 'card',
          card: {
            nonce: 'n0Ad6mOzVnLI'
          }
        }
      };
      console.log('Card Type:', selectedCard);
    }

    console.log('Orchestrator payload:', JSON.stringify(orchestratorPayload, null, 2));

    let chargeResponse;
    try {
      chargeResponse = await axios.post(
        'https://developersandbox-api.flutterwave.com/orchestration/direct-charges',
        orchestratorPayload,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'X-Trace-Id': `trace_${Date.now()}`,
            'X-Idempotency-Key': `charge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            'X-Scenario-Key': method === 'mobile_money' ? 'scenario:auth_redirect' : 'scenario:auth_3ds&issuer:approved'
          }
        }
      );
      console.log('✅ Charge response:', JSON.stringify(chargeResponse.data, null, 2));
    } catch (err) {
      console.error('❌ Charge creation failed:');
      console.error('Status:', err.response?.status);
      console.error('Data:', JSON.stringify(err.response?.data, null, 2));
      throw err;
    }

    // Handle response
    const chargeData = chargeResponse.data.data;
    let paymentLink = null;

    if (chargeData.next_action?.type === 'redirect_url' && chargeData.next_action?.redirect_url?.url) {
      paymentLink = chargeData.next_action.redirect_url.url;
    } else if (chargeData.next_action?.type === 'payment_instruction') {
      paymentLink = `Payment instruction: ${chargeData.next_action.payment_instruction.note}`;
    } else {
      console.warn('Unexpected next_action type:', chargeData.next_action?.type);
      paymentLink = `Charge created with ID: ${chargeData.id}. Status: ${chargeData.status}`;
    }

    // Get currency for response
    const countryInfo = method === 'mobile_money' 
      ? (networkCountryMap[selectedNetwork.toUpperCase()] || networkCountryMap['MTN'])
      : { currency: 'USD' };

    // Send the payment link back to frontend
    res.json({ 
      success: true,
      link: paymentLink,
      reference: reference,
      chargeId: chargeData.id,
      status: chargeData.status,
      paymentMethod: method,
      selectedOption: method === 'mobile_money' ? selectedNetwork : selectedCard,
      currency: countryInfo.currency,
      country: method === 'mobile_money' ? networkCountryMap[selectedNetwork.toUpperCase()]?.name : 'International',
      message: "Payment link created successfully"
    });

  } catch (error) {
    console.error('❌ Error creating payment link:');
    console.error('Error message:', error.message);
    console.error('Error status:', error.response?.status);
    console.error('Error data:', error.response?.data);
    
    res.status(error.response?.status || 500).json({ 
      error: "Failed to create payment link",
      message: error.response?.data?.message || error.message,
      details: error.response?.data?.error || null
    });
  }
});

// --- 2. VERIFY PAYMENT STATUS ---
router.get('/verify/:reference', async (req, res) => {
  try {
    const { reference } = req.params;
    
    const token = await getAccessToken();
    
    const response = await axios.get(
      `https://developersandbox-api.flutterwave.com/charges/${reference}/verify`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
        }
      }
    );

    console.log('Payment verification response:', response.data);
    res.json(response.data);

  } catch (error) {
    console.error('Error verifying payment:', error.response?.data || error.message);
    res.status(500).json({ error: "Failed to verify payment" });
  }
});

// --- 3. WEBHOOK ---
router.post('/flw-webhook', (req, res) => {
  const signature = req.headers['verif-hash'];
  
  console.log('📥 Webhook received:', JSON.stringify(req.body, null, 2));
  
  if (signature === process.env.FLW_WEBHOOK_SECRET_HASH) {
    console.log("✅ Payment Verified via Webhook!");
    console.log("Payment data:", req.body);
    
    // TODO: Update your database here
    // Example: updateOrderStatus(req.body.reference, 'paid');
    
  } else {
    console.log("❌ Invalid webhook signature");
  }
  
  res.status(200).end();
});

export default router;