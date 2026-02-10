# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Pokydo is a workplace planning and space allocation application built with Express.js, MongoDB, and EJS templates. It helps organizations plan office space requirements by modeling headcount, space types, departments, and calculating space needs using complex allocation algorithms.

## Key Commands

### Development
```bash
npm start                    # Start the development server on port 3000
```

### Database
- MongoDB connection string is stored in `DB_URL` environment variable (`.env`)
- Uses Mongoose for data modeling

### Build
```bash
npx parcel build <entry>         # Bundle client-side JS with Parcel
```

### No Automated Tests or Linting
- No test runner is configured (`npm test` is a no-op)
- No ESLint/Prettier configured
- Validate JavaScript syntax manually: `node --check <file>`

### Deployment
- Configured for Heroku deployment (engine specifications in package.json)
- Node version: 22.1.0
- npm version: 10.7.0

## Architecture Overview

### Core Application Structure

**Single-File Monolith (`app.js` - ~21,500 lines)**
The entire Express application is contained in `app.js`, including:
- All route definitions (GET, POST, PUT, DELETE endpoints)
- Middleware configuration (sessions, authentication, flash messages)
- OpenAI integration for AI-powered interview features
- SendGrid email integration
- Cloudinary image upload configuration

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

**Interview System (Poky AI)**
AI-powered conversational workflow to gather workplace requirements:
- Uses OpenAI GPT models to conduct structured interviews (gpt-4.1-mini for most operations)
- Tracks `Questions`, `DataPoints`, and `Observations`
- Questions have display logic (conditional visibility based on previous answers)
- Determines appropriate `Industry` and `WorkStyle` archetypes
- Pre-calculation and post-calculation hooks for complex logic
- Builds space program recommendations based on interview responses
- Real-time streaming responses with client-side acknowledgements
- Background title/description generation for chats
- Chat sharing system (creator can share with other company users)
- Checkout system prevents concurrent editing (30-minute window)
- Automatic project access granted when sharing chats with associated projects

### Data Models (`/models`)

**project.js** (Primary schema file)
- `Project`: Top-level project with users, scenarios, location
- `Scenario`: Space planning scenario with departments, spaces, design assumptions
- `Department`: Organizational unit with headcount and growth projections
- `Space`: Individual space type with size, allocation rules, and area calculations
- `Attribute`: FF&E items (furniture, fixtures, equipment) associated with spaces
- `TestFit`: Snapshots of scenario configurations for layout testing
- Key virtuals: `finalQty`, `fullName`, `sharingPopulation`, area calculations

**interview.js**
- `Interview`: AI conversation session with user
  - `creator`: Reference to User who created the chat
  - `users`: Array of Users with access to the chat
  - `name`: Default uses `dateCreated` for consistent naming (not current date)
  - `currentUserId` and `dueDate`: For checkout system
  - `project`: Optional reference to associated Project
- `Question`: Individual question with display logic, data points, and responses
- `DataPoint`: Extracted information from interview (with confidence scores)
- `Industry`: Industry-specific space templates (12 preset industries)
- `WorkStyle`: Work style archetypes (6 preset styles with seating/collaboration ratios)
- `InterviewSpace`: Conditional space recommendations with size requirements

**user.js**
- `User`: User accounts with passport-local-mongoose authentication
- `Company`: Multi-tenant account structure with project caps and subscription status
- `UserLog`: Activity tracking

**chatbot.js**
- `Message`: Chat messages
- `Conversation`: Chat conversations

**knowledge.js**
- `KnowledgeItem`: Stored knowledge entries for admin reference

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

**AI & Interview**
- `interview.js` (~3,100 lines): OpenAI-powered interview orchestration
- `chatGPT.js`: OpenAI API interactions

**Utilities & Exports**
- `chartHelper.js`: Chart data preparation and rendering
- `uploadAssumptions.js`: Excel/CSV import for space assumptions
- `presentation.js`: Report generation
- `excel.js`: Excel export utilities
- `images.js`: Image/Cloudinary handling
- `poky.js`: Shared utility functions
- `userAccount.js`: Account management operations

### Middleware (`middleware.js`)

