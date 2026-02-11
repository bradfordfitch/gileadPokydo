# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Pokydo is a workplace planning and space allocation application built with Express.js, MongoDB, and EJS templates. It helps organizations plan office space requirements by modeling headcount, space types, departments, and calculating space needs using complex allocation algorithms.

**Note:** This is a client deployment build with all third-party API integrations removed (OpenAI, SendGrid, Cloudinary). The application operates fully self-contained with local authentication and MongoDB storage.

## Key Commands

### Development
```bash
npm start                    # Start the development server on port 3000
```

### Database
- MongoDB connection string is stored in `DB_URL` environment variable (`.env`)
- Uses Mongoose for data modeling
- Can use local MongoDB or MongoDB Atlas

### Build
```bash
npx parcel build <entry>         # Bundle client-side JS with Parcel
```

### No Automated Tests or Linting
- No test runner is configured (`npm test` is a no-op)
- No ESLint/Prettier configured
- Validate JavaScript syntax manually: `node --check <file>`

### Initial Setup
1. Install dependencies: `npm install`
2. Configure `.env` with `DB_URL` and `SECRET`
3. Start the app: `npm start`
4. Navigate to `http://localhost:3000/setup-admin` to create the first admin account
5. The setup route self-disables once an admin exists

## Architecture Overview

### Core Application Structure

**Single-File Monolith (`app.js` - ~12,500 lines)**
The entire Express application is contained in `app.js`, including:
- All route definitions (GET, POST, PUT, DELETE endpoints)
- Middleware configuration (sessions, authentication, flash messages)

### Key Concepts

**Projects and Scenarios**
- A `Project` is the top-level container representing a real estate planning initiative
- Each Project contains multiple `Scenarios` (different space planning options)
- Scenarios contain `Departments`, `Spaces`, and `Attributes`
- Projects can be marked as "master" (template projects for company-wide assumptions)

**Space Allocation Flows**
The system supports two planning approaches:
1. **Headcount Flow**: Start with employee count, calculate required space
2. **Area Flow**: Start with available square footage, determine capacity

**Space Categories**
- **Individual**: Workstations, offices (assigned or shared seating)
- **Collaboration**: Meeting rooms, open collaboration areas
- **Specialty**: Labs, libraries, trading floors, etc.
- **Amenity**: Lobbies, wellness rooms, mail centers, etc.
- **Support**: Storage, IT rooms, mechanical spaces

**Allocation Methods**
Spaces use allocation formulas to determine quantities:
- `primaryAllocation` and `alternativeAllocation` define ratios (e.g., "1 meeting room per 25 headcount")
- `allocationUnit` options: "individual seats", "headcount", "sharing population", "building", "floors", "specific departments"
- Supports Standard (simple DSR-based) or Advanced (department-specific seating) allocation methods

### Data Models (`/models`)

**project.js** (Primary schema file)
- `Project`: Top-level project with users, scenarios, location
- `Scenario`: Space planning scenario with departments, spaces, design assumptions
- `Department`: Organizational unit with headcount and growth projections
- `Space`: Individual space type with size, allocation rules, and area calculations
- `Attribute`: FF&E items (furniture, fixtures, equipment) associated with spaces
- `TestFit`: Snapshots of scenario configurations for layout testing
- Key virtuals: `finalQty`, `fullName`, `sharingPopulation`, area calculations

**user.js**
- `User`: User accounts with passport-local-mongoose authentication
- `Company`: Multi-tenant account structure with project caps and subscription status
- `UserLog`: Activity tracking

**knowledge.js**
- `KnowledgeItem`: Stored knowledge entries for admin reference (keyword search only)

**bugLog.js**
- `Bug`: Error reporting system
- `BlockedIPAddress`: IP blocking for security

### Controllers (`/controllers`)

All controller files contain route handler functions called from `app.js`:

**Core Planning**
- `projects.js`: Project CRUD, Excel export
- `scenarios.js`: Scenario management, checkout system (prevents concurrent edits)
- `departments.js`: Department CRUD, headcount calculations
- `programs.js`: Program/space library management
- `spaces.js`: Space CRUD operations
- `area.js`: Complex area calculation algorithms
- `calculator.js`: Space quantity calculations using allocation formulas

**Test Fitting**
- `testFit.js`: Test fit creation and management
- `occupancyPlanner.js`: Occupancy planning with shift/policy modeling

**Utilities & Exports**
- `chartHelper.js`: Chart data preparation and rendering
- `uploadAssumptions.js`: Excel/CSV import (processSpreadsheet only - pure xlsx parsing)
- `presentation.js`: Report generation
- `excel.js`: Excel export utilities
- `poky.js`: Shared utility functions
- `userAccount.js`: Account management operations

### Middleware (`middleware.js`)

Critical middleware functions:
- `isLoggedIn`: Authentication check
- `scenarioCheckout`: Ensures only one user edits a scenario at a time (30-minute checkout window)
- `verifyUser`: Project access control (user must be associated with project, owner, or admin)
- `isAdmin`, `isOwner`, `isActive`: Role-based access control
- `checkProjectCap`: Enforces subscription project limits
- `validateObjectIds`: Prevents invalid MongoDB ObjectId injection
- `blockIPMiddleware`: IP-based blocking

### Validation (`schemas.js`)

