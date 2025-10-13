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

### Deployment
- Configured for Heroku deployment (engine specifications in package.json)
- Node version: 22.1.0
- npm version: 10.7.0

## Architecture Overview

### Core Application Structure

**Single-File Monolith (`app.js` - ~18,800 lines)**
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

**Interview System**
AI-powered conversational workflow to gather workplace requirements:
- Uses OpenAI GPT models to conduct structured interviews
- Tracks `Questions`, `DataPoints`, and `Observations`
- Questions have display logic (conditional visibility based on previous answers)
- Determines appropriate `Industry` and `WorkStyle` archetypes
- Pre-calculation and post-calculation hooks for complex logic
- Builds space program recommendations based on interview responses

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
- `Question`: Individual question with display logic, data points, and responses
- `DataPoint`: Extracted information from interview (with confidence scores)
- `Industry`: Industry-specific space templates (12 preset industries)
- `WorkStyle`: Work style archetypes (6 preset styles with seating/collaboration ratios)
- `InterviewSpace`: Conditional space recommendations with size requirements

**user.js**
- `User`: User accounts with passport-local-mongoose authentication
- `Company`: Multi-tenant account structure with project caps and subscription status
- `UserLog`: Activity tracking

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

**Utilities**
- `chartHelper.js`: Chart data preparation and rendering
- `uploadAssumptions.js`: Excel/CSV import for space assumptions
- `presentation.js`: Report generation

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
- `userSchema`, `attributeSchema`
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
- `catchAsync.js`: Error handling wrapper
- `newUser.js`: User creation logic
- `createTemplateScenario.js`: Default scenario templates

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
- Passport.js with local strategy
- JWT tokens for API authentication (`JWT_SECRET` environment variable)
- Password reset flow with SendGrid email

### Security
- Helmet.js for HTTP headers
- express-mongo-sanitize for NoSQL injection prevention
- Rate limiting configured
- Input validation with Joi schemas
- HTML sanitization on all user inputs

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