Critical middleware functions:
- `isLoggedIn`: Authentication check
- `scenarioCheckout`: Ensures only one user edits a scenario at a time (30-minute checkout window)
- `chatCheckout`: Ensures only one user edits a chat/interview at a time (30-minute checkout window)
- `verifyUser`: Project access control (user must be associated with project, owner, or admin)
- `verifyChat`: Chat access control (user must be in chat.users array)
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
- `/layouts`: Base templates
- `/user`: User-facing project and scenario views
- `/admin`: Admin management interfaces
- `/interview`: AI interview UI components
- `/scripts`: Client-side JavaScript (Chart.js visualizations, dynamic forms)

### Utilities (`/utils`)

- `prompts.js`: Dynamically loads all text files from `/prompts` directory (AI prompts for interview)
- `deviceUtils.js`: Device detection and responsive utilities
- `catchAsync.js`: Error handling wrapper for async route handlers
- `ErrorHandler.js`: Custom error class with status codes
- `newUser.js`: User creation logic
- `createTemplateScenario.js`: Default scenario templates
- `encryption.js`: Data encryption/decryption helpers
- `idempotencyCache.js`: Idempotency key caching to prevent duplicate operations
- `joiValidation.js`: Joi validation helpers
- `ssoStrategies.js`: SSO strategy configuration helpers

### Static Data (`spaceData.js`)

Array of 40+ predefined space type definitions with:
- Size specifications (Square Feet or Square Meters)
- Allocation formulas
- Category classifications
- Used for seeding space libraries and interview recommendations

### Prompts Directory (`/prompts`)

50+ text files containing OpenAI prompts for:
- Interview question generation
- Data extraction and validation
- Chart building and diagnosis
- Various domain-specific workflows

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
- Password reset flow with SendGrid email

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
- Cloudinary for image storage (space photos, attribute images)
- Local multer storage for Excel/CSV imports (temporary)
- Duplicate image detection using hash comparison

### OpenAI Integration
- Configured with `OPENAI_API_KEY` environment variable
- Used extensively in interview controller
- Prompts loaded dynamically from `/prompts` directory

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
// Good ✓
document.querySelectorAll('.share-button').forEach(btn => {
  btn.addEventListener('click', handleClick);
});

// Bad ✗ - NO inline handlers
<button onclick="handleClick()">Share</button>
```

### Modal Flash Messages
Use flash messages to trigger modals on page load:
```javascript
// Controller
req.flash('modalType', { data: 'value' });

// EJS
<div data-modal-data='<%- showModalType ? JSON.stringify(showModalType) : "" %>'></div>

// JavaScript
const modalData = document.body.getAttribute('data-modal-data');
if (modalData) {
  const data = JSON.parse(modalData);
  showModal(data);
}
```

### Selective MongoDB Updates
For performance, update only modified fields instead of saving entire documents:
```javascript
// Good ✓
await Interview.updateOne(
  { _id: chatId },
  {
    $push: { observations: { $each: newObservations } },
    $set: { dataPoints: chat.dataPoints }
  }
);

// Avoid for large documents ✗
chat.observations.push(...newObservations);
await chat.save(); // Saves entire document
```

### Checkout Pattern for Concurrent Access Control
```javascript
// Check if resource is checked out by another user
if (resource.currentUserId &&
    resource.currentUserId.toString() !== req.user._id.toString() &&
    resource.dueDate > new Date()) {
  // Show force checkout modal
  req.flash('forceCheckoutModal', { userName, resourceId });
  return res.redirect('/list');
}

// Check out resource for 30 minutes
resource.currentUserId = req.user._id;
resource.dueDate = new Date(Date.now() + 30 * 60 * 1000);
await resource.save();
```

### Sharing Resources Between Users
Pattern used for both projects and chats:
1. Creator/owner can share via modal with checkboxes
2. GET endpoint fetches company users, segregates by access
3. PUT endpoint updates resource.users array
4. For chats: auto-grant associated project access
5. Display "Guest" badge for non-creators/non-owners

## Common Workflows

### Creating a New Space Type
1. Add space definition to relevant controller (or use `spaceData.js` as reference)
2. Ensure proper allocation schema in model
3. Update calculator logic if new allocation patterns needed

### Modifying Interview Logic
1. Update prompts in `/prompts` directory
2. Modify `controllers/interview.js` for orchestration changes
3. Update `models/interview.js` for schema changes
4. Adjust display logic in interview views

### Adding New Middleware
1. Define in `middleware.js`
2. Import and apply in `app.js` route definitions
3. Ensure proper error handling with flash messages and redirects