Joi schemas with custom HTML sanitization:
- `projectSchema`, `scenarioSchema`, `departmentSchema`, `spaceSchema`
- `userSchema`, `attributeSchema`, `ssoConfigSchema`
- All string fields use `.escapeHTML()` custom validation to prevent XSS

### Views (`/views`)

EJS templates with ejs-mate layouts:
- `/layouts`: Base templates (boilerplate, homePage)
- `/user`: User-facing project and scenario views
- `/admin`: Admin management interfaces
- `/general`: Public pages (about, contact, setupAdmin)
- `/scripts`: Client-side JavaScript (Chart.js visualizations, dynamic forms)

### Utilities (`/utils`)

- `catchAsync.js`: Error handling wrapper for async route handlers
- `ErrorHandler.js`: Custom error class with status codes
- `newUser.js`: User creation logic
- `createTemplateScenario.js`: Default scenario templates
- `encryption.js`: Data encryption/decryption helpers
- `joiValidation.js`: Joi validation helpers
- `ssoStrategies.js`: SSO strategy configuration helpers

### Static Data (`spaceData.js`)

Array of 40+ predefined space type definitions with:
- Size specifications (Square Feet or Square Meters)
- Allocation formulas
- Category classifications
- Used for seeding space libraries

## Important Development Notes

### Session Management
- Uses MongoDB session store (connect-mongo)
- Scenario checkout system prevents concurrent edits with 30-minute expiration
- Flash messages for user feedback

### Authentication
- Passport.js with multiple strategies:
  - `passport-local` / `passport-local-mongoose` for email/password
  - `passport-google-oauth20` for Google SSO
  - `passport-azure-ad` for Microsoft/Azure SSO
  - `passport-openidconnect` for generic OpenID Connect SSO
- SSO strategy helpers in `utils/ssoStrategies.js`; `ssoConfigSchema` in `schemas.js`
- JWT tokens for API authentication (`JWT_SECRET` environment variable)
- One-time admin setup via `/setup-admin` (self-disables after first admin created)

### Security
- Helmet.js for HTTP headers with Content Security Policy (CSP)
- **NO INLINE SCRIPTING ALLOWED**: CSP policy prevents inline `<script>` tags and inline event handlers (`onclick`, `onload`, etc.)
  - All JavaScript must be in external files in `/views/scripts/`
  - Use event listeners in JavaScript files, NOT inline `onclick` attributes
  - Use data attributes to pass dynamic data from EJS to JavaScript
- express-mongo-sanitize for NoSQL injection prevention
- Rate limiting configured
- Input validation with Joi schemas
- HTML sanitization on all user inputs to prevent XSS

### Multi-Tenancy
- Company/Account model allows multiple users per organization
- Project caps enforced per account
- Owner role can manage all company projects
- Admin role has system-wide access

### File Uploads
- Local multer storage for Excel/CSV imports (temporary)
- No image upload functionality (Cloudinary removed)

### Knowledge Base / Glossary
- Keyword-only text search (no semantic/vector search)
- Admin can manage knowledge items via CRUD routes
- Glossary accessible from sidebar modal

### Area Calculations
The system calculates three types of area:
1. **Net Area**: Actual space footprint
2. **Usable Area**: Net + circulation (open: 35%, enclosed: 25% by default)
3. **Rentable Area**: Usable + loss factor (15% by default)

### Design Assumptions
Scenarios include configurable design factors:
- `openCirculation`, `enclosedCirculation`: Circulation percentages
- `lossFactor`: Building efficiency
- `numFloors`: Multi-floor planning
- `collaborationAllocation`: Ratio-based vs. target-based
- `individualAllocation`: Standard vs. Advanced (department-specific)

## Removed Features (Client Deployment)

The following features have been stripped for this deployment:
- **OpenAI / AI Interview System**: All AI-powered interviews, chat system, semantic search, AI helpers
- **SendGrid**: Email sending (password reset, issue reporting)
- **Cloudinary**: Image uploads for components/attributes
- **Device Management**: Multi-device tracking and limiting
- **Password Reset**: Email-based password reset flow (no email service)

## Common Patterns & Best Practices

### Passing Data from EJS to JavaScript
Since inline scripting is not allowed, use data attributes:
```html
<!-- EJS Template -->
<div id="container" data-user-id="<%= userId %>" data-config='<%- JSON.stringify(config) %>'>
```
```javascript
// External JavaScript file
const userId = document.getElementById('container').getAttribute('data-user-id');
const config = JSON.parse(document.getElementById('container').getAttribute('data-config'));
```

### Event Handling Pattern
Always use external JavaScript event listeners:
```javascript
// Good
document.querySelectorAll('.share-button').forEach(btn => {
  btn.addEventListener('click', handleClick);
});

// Bad - NO inline handlers
<button onclick="handleClick()">Share</button>
```

### Checkout Pattern for Concurrent Access Control
```javascript
// Check if resource is checked out by another user
if (resource.currentUserId &&
    resource.currentUserId.toString() !== req.user._id.toString() &&
    resource.dueDate > new Date()) {
  req.flash('forceCheckoutModal', { userName, resourceId });
  return res.redirect('/list');
}

// Check out resource for 30 minutes
resource.currentUserId = req.user._id;
resource.dueDate = new Date(Date.now() + 30 * 60 * 1000);
await resource.save();
```

### Adding New Middleware
1. Define in `middleware.js`
2. Import and apply in `app.js` route definitions
3. Ensure proper error handling with flash messages and redirects
