# Aljumah Payment Gateway - AI Coding Instructions

## Project Overview
Aljumah is a Node.js/Express payment gateway integration with Flutterwave API. It enables users to create payment links for multiple payment methods (Mobile Money, Cards) across different African countries.

**Stack**: Express.js, Flutterwave API (OAuth 2.0), Vanilla JavaScript frontend, dotenv configuration

## Architecture

### Service Layers
1. **Frontend** (`public/index.html`): Pure vanilla JS - no frameworks
   - Dynamic payment method selection (Mobile Money vs Card)
   - Network/Card type selection with country-aware currency display
   - Form validation and payment link generation
   
2. **Backend** (`routes/paymentRoutes.js`): Express router handling payment orchestration
   - OAuth 2.0 token management with caching (tokens valid 10 minutes)
   - Flutterwave Orchestrator Flow integration (single-step payment creation)
   - Network-to-country mapping for proper API validation

3. **Server** (`server.js`): Express app with CORS, middleware, static file serving
   - Mounts payment routes at `/payments/*`
   - Serves static files: frontend at `/`, admin at `/admin`

### Data Flow
```
User Form → POST /payments/create-link → getAccessToken() → Flutterwave API
                                       ↓
                          networkCountryMap lookup
                                       ↓
                        orchestration/direct-charges
                                       ↓
                          Redirect URL / Payment Link
```

## Critical Patterns

### 1. OAuth Token Caching (Authentication)
- **Location**: `paymentRoutes.js` - `getAccessToken()` function
- **Pattern**: Cache token + expiry time, refresh 1 minute before expiry
- **Why**: Flutterwave tokens expire after 10 minutes; caching reduces auth overhead
- **Update Required**: When token expires OR time since cache > 9 minutes

```javascript
// Always call getAccessToken() - it handles caching internally
const token = await getAccessToken();
```

### 2. Network-to-Country Mapping
- **Critical Data**: `networkCountryMap` object in `/payments/create-link`
- **Maps Networks** → `{ countryCode, currency, name }`
- **Supported Networks**:
  - Ghana (233): MTN, VODAFONE, AIRTEL → GHS
  - Tanzania (255): TIGO, HALOTEL → TZS
  - Kenya (254): MPESA → KES
- **Usage**: Determine correct country code & currency for Flutterwave API

**Add New Network**:
```javascript
'NEWNETWORK': { countryCode: '###', currency: 'XXX', name: 'Country' }
```

### 3. Frontend-Backend Communication
- **Method**: Fetch POST to `/payments/create-link`
- **Payload**: `{ amount, email, name, paymentMethod, network?, cardType? }`
- **Response**: `{ success, link, reference, chargeId, status, currency, country }`
- **Error Response**: `{ error, message, details }`

### 4. Reference Generation
- **Pattern**: `juma${timestamp.toString(36)}${random.toString(36)}`.toLowerCase()
- **Why**: Must be alphanumeric only (Flutterwave validation)
- **No underscores, periods, or special characters**

### 5. Dynamic UI Updates
- **Frontend Pattern**: Data attributes on buttons
  - Mobile networks: `data-network`, `data-country`, `data-currency`
  - Cards: `data-card`
- **DOM Updates**: Currency display updates in real-time based on network selection

## Environment Configuration

**Required `.env` variables**:
```
PORT=3000
FLW_CLIENT_ID=<your-client-id>
FLW_CLIENT_SECRET=<your-client-secret>
FLW_ENCRYPTION_KEY=<encryption-key>
FLW_WEBHOOK_SECRET_HASH=<webhook-hash>
```

## Common Workflows

### Adding a New Payment Network
1. Update `networkCountryMap` in `paymentRoutes.js`
2. Add button to `public/index.html` with `data-network`, `data-country`, `data-currency`
3. Add click handler (already generic - no changes needed)

### Handling Flutterwave API Errors
- **Location**: Catch blocks in `/payments/create-link`
- **Pattern**: Log status, data, and config for debugging
- **Common Issues**: 
  - `REQUEST_NOT_VALID`: Reference/name format or missing fields
  - `Network not supported`: Use correct country code in mapping

### Testing Sandbox Payments
- Use `X-Scenario-Key` header for scenario testing
- Mobile Money: `scenario:auth_redirect`
- Cards: `scenario:auth_3ds&issuer:approved`

## File Structure Reference
```
c:\aljumah\
├── server.js                 # Express app, CORS, routing
├── .env                      # Credentials (ignored by git)
├── routes/
│   └── paymentRoutes.js     # Payment logic, token caching
├── public/
│   └── index.html           # Frontend (forms, payment methods)
└── admin/                   # Admin dashboard (future)
```

## Key Integration Points
- **Flutterwave OAuth**: `https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token`
- **Flutterwave API**: `https://developersandbox-api.flutterwave.com/orchestration/direct-charges`
- **Webhook Verification**: Header `verif-hash` matched against `FLW_WEBHOOK_SECRET_HASH`

## Conventions
- **Logging**: Use emoji prefixes: 📥 input, 📤 output, ✅ success, ❌ error
- **Error Handling**: Never expose internal errors to user - return generic messages with details
- **Reference Format**: Alphanumeric only, no special chars
- **Currency**: Determined by network selection (not hardcoded)

## Common Pitfalls to Avoid
1. ❌ Hardcoding country codes - use `networkCountryMap`
2. ❌ Using special characters in reference - only alphanumeric + lowercase
3. ❌ Forgetting to map new networks to currency/country before deployment
4. ❌ Not validating `name.last` field length (2-50 characters)
5. ❌ Using cached token without checking expiry time

## Testing Checklist
- [ ] All 6 networks create payment links successfully
- [ ] Currency updates dynamically with network selection
- [ ] Reference format is alphanumeric only
- [ ] CORS headers allow requests from localhost
- [ ] Webhook signature validation works
- [ ] Error messages are user-friendly