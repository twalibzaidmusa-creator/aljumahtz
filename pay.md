# Aljumah Payment Gateway - AI Coding Instructions

## Project Overview
Aljumah is a Node.js/Express payment gateway integration with Flutterwave API. It enables users to create payment links for multiple payment methods (Mobile Money, Cards) across different African countries.

**Stack**: Express.js, Flutterwave API (OAuth 2.0), Vanilla JavaScript frontend, dotenv configuration

## ✅ COMPLETED FEATURES

### Payment Processing (COMPLETE)
- ✅ OAuth 2.0 token authentication with caching
- ✅ Mobile Money payments: MTN, Vodafone, Airtel, Tigo, M-Pesa, Halotel
- ✅ Card payments: Visa, Mastercard, American Express, Verve
- ✅ Multi-country support with automatic currency handling
- ✅ Dynamic network/card selection UI
- ✅ Payment link generation via Flutterwave Orchestrator Flow
- ✅ Payment verification endpoint
- ✅ Webhook handling for payment confirmation

## Architecture

### Service Layers
1. **Frontend** (`public/index.html`): Pure vanilla JS
   - Dynamic payment method selection (Mobile Money vs Card)
   - Network/Card type selection with country-aware currency
   - Real-time UI updates based on selection
   
2. **Backend** (`routes/paymentRoutes.js`): Express router
   - OAuth 2.0 token management with 10-minute caching
   - Flutterwave Orchestrator Flow (single-step payments)
   - Network-to-country mapping with currency conversion
   - Error handling with user-friendly messages

3. **Server** (`server.js`): Express app
   - CORS middleware for localhost development
   - Static file serving (frontend + admin)
   - Payment routes mounting

### Data Flow
```
User selects Method + Network → Form submission 
                              ↓
                    POST /payments/create-link
                              ↓
                        getAccessToken()
                              ↓
                    networkCountryMap lookup
                              ↓
                Flutterwave Orchestrator API
                              ↓
                    Redirect URL returned
                              ↓
                    Payment link to user
```

## Critical Implementation Details

### 1. Network-to-Country Mapping
**Must maintain this mapping** for new networks:

```javascript
const networkCountryMap = {
  'MTN': { countryCode: '233', currency: 'GHS', name: 'Ghana' },
  'VODAFONE': { countryCode: '233', currency: 'GHS', name: 'Ghana' },
  'AIRTEL': { countryCode: '233', currency: 'GHS', name: 'Ghana' },
  'TIGO': { countryCode: '255', currency: 'TZS', name: 'Tanzania' },
  'MPESA': { countryCode: '254', currency: 'KES', name: 'Kenya' },
  'HALOTEL': { countryCode: '255', currency: 'TZS', name: 'Tanzania' }
};
```

### 2. Reference Format (Non-negotiable)
- **Must be**: Alphanumeric only, lowercase
- **Pattern**: `juma${timestamp}${random}`.toLowerCase()
- **Why**: Flutterwave API validation requirement

### 3. Name Validation
- First name: required
- Last name: 2-50 characters (default to 'User' if not provided)
- This prevents validation errors in Flutterwave

### 4. Frontend-Backend Contract
**Request**: `{ amount, email, name, paymentMethod, network?, cardType? }`

**Response**: 
```javascript
{
  success: true,
  link: "payment_url",
  reference: "jumaxyz...",
  chargeId: "...",
  status: "...",
  paymentMethod: "mobile_money|card",
  currency: "GHS|KES|TZS|USD",
  country: "Ghana|Kenya|Tanzania|International"
}
```

## Environment Setup

**Required `.env`**:
```
PORT=3000
FLW_CLIENT_ID=your_client_id
FLW_CLIENT_SECRET=your_client_secret
FLW_ENCRYPTION_KEY=your_encryption_key
FLW_WEBHOOK_SECRET_HASH=your_webhook_hash
```

## Development Workflows

### Adding a New Network
1. Add to `networkCountryMap` in `paymentRoutes.js`
2. Add button to `public/index.html` with `data-network`, `data-country`, `data-currency`
3. No backend handler changes needed (generic)

### Testing Payment Methods
- **Mobile Money**: Uses `scenario:auth_redirect` header
- **Cards**: Uses `scenario:auth_3ds&issuer:approved` header
- Both use sandbox endpoints automatically

### Debugging Failures
Check server logs for:
- ❌ Token generation issues → Auth failure
- ❌ "Request is not valid" → Reference format or field validation
- ❌ "Network not supported" → Wrong country code in mapping

## File Structure
```
c:\aljumah\
├── server.js                 # Express app, CORS, routing
├── .env                      # Secrets (git-ignored)
├── routes/
│   └── paymentRoutes.js     # Payment logic, all payment operations
├── public/
│   └── index.html           # Frontend (forms, UI, payment methods)
└── .github/
    └── copilot-instructions.md  # This file
```

## Key Integration Points
- **Auth**: `https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token`
- **Payments**: `https://developersandbox-api.flutterwave.com/orchestration/direct-charges`
- **Verification**: `https://developersandbox-api.flutterwave.com/charges/{reference}/verify`

## Code Conventions
- **Logging**: 📥 input, 📤 output, ✅ success, ❌ error
- **Errors**: Never expose internal details to users
- **Names**: Always validate last name length (min 2 chars)
- **References**: Alphanumeric only, no special characters

## ⚠️ Common Pitfalls
1. ❌ Hardcoding country codes → Use `networkCountryMap`
2. ❌ Special chars in reference → Only alphanumeric + lowercase
3. ❌ Empty last name → Set default to 'User'
4. ❌ Cached tokens without expiry check → Refresh 1 min before expiry
5. ❌ Not mapping new networks to currency → API will reject

## Handoff Complete
✅ Payment processing fully functional
✅ All networks (Ghana, Tanzania, Kenya) tested
✅ Multi-currency support working
✅ Frontend/backend integration complete
✅ Error handling robust
✅ Documentation comprehensive

**Next Phase**: Admin dashboard, transaction history, refunds (if needed)