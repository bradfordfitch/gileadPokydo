if(process.env.NODE_ENV !== 'production') {
    require('dotenv').config();
}

const express = require("express");
const path = require("path");
const mongoose = require("mongoose");

const fs = require('fs');

// Joi Schema
const { projectSchema, scenarioSchema, spaceSchema, departmentSchema, userSchema, attributeSchema, ssoConfigSchema } = require('./schemas.js')

const catchAsync = require('./utils/catchAsync');
const { encrypt, decrypt, isEncryptionConfigured } = require('./utils/encryption.js');
const ssoStrategies = require('./utils/ssoStrategies.js');

// Controllers
const scenarios = require("./controllers/scenarios");
const projects = require("./controllers/projects");
const departments = require("./controllers/departments");
const spaceFunctions = require("./controllers/spaces");
const programFunctions = require("./controllers/programs");
const area = require("./controllers/area");
const calculator = require("./controllers/calculator.js");
const presentation = require("./controllers/presentation.js");
const chartHelper = require("./controllers/chartHelper.js");
const poky = require("./controllers/poky.js");
const uploadAssumptions = require("./controllers/uploadAssumptions.js")
const userAccount = require("./controllers/userAccount.js");
const excelController = require("./controllers/excel.js");
const testFitController = require("./controllers/testFit.js");
const occupancyPlanner = require("./controllers/occupancyPlanner.js");
// const survey = require("./controllers/survey")

const methodOverride = require("method-override");
// const axios = require("axios");
const passport = require('passport');
const LocalStrategy = require('passport-local');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const cookieParser = require('cookie-parser');
const XLSX = require('xlsx');

// Fancy Math Package for occupancy planning like beta distribution
const jStat = require('jstat');


const {
  Space,
  Project,
  Scenario,
  Department,
  Attribute,
  Image,
  Shift,
  TestFit,
} = require("./models/project");
const {
  User,
  Company,
  UserLog
} = require('./models/user');
const {
  Bug,
  BlockedIPAddress
} = require('./models/bugLog.js');
const {
  KnowledgeItem
} = require('./models/knowledge.js');

const {
  isLoggedIn,
  storeReturnTo,
  scenarioCheckout,
  validateObjectIds,
  verifyUser,
  isAdmin,
  validateEmail,
  isActive,
  isOwner,
  checkProjectCap,
  blockIPMiddleware,
} = require('./middleware.js');

const MongoStore = require("connect-mongo");
const dbUrl = process.env.DB_URL;
// mongodb://127.0.0.1:27017/calculator_v2
// mongoose.connect(dbUrl, {
//    useNewUrlParser: true 
// })
//   .then(() => {
//     console.log("MONGO CONNECTION OPEN!!");
//   })
//   .catch((err) => {
//     console.log("OH NO MONGO ERROR!!!!");
//     console.log(err);
//   });

mongoose.connect(dbUrl)
  .then(() => {
    console.log("MONGO LOCAL CONNECTION OPEN!!");
  })
  .catch((err) => {
    console.log("OH NO MONGO ERROR!!!!");
    console.log(err);
  });


const db = mongoose.connection;
db.on("error", console.error.bind(console, "connection error:"));
db.once("open", () => {
  console.log("Database connected");
});

// JWT
const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET;

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token == null) {
    console.error('Token is null');
    return res.sendStatus(401);
  }

  console.log(`Received Token for Verification: ${token}`);

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      console.error('Token verification failed:', err);
      return res.sendStatus(403);
    }
    req.user = user;
    next();
  });
};

const crypto = require('crypto');

const ejsMate = require("ejs-mate");
const session = require('express-session');
const flash = require('connect-flash');
const ExpressError = require('./utils/ErrorHandler.js');

// For Local Storage for Excel and CSV
const multer = require("multer");
const fileStorage = multer({ dest: 'uploads/' });  // Temporary local storage for Excel/CSV files
// const jquery = require("jquery")

const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

const bodyParser = require("body-parser");

app.engine("ejs", ejsMate);

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json()); // for parsing application/json
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "public")));
app.use("/scripts", express.static(path.join(__dirname, "views/scripts")));
app.use(mongoSanitize());
app.use(cookieParser())

const secret = process.env.SECRET

const store = MongoStore.create({
  mongoUrl: dbUrl,
  touchAfter: 24 * 60 * 60,
  crypto: {
      secret: secret
  }
});

const sessionConfig = {
  store,
  name: "session",
  secret,
  resave: false,
  saveUninitialized: true,
  cookie: {
    httpOnly: true,
    // secure: process.env.NODE_ENV === 'production',
    expires: Date.now() + 1000 * 60 * 60 * 24 * 7,
    maxAge: 1000 * 60 * 60 * 24 * 7
  }
}

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1); // trust first proxy
  sessionConfig.cookie.secure = true; // serve secure cookies
}

app.use(session(sessionConfig))
app.use(flash());
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: [
        "'self'",
        "https://www.youtube.com/"
      ], // Default policy for loading HTML5 content
      baseUri: ["'self'"],
      blockAllMixedContent: [],
      fontSrc: ["'self'", "https:", "data:"], // Allow fonts to be loaded from any domain over HTTPS
      frameAncestors: ["'self'"],
      imgSrc: [
        "'self'",
         "data:",
         "cdn-cookieyes.com"
      ], // Allow images from the same origin and data URLs
      mediaSrc: [
        "'self'",
      ],
      frameSrc: ["'self'"],
      objectSrc: ["'none'"],
      scriptSrc: [
        "'self'", // Allow scripts from the same origin
        "https://cdn.jsdelivr.net", // Allow scripts from jsDelivr
        "https://cdnjs.cloudflare.com", // Allow scripts from Cloudflare CDN (for Bootstrap Icons and Font Awesome)
        "https://www.googletagmanager.com", // Google Analytics
        "https://www.google-analytics.com", // Allow Google Analytics scripts
        "https://cdn-cookieyes.com/", //Cookie Yes
        "https://log.cookieyes.com"
      ],
      scriptSrcAttr: ["'none'"],
      connectSrc: [
        "'self'", // Allow connections to the same origin
        "https://www.google-analytics.com", // Allow data to be sent to Google Analytics
        "https://cookieyes.com",
        "https://log.cookieyes.com",
        "cdn-cookieyes.com",
        "https://cdn.jsdelivr.net" // Allow source map fetching for debugging
      ],
      styleSrc: [
        "'self'", // Allow styles from the same origin
        "https://cdn.jsdelivr.net", // Allow styles from jsDelivr
        "https://cdnjs.cloudflare.com", // Allow styles from Cloudflare CDN
        "https://fonts.googleapis.com", // Allow Google Fonts stylesheets
        "'unsafe-inline'" // Allow inline styles (use cautiously)
      ],
      upgradeInsecureRequests: [],
    }
  },
  // You can add other Helmet options here if needed
}));
// For external images, add crossorigin="anonymous" to img tag

// Rate Limiter
const rateLimit = require('express-rate-limit');

const invalidRouteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per windowMs
  headers: true,
  message: 'Too many invalid requests. Please try again later.',

  keyGenerator: (req) => {
    const clientIP = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    if (clientIP && clientIP.includes(',')) {
      clientIP = clientIP.split(',')[0].trim();
    }
    console.log(`Rate Limit Key for IP: ${clientIP}`);
    return clientIP; // Confirms the key is correct
  },

  handler: async (req, res) => {
    const clientIP = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    console.log(`Rate limit reached for IP: ${clientIP}`);
    console.log(`Hit invalid rate limiter for IP: ${clientIP}`);

    try {
      const existingBlock = await BlockedIPAddress.findOne({ ip: clientIP });
      if (!existingBlock) {
        await BlockedIPAddress.create({
          ip: clientIP,
          reason: 'Too many invalid requests',
          blockedAt: new Date()
        });
        console.log(`Blocked IP due to invalid requests: ${clientIP}`);
      }
    } catch (error) {
      console.error('Error adding IP to block list:', error);
    }

    res.status(429).json({ error: 'Too many invalid requests. Your IP has been blocked.' });
  },
  
  // If you need to skip rate limiting for specific requests
  // skip: (req, res) => {
  //   // Optional: implement logic to skip rate limiting for certain requests
  //   // Return true to skip, false to apply rate limiting
  //   return false;
  // }
});


app.use(passport.initialize());
app.use(passport.session()); //Must be AFTER USING SESSION
// passport.use(new LocalStrategy(User.authenticate()));
passport.use(new LocalStrategy({
  usernameField: 'username', // this should be the name of the field in the login form
  passReqToCallback: true
}, async (req, username, password, done) => {
  try {
    const user = await User.findOne({ username: username.toLowerCase() });

    if (!user) {
      return done(null, false, { message: 'Incorrect username.' });
    }

    // Using the authenticate method provided by passport-local-mongoose
    const result = await user.authenticate(password);
    if (result.user) {
      return done(null, result.user);
    } else {
      return done(null, false, { message: result.message });
    }
  } catch (err) {
    return done(err);
  }
}));

passport.authenticate('local', {
  failureFlash: 'Invalid username or password',
  failureRedirect: '/login'
})

passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// For Guest Access to Scenario Programs
const bcrypt = require('bcrypt');
const SALT_ROUNDS = 10;

app.use((req, res, next) => {
  res.locals.currentUser = req.user;
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  next();
})

// Middleware to set cache control headers
app.use((req, res, next) => {
  // Prevents page from being cached
  res.set('Cache-Control', 'no-store');
  next();
});

// app.use('/scripts', express.static('views/scripts'));
// Server Static Directory: The server needs to serve static files, like scripts, for them to be accessible from the client side. In Express, this is typically done using the express.static middleware
// app.use(express.static('path_to_static_files_directory'));

/////////////////////////////////////////////////
// JOI VALIDATION for Initial Creation of Objects
/////////////////////////////////////////////////

const { validateProject, validateScenario, validateSpace, validateDepartment, validateUser, validateEditedUser, validateAttribute } = require('./utils/joiValidation.js');

// Mongoose Object Validation Middleware
// Dynamic ObjectId validation middleware
// Dynamic ObjectId validation middleware with exceptions



/////////////////////////////////////////////////
// AUTHORIZATION MIDDLEWARE
/////////////////////////////////////////////////


app.use(blockIPMiddleware);


/////////////////////////////////////////////////

// app.get("/addProjectsTo/:userId", async (req, res) => {
//   const { userId } = req.params;

//   try {
//       // Check if the user exists
//       const user = await User.findById(userId);
//       if (!user) {
//           return res.status(404).send('User not found');
//       }

//       // Find all project IDs
//       const projects = await Project.find({}).select('_id');
//       const projectIds = projects.map(project => project._id);

//       // Update all projects to reference this user
//       await Project.updateMany({}, { $set: { users: userId } });

//       // Update user to reference all projects
//       user.projects = projectIds;
//       await user.save();

//       res.send("All projects have been updated and associated with the user.");
//   } catch (error) {
//       console.error('Error:', error);
//       res.status(500).send('An error occurred.');
//   }
//   req.flash('success', "OMG IT WORKED. Projects are tired to the userId you included in route and vice versa.")
//   res.render("/")
// })

////////////////////////

////////////////
// BASIC ROUTES
////////////////

// HOME PAGE
app.get("/", (req, res) => {
  let loggedIn = false;
  if (res.locals.currentUser) {
    loggedIn = true;
  }
  res.render("home.ejs", {loggedIn, isHomepage: true});
});

app.get("/login", (req, res) => {
  res.render('login', { showSessionModal: false });  // Default to false
});

// For browsers and scrapers
// Redirect requests for old icon names to the correct file
app.get(['/apple-touch-icon.png', '/apple-touch-icon-precomposed.png'], (req, res) => {
  res.redirect('/visualAssets/pokydoLogo180x180.png'); // Use your actual 180x180 icon
});

app.get('/favicon.ico', (req, res) => {
  res.redirect('/visualAssets/pokydoLogo.ico');
});

// One-time admin setup (self-disables once any admin exists)
app.get('/setup-admin', catchAsync(async (req, res) => {
  const adminExists = await User.findOne({ admin: true });
  if (adminExists) {
    req.flash('error', 'An admin account already exists.');
    return res.redirect('/');
  }
  res.render('general/setupAdmin');
}));

app.post('/setup-admin', catchAsync(async (req, res) => {
  const adminExists = await User.findOne({ admin: true });
  if (adminExists) {
    req.flash('error', 'An admin account already exists.');
    return res.redirect('/');
  }

  const { firstName, lastName, email, password, companyName } = req.body;

  if (!firstName || !lastName || !email || !password || !companyName) {
    req.flash('error', 'All fields are required.');
    return res.redirect('/setup-admin');
  }

  // Create the company
  const company = new Company({
    name: companyName,
    status: 'Active',
    maxAllowedUsers: 10
  });
  await company.save();

  // Create the admin user
  const newUser = new User({
    username: email,
    email,
    firstName,
    lastName,
    admin: true,
    owner: true,
    status: 'Active',
    account: company._id
  });

  const registeredUser = await User.register(newUser, password);

  req.login(registeredUser, (err) => {
    if (err) {
      req.flash('error', 'Account created but login failed. Please log in manually.');
      return res.redirect('/login');
    }
    req.flash('success', 'Admin account created successfully!');
    res.redirect('/user/projects');
  });
}));

// Log In
// app.post('/login', storeReturnTo, catchAsync(async (req, res, next) => {
//   passport.authenticate('local', async (err, user, info) => {
//     if (err) {
//       return next(err);
//     }

//     if (!user) {
//       return res.json({ success: false, message: 'Invalid username or password' });
//     }

//     const userIp = getClientIp(req); // Get the user's IP address using the new function
//     // console.log("User IP: ", userIp);
//     // console.log("Stored IP: ", user.ipAddress);

//     if (user.ipAddress && user.ipAddress !== userIp) {
//       const oneTimeToken = crypto.randomBytes(32).toString('hex');
//       user.oneTimeToken = oneTimeToken;
//       user.oneTimeTokenExpires = Date.now() + 10 * 60 * 1000; // 10 minutes expiration
//       await user.save();
//       return res.json({ showModal: true, userId: user._id });
//     }

//     user.ipAddress = userIp; // Update the user's IP address
//     await user.save();

//     const userLog = new UserLog({
//       user: user._id,
//       action: 'login',
//       details: userIp
//     });
//     await userLog.save();

//     req.logIn(user, async (err) => {
//       if (err) {
//         return next(err);
//       }

//       res.json({ success: true });
//     });
//   })(req, res, next);
// }));

app.post('/login', storeReturnTo, catchAsync(async (req, res, next) => {
  passport.authenticate('local', async (err, user, info) => {
    if (err) {
      return next(err);
    }

    if (!user) {
      return res.json({ success: false, message: 'Invalid username or password' });
    }

    try {
      // Log the login activity
      const userIp = req.headers['x-forwarded-for'] || req.ip;
      const userLog = new UserLog({
        user: user._id,
        action: 'login',
        details: `${userIp}`
      });
      await userLog.save();

      // Log user in
      req.logIn(user, async (err) => {
        if (err) {
          return next(err);
        }

        res.json({ success: true });
      });

    } catch (error) {
      console.error('Login error:', error);
      res.json({ success: false, message: 'Login failed. Please try again.' });
    }
  })(req, res, next);
}));

app.get('/logout', catchAsync(async(req, res) => {
  if (!req.user) {
    req.flash('error', 'There is no user to logout!');
    return res.redirect('/');
  }

  try {
    const userLog = new UserLog({
      user: req.user._id,
      action: 'logout',
      details: `Manual logout`
    });
    await userLog.save();

    req.logout((err) => {
      if (err) {
        console.error('Logout error:', err);
        req.flash('error', 'Logout failed');
        return res.redirect('/');
      }
      req.flash('success', 'Successfully logged out');
      res.redirect('/');
    });
  } catch (error) {
    console.error('Logout error:', error);
    req.flash('error', 'Logout failed');
    res.redirect('/');
  }
}));

// ==========================================
// SSO AUTHENTICATION ROUTES
// ==========================================

// Check authentication method for a given email
app.post('/auth/check-method', catchAsync(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.json({ method: 'password' });
  }

  // Look up user by email (case-insensitive)
  const user = await User.findOne({ email: email.toLowerCase() }).populate('account');

  // If user not found, return password (don't reveal whether email exists)
  if (!user || !user.account) {
    return res.json({ method: 'password' });
  }

  // Check if company has SSO enabled
  const company = user.account;
  if (company.sso && company.sso.enabled && company.sso.provider !== 'password') {
    return res.json({
      method: company.sso.provider,
      companyId: company._id.toString()
    });
  }

  return res.json({ method: 'password' });
}));

// Get pending SSO login info (for device limit modal)
app.get('/auth/pending-login', (req, res) => {
  const pendingLogin = req.session.pendingLogin;

  if (!pendingLogin || !pendingLogin.ssoLogin) {
    return res.json({ success: false, message: 'No pending SSO login' });
  }

  // Return the pending login data for the modal
  return res.json({
    success: true,
    userId: pendingLogin.userId,
    devices: pendingLogin.devices || [],
    message: pendingLogin.message
  });
});

// SSO Initiation: Auth0
app.get('/auth/auth0', catchAsync(async (req, res, next) => {
  const { companyId, email } = req.query;

  if (!companyId) {
    req.flash('error', 'Invalid SSO request');
    return res.redirect('/login');
  }

  const company = await Company.findById(companyId);
  if (!company || !company.sso || company.sso.provider !== 'auth0') {
    req.flash('error', 'SSO is not configured for this company');
    return res.redirect('/login');
  }

  // Store company ID and email in session for callback
  req.session.ssoCompanyId = companyId;
  req.session.ssoEmail = email;

  // Register the strategy dynamically
  const baseUrl = ssoStrategies.getBaseUrl(req);
  const strategyName = ssoStrategies.registerAuth0Strategy(company, baseUrl);

  // Initiate passport authentication
  passport.authenticate(strategyName, {
    scope: ['openid', 'profile', 'email']
  })(req, res, next);
}));

// SSO Callback: Auth0
app.get('/auth/auth0/callback', catchAsync(async (req, res, next) => {
  const companyId = req.session.ssoCompanyId;

  if (!companyId) {
    req.flash('error', 'Invalid SSO session');
    return res.redirect('/login');
  }

  const company = await Company.findById(companyId);
  if (!company) {
    req.flash('error', 'Company not found');
    return res.redirect('/login');
  }

  const baseUrl = ssoStrategies.getBaseUrl(req);
  const strategyName = ssoStrategies.registerAuth0Strategy(company, baseUrl);

  passport.authenticate(strategyName, async (err, profile, info) => {
    if (err || !profile) {
      console.error('Auth0 SSO error:', err || info);
      req.flash('error', 'SSO authentication failed');
      return res.redirect('/login');
    }

    // Find user by email
    const user = await User.findOne({ email: profile.email.toLowerCase() }).populate('account');

    if (!user) {
      req.flash('error', 'No account found with this email. Please contact your administrator.');
      return res.redirect('/login');
    }

    // Verify user belongs to the SSO company
    if (user.account._id.toString() !== companyId) {
      req.flash('error', 'Account mismatch. Please contact your administrator.');
      return res.redirect('/login');
    }

    // Link SSO profile if first time
    if (!user.ssoProfile || !user.ssoProfile.providerId) {
      user.ssoProfile = {
        provider: 'auth0',
        providerId: profile.providerId,
        linkedAt: new Date()
      };

      // Log SSO link
      const linkLog = new UserLog({
        user: user._id,
        action: 'sso_link',
        details: 'Auth0 account linked'
      });
      await linkLog.save();
    }

    // Update last SSO login
    user.ssoProfile.lastSSOLogin = new Date();
    await user.save();

    // Log SSO login
    const userLog = new UserLog({
      user: user._id,
      action: 'sso_login',
      details: 'Auth0 SSO login'
    });
    await userLog.save();

    // Clear SSO session data
    delete req.session.ssoCompanyId;
    delete req.session.ssoEmail;

    // Log in the user
    req.logIn(user, (err) => {
      if (err) {
        console.error('Session login error:', err);
        req.flash('error', 'Login failed');
        return res.redirect('/login');
      }
      res.redirect('/user/projects');
    });
  })(req, res, next);
}));

// SSO Initiation: Azure AD
app.get('/auth/azure', catchAsync(async (req, res, next) => {
  const { companyId, email } = req.query;

  if (!companyId) {
    req.flash('error', 'Invalid SSO request');
    return res.redirect('/login');
  }

  const company = await Company.findById(companyId);
  if (!company || !company.sso || company.sso.provider !== 'azure') {
    req.flash('error', 'SSO is not configured for this company');
    return res.redirect('/login');
  }

  req.session.ssoCompanyId = companyId;
  req.session.ssoEmail = email;

  const baseUrl = ssoStrategies.getBaseUrl(req);
  const strategyName = ssoStrategies.registerAzureStrategy(company, baseUrl);

  passport.authenticate(strategyName, {
    scope: ['profile', 'email', 'openid']
  })(req, res, next);
}));

// SSO Callback: Azure AD
app.get('/auth/azure/callback', catchAsync(async (req, res, next) => {
  const companyId = req.session.ssoCompanyId;

  if (!companyId) {
    req.flash('error', 'Invalid SSO session');
    return res.redirect('/login');
  }

  const company = await Company.findById(companyId);
  if (!company) {
    req.flash('error', 'Company not found');
    return res.redirect('/login');
  }

  const baseUrl = ssoStrategies.getBaseUrl(req);
  const strategyName = ssoStrategies.registerAzureStrategy(company, baseUrl);

  passport.authenticate(strategyName, async (err, profile, info) => {
    if (err || !profile) {
      console.error('Azure SSO error:', err || info);
      req.flash('error', 'SSO authentication failed');
      return res.redirect('/login');
    }

    const user = await User.findOne({ email: profile.email.toLowerCase() }).populate('account');

    if (!user) {
      req.flash('error', 'No account found with this email. Please contact your administrator.');
      return res.redirect('/login');
    }

    if (user.account._id.toString() !== companyId) {
      req.flash('error', 'Account mismatch. Please contact your administrator.');
      return res.redirect('/login');
    }

    if (!user.ssoProfile || !user.ssoProfile.providerId) {
      user.ssoProfile = {
        provider: 'azure',
        providerId: profile.providerId,
        linkedAt: new Date()
      };

      const linkLog = new UserLog({
        user: user._id,
        action: 'sso_link',
        details: 'Azure AD account linked'
      });
      await linkLog.save();
    }

    user.ssoProfile.lastSSOLogin = new Date();
    await user.save();

    // Log SSO login
    const userLog = new UserLog({
      user: user._id,
      action: 'sso_login',
      details: 'Azure AD SSO login'
    });
    await userLog.save();

    delete req.session.ssoCompanyId;
    delete req.session.ssoEmail;

    req.logIn(user, (err) => {
      if (err) {
        console.error('Session login error:', err);
        req.flash('error', 'Login failed');
        return res.redirect('/login');
      }
      res.redirect('/user/projects');
    });
  })(req, res, next);
}));

// SSO Initiation: Google
app.get('/auth/google', catchAsync(async (req, res, next) => {
  const { companyId, email } = req.query;

  if (!companyId) {
    req.flash('error', 'Invalid SSO request');
    return res.redirect('/login');
  }

  const company = await Company.findById(companyId);
  if (!company || !company.sso || company.sso.provider !== 'google') {
    req.flash('error', 'SSO is not configured for this company');
    return res.redirect('/login');
  }

  req.session.ssoCompanyId = companyId;
  req.session.ssoEmail = email;

  const baseUrl = ssoStrategies.getBaseUrl(req);
  const strategyName = ssoStrategies.registerGoogleStrategy(company, baseUrl);

  passport.authenticate(strategyName, {
    scope: ['profile', 'email']
  })(req, res, next);
}));

// SSO Callback: Google
app.get('/auth/google/callback', catchAsync(async (req, res, next) => {
  const companyId = req.session.ssoCompanyId;

  if (!companyId) {
    req.flash('error', 'Invalid SSO session');
    return res.redirect('/login');
  }

  const company = await Company.findById(companyId);
  if (!company) {
    req.flash('error', 'Company not found');
    return res.redirect('/login');
  }

  const baseUrl = ssoStrategies.getBaseUrl(req);
  const strategyName = ssoStrategies.registerGoogleStrategy(company, baseUrl);

  passport.authenticate(strategyName, async (err, profile, info) => {
    if (err || !profile) {
      console.error('Google SSO error:', err || info);
      req.flash('error', 'SSO authentication failed');
      return res.redirect('/login');
    }

    const user = await User.findOne({ email: profile.email.toLowerCase() }).populate('account');

    if (!user) {
      req.flash('error', 'No account found with this email. Please contact your administrator.');
      return res.redirect('/login');
    }

    if (user.account._id.toString() !== companyId) {
      req.flash('error', 'Account mismatch. Please contact your administrator.');
      return res.redirect('/login');
    }

    if (!user.ssoProfile || !user.ssoProfile.providerId) {
      user.ssoProfile = {
        provider: 'google',
        providerId: profile.providerId,
        linkedAt: new Date()
      };

      const linkLog = new UserLog({
        user: user._id,
        action: 'sso_link',
        details: 'Google account linked'
      });
      await linkLog.save();
    }

    user.ssoProfile.lastSSOLogin = new Date();
    await user.save();

    // Log SSO login
    const userLog = new UserLog({
      user: user._id,
      action: 'sso_login',
      details: 'Google SSO login'
    });
    await userLog.save();

    delete req.session.ssoCompanyId;
    delete req.session.ssoEmail;

    req.logIn(user, (err) => {
      if (err) {
        console.error('Session login error:', err);
        req.flash('error', 'Login failed');
        return res.redirect('/login');
      }
      res.redirect('/user/projects');
    });
  })(req, res, next);
}));

// SSO Initiation: Okta
app.get('/auth/okta', catchAsync(async (req, res, next) => {
  const { companyId, email } = req.query;

  if (!companyId) {
    req.flash('error', 'Invalid SSO request');
    return res.redirect('/login');
  }

  const company = await Company.findById(companyId);
  if (!company || !company.sso || company.sso.provider !== 'okta') {
    req.flash('error', 'SSO is not configured for this company');
    return res.redirect('/login');
  }

  req.session.ssoCompanyId = companyId;
  req.session.ssoEmail = email;

  const baseUrl = ssoStrategies.getBaseUrl(req);
  const strategyName = ssoStrategies.registerOktaStrategy(company, baseUrl);

  passport.authenticate(strategyName, {
    scope: ['openid', 'profile', 'email']
  })(req, res, next);
}));

// SSO Callback: Okta
app.get('/auth/okta/callback', catchAsync(async (req, res, next) => {
  const companyId = req.session.ssoCompanyId;

  if (!companyId) {
    req.flash('error', 'Invalid SSO session');
    return res.redirect('/login');
  }

  const company = await Company.findById(companyId);
  if (!company) {
    req.flash('error', 'Company not found');
    return res.redirect('/login');
  }

  const baseUrl = ssoStrategies.getBaseUrl(req);
  const strategyName = ssoStrategies.registerOktaStrategy(company, baseUrl);

  passport.authenticate(strategyName, async (err, profile, info) => {
    if (err || !profile) {
      console.error('Okta SSO error:', err || info);
      req.flash('error', 'SSO authentication failed');
      return res.redirect('/login');
    }

    const user = await User.findOne({ email: profile.email.toLowerCase() }).populate('account');

    if (!user) {
      req.flash('error', 'No account found with this email. Please contact your administrator.');
      return res.redirect('/login');
    }

    if (user.account._id.toString() !== companyId) {
      req.flash('error', 'Account mismatch. Please contact your administrator.');
      return res.redirect('/login');
    }

    if (!user.ssoProfile || !user.ssoProfile.providerId) {
      user.ssoProfile = {
        provider: 'okta',
        providerId: profile.providerId,
        linkedAt: new Date()
      };

      const linkLog = new UserLog({
        user: user._id,
        action: 'sso_link',
        details: 'Okta account linked'
      });
      await linkLog.save();
    }

    user.ssoProfile.lastSSOLogin = new Date();
    await user.save();

    // Log SSO login
    const userLog = new UserLog({
      user: user._id,
      action: 'sso_login',
      details: 'Okta SSO login'
    });
    await userLog.save();

    delete req.session.ssoCompanyId;
    delete req.session.ssoEmail;

    req.logIn(user, (err) => {
      if (err) {
        console.error('Session login error:', err);
        req.flash('error', 'Login failed');
        return res.redirect('/login');
      }
      res.redirect('/user/projects');
    });
  })(req, res, next);
}));

// ==========================================
// END SSO AUTHENTICATION ROUTES
// ==========================================

const requirePasswordUpdate = catchAsync(async (req, res, next) => {
  if (req.user) {
    const user = await User.findById(req.user._id).populate('account');

    if (!user || !user.account) {
      return next();
    }

    const account = user.account;

    // Default to enabled if passwordPolicy doesn't exist (backward compatibility)
    const policyEnabled = !account.passwordPolicy || account.passwordPolicy.enabled !== false;

    if (!policyEnabled) {
      return next();
    }

    const expirationDays = (account.passwordPolicy && account.passwordPolicy.expirationDays) || 90;
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() - expirationDays);

    // If lastPasswordUpdate doesn't exist (old users) or is older than the threshold
    if (!user.lastPasswordUpdate || user.lastPasswordUpdate < expirationDate) {
      req.session.returnTo = req.originalUrl;
      const durationText = expirationDays === 90 ? '3 months' : expirationDays === 180 ? '6 months' : '1 year';
      req.flash('error', `Your password is older than ${durationText}. Please update your password to continue.`);
      return res.redirect('/user/updatePassword?required=true');
    }
  }
  next();
});


const handleLogout = (req, res, message) => {
  req.logout((err) => {
    if (err) {
      return next(err);
    }
    req.flash('error', message);
    return res.redirect('/login');
  });
};

// Boots someone out of a scenario if they are currently checked out
app.post('/force-checkout/:projectId/:scenarioId', isLoggedIn, validateObjectIds, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;

  try {
    const scenario = await Scenario.findById(scenarioId);

    if (!scenario) {
      req.flash('error', 'Scenario not found.');
      return res.redirect('user/projects');
    }

    // Update the current user ID and due date
    scenario.currentUserId = req.user._id.toString();
    scenario.dueDate = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now
    await scenario.save();

    req.flash('success', 'You have successfully checked out the scenario. You can now retry accessing it.');
    res.redirect(`/user/projects/${projectId}`);
  } catch (error) {
    console.error(error);
    req.flash('error', 'An error occurred while forcing the checkout.');
    res.redirect('back');
  }
}));

app.get('/user/updatePassword', isLoggedIn, catchAsync(async (req, res) => {
  // Render the password update page
  res.render('user/updatePassword');
}));

// Verify current password
app.post('/verify-current-password', isLoggedIn, catchAsync(async (req, res) => {
  const { currentPassword } = req.body;
  
  try {
    const user = await User.findById(req.user._id);
    
    // Use passport's authenticate method to verify password
    user.authenticate(currentPassword, (err, result) => {
      if (err) {
        return res.json({ success: false, message: 'Error verifying password' });
      }
      
      if (result) {
        res.json({ success: true });
      } else {
        res.json({ success: false, message: 'Current password is incorrect' });
      }
    });
  } catch (error) {
    res.json({ success: false, message: 'Error verifying password' });
  }
}));

// Update Password
app.post('/user/updatePassword', isLoggedIn, catchAsync(async (req, res) => {
  const { newPassword, confirmNewPassword } = req.body;

  if (newPassword !== confirmNewPassword) {
    return res.json({ success: false, message: 'Passwords do not match.' });
  }

  try {
    const user = await User.findById(req.user._id);

    await user.setPassword(newPassword);
    user.lastPasswordUpdate = new Date(); // Track when password was updated
    await user.save();

    const userLog = new UserLog({
      user: req.user._id,
      action: 'password_change'
    });
    await userLog.save();

    res.json({ success: true, message: 'Password updated successfully!' });
  } catch (error) {
    res.json({ success: false, message: 'Error updating your password.' });
  }
}));


// app.post('/user/updatePassword', isLoggedIn, catchAsync(async (req, res) => {
//   const { newPassword, confirmNewPassword } = req.body;

//   if (newPassword !== confirmNewPassword) {
//     req.flash('error', 'Passwords do not match.');
//     return res.redirect('/user/update-password'); // Redirect back to the password reset page
//   }

//   try {
//     const user = await User.findById(req.user._id); // Get the user from the session

//     await user.setPassword(newPassword); // Set the new password
//     await user.save(); // Save the user with the new password

//     const userLog = new UserLog({
//       user: req.user._id,
//       action: 'password_change'
//     });
//     await userLog.save();

//     req.flash('success', 'Your password has been updated successfully!');
//     res.redirect('/user/settings'); // Redirect to the profile page or a confirmation page
//   } catch (error) {
//     req.flash('error', 'Error updating your password.');
//     res.redirect('/user/settings');
//   }
// }));




app.get("/contact", (req, res) => {
  res.render('general/contact')
})

app.get("/contact/brad", (req, res) => {
  res.redirect('https://scheduler.zoom.us/bradford-fitch-eqco5q')
})

app.get("/about", (req, res) => {
  res.render('general/about')
})

app.get("/services", (req, res) => {
  res.render('general/services')
})

app.get("/privacy-policy", (req, res) => {
  res.render('general/privacyPolicy')
})

app.get("/privacyPolicy", (req, res) => {
  res.render('general/privacyPolicy')
})

////////////////
// Admin ROUTES
////////////////

// app.get("/admin", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
//   const users = await User.find({}).populate({
//       path: 'projects',
//       populate: { path: 'scenarios' }
//   });

//   for (let user of users) {
//       // Count projects where master is false
//       user.totalNonMasterProjects = user.projects.filter(project => !project.master).length;

//       // Sum scenarios in projects where master is true
//       user.totalMasterScenarios = user.projects.reduce((total, project) => {
//           return project.master ? total + project.scenarios.length : total;
//       }, 0);
//   }

//   res.render('admin/index', { users });
// }));
// app.get("/admin", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
//   const users = await User.find({}).populate('account')
//   // .populate({
//   //     path: 'projects',
//   //     populate: { path: 'scenarios' }
//   // });

//   const companies = await Company.find({}).populate('assumptions').populate('projects');

//   // const uniqueProjectsCountByCompany = await User.getUniqueNonMasterProjectsCountByCompany();


//   // // Object to store the number of users per company
//   // const userCountByCompany = {};

//   // for (let user of users) {
//   //     // Count projects where master is false
//   //     user.totalNonMasterProjects = user.projects.filter(project => !project.master).length;

//   //     // Sum scenarios in projects where master is true
//   //     user.totalMasterScenarios = user.projects.reduce((total, project) => {
//   //         return project.master ? total + project.scenarios.length : total;
//   //     }, 0);

//   //     // Assign the unique projects count for the user's company
//   //     user.uniqueProjectsCount = uniqueProjectsCountByCompany[user.company] || 0;

//   //     // Count the number of users per company
//   //     if (!userCountByCompany[user.company]) {
//   //         userCountByCompany[user.company] = 0;
//   //     }
//   //     userCountByCompany[user.company]++;
//   // }

//   res.render('admin/index', { users, companies });
// }));

app.get("/admin", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  const users = await User.find({})
    .populate({
      path: 'account',
      populate: {
        path: 'assumptions',
        populate: { path: 'scenarios' }
      }
    })
    .populate('projects'); // Populate the projects field

  const companies = await Company.find({}).populate('assumptions').populate('projects');

  // Calculate number of users per company
  const userCountByCompany = users.reduce((acc, user) => {
    if (user.account) {
      const accountId = user.account._id.toString();
      acc[accountId] = (acc[accountId] || 0) + 1;
    }
    return acc;
  }, {});

  res.render('admin/users', { users, companies, userCountByCompany });
}));

app.get("/admin/users", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  const users = await User.find({})
    .populate({
      path: 'account',
      populate: {
        path: 'assumptions',
        populate: { path: 'scenarios' }
      }
    })
    .populate('projects'); // Populate the projects field

    console.log("Users")
    console.log(users)

  const companies = await Company.find({}).populate('assumptions').populate('projects');

  // Calculate number of users per company
  const userCountByCompany = users.reduce((acc, user) => {
    if (user.account) {
      const accountId = user.account._id.toString();
      acc[accountId] = (acc[accountId] || 0) + 1;
    }
    return acc;
  }, {});

  res.render('admin/users', { users, companies, userCountByCompany });
}));

app.get("/admin/accounts", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  const accounts = await Company.find({}).populate('assumptions').populate('projects');

  res.render('admin/accounts', { accounts });
}));


// Delete User
app.delete("/user/:userId", isLoggedIn, isAdmin, validateObjectIds, catchAsync(async (req, res) => {
  const { userId } = req.params;
  const user = await User.findById(userId);

  if (!user) {
    req.flash('error', `Can't find user.`)
    return res.redirect("/admin/index");
  }

  if (user.admin === true ) {   
    req.flash('error', `You can't delete an admin user.`)
    return res.redirect("/admin/index");
  }

  // Find projects associated with the user
  const projects = await Project.find({ users: userId });

  for (const project of projects) {
      // Check if other users are also associated with this project
      const isSharedProject = project.users.length > 1;

      if (!isSharedProject) {
          // Delete all scenarios within the project
          await Scenario.deleteMany({ _id: { $in: project.scenarios } });

          // Delete the project
          await Project.findByIdAndDelete(project._id);
      } else {
          // If the project is shared, remove this user from the project's users array
          await Project.findByIdAndUpdate(project._id, { $pull: { users: userId } });
      }
  }

   // Finally, delete the user
   await User.findByIdAndDelete(userId);

   req.flash('success', `${user.fullName}'s account was successfully deleted.`);
   res.redirect("/admin");
}));

// Delete User
app.delete("/user/owner/:userId", isLoggedIn, isOwner, validateObjectIds, catchAsync(async (req, res) => {
  console.log("Hit Delete User via owner")
  
  const { userId } = req.params;
  console.log(userId)
  const user = await User.findById(userId);

  if (!user) {
    req.flash('error', `Can't find user.`)
    return res.redirect("/user/settings");
  }

  if (user.owner === true ) {   
    req.flash('error', `You can't delete an admin user.`)
    return res.redirect("/user/settings");
  }

  // Find projects associated with the user
  const projects = await Project.find({ users: userId });

  for (const project of projects) {
      // Check if other users are also associated with this project
      const isSharedProject = project.users.length > 1;

      if (!isSharedProject) {
          // Delete all scenarios within the project
          await Scenario.deleteMany({ _id: { $in: project.scenarios } });

          // Delete the project
          await Project.findByIdAndDelete(project._id);
      } else {
          // If the project is shared, remove this user from the project's users array
          await Project.findByIdAndUpdate(project._id, { $pull: { users: userId } });
      }
  }

   // Finally, delete the user
   await User.findByIdAndDelete(userId);

   req.flash('success', `${user.fullName}'s account was successfully deleted.`);
   res.redirect("/user/settings");
}));

// New User Page
app.get("/admin/newAccount", isLoggedIn, isAdmin, catchAsync(async (req, res) => {

 
 res.render('admin/newAccount');
}))

// Create New Account/Company 
app.post("/admin/newAccount", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  if (!req.body.account) throw new ExpressError('Invalid Account', 400);

  const { account } = req.body;
  const newCompany = new Company({ 
    name: account.name,
    hasProjectCap: account.hasProjectCap,
    projectCap: account.projectCap,
    status: account.status
  });

  // Find an admin user
  const adminUser = await User.findOne({ admin: true });
  
  // Get the admin's company with populated assumptions and scenarios
  const adminCompany = await Company.findById(adminUser.account).populate({
    path: 'assumptions',
    populate: {
      path: 'scenarios'
    }
  });
  
  if (adminCompany && adminCompany.assumptions) {
    // Create new project for the new company's assumptions
    const newProject = new Project({
      name: "Assumptions",
      master: true,
      datePlanning: new Date(),
      scenarios: [] // Will be populated with cloned scenarios
    });
    
    // Clone each scenario from the admin company's assumptions
    for (const sourceScenario of adminCompany.assumptions.scenarios) {
      const newScenario = new Scenario({
        name: sourceScenario.name,
        spaces: sourceScenario.spaces,
        designAssumptions: sourceScenario.designAssumptions,
        defaultSeating: sourceScenario.defaultSeating,
        flow: sourceScenario.flow,
        description: sourceScenario.description,
        attributes: sourceScenario.attributes,
        categoryColors: sourceScenario.categoryColors,
        categoryOrder: sourceScenario.categoryOrder,
        workpoints: sourceScenario.workpoints,
        master: sourceScenario.master
      });
      
      // Save the new scenario
      await newScenario.save();
      
      // Add the new scenario to the project
      newProject.scenarios.push(newScenario._id);
    }
    
    // Save the new project
    await newProject.save();
    
    // Associate the new project with the new company as its assumptions
    newCompany.assumptions = newProject._id;
  }
  
  // Save the new company
  await newCompany.save();

  req.flash('success', 'Successfully created a new account.');
  res.redirect('/admin/accounts');
}));

// app.post("/admin/newAccount", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
//   if (!req.body.account) throw new ExpressError('Invalid Account', 400);

//   const { account } = req.body;
//   const newCompany = new Company({ 
//     name: account.name,
//     hasProjectCap: account.hasProjectCap,
//     projectCap: account.projectCap,
//     status: account.status
//   });

//   // Find the master project from an admin user
//   const adminUser = await User.findOne({ admin: true });
//   const masterProject = await Project.findOne({ users: adminUser._id, master: true }).populate('scenarios');

//   if (masterProject) {
//     // Deep clone the master project and its scenarios
//     let clonedScenarios = await Promise.all(masterProject.scenarios.map(async (scenario) => {
//       let clonedScenario = new Scenario({ ...scenario.toObject(), _id: new mongoose.Types.ObjectId() });
//       await clonedScenario.save();
//       return clonedScenario._id;
//     }));
    
//     let clonedProject = new Project({ 
//       ...masterProject.toObject(), 
//       _id: new mongoose.Types.ObjectId(), 
//       // users: [newUser._id], 
//       scenarios: clonedScenarios,
//       datePlanning: new Date() // set a placeholder date
//     });
    
//     await clonedProject.save();

//     // Associate the cloned project with the new account
//     newCompany.assumptions = clonedProject._id;
//     await newCompany.save();
//   }

//   req.flash('success', 'Successfully created a new account.');
//   res.redirect('/admin/accounts');
// }));

app.get("/admin/account/:accountId", isLoggedIn, isAdmin, validateObjectIds, catchAsync(async (req, res) => {
  const { accountId } = req.params;
  const account = await Company.findById(accountId)
 
 res.render('admin/editAccount', {account});
}))

app.put("/admin/account/:accountId", isLoggedIn, isAdmin, validateObjectIds, catchAsync(async (req, res) => {
  if (!req.body.account) throw new ExpressError('Invalid Account', 400);
  const {accountId} = req.params;

  const account = await Company.findById(accountId);

  // console.log("account:")
  // console.log(account)

  // console.log("Body:")
  // console.log(req.body.account)

  account.name = req.body.account.name,
  account.hasProjectCap = req.body.account.hasProjectCap,
  account.projectCap = req.body.account.projectCap,
  account.status = req.body.account.status
  account.maxAllowedUsers = req.body.account.maxAllowedUsers

  await account.save();

  res.redirect('/admin/accounts')
}))

// New User Page
app.get("/admin/newUser", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  //  // Fetch all users
  //  const users = await User.find({});

  //  // Extract company names
  //  const companyNames = users.map(user => user.company);

  //  // Get unique company names
  //  const uniqueCompanyNames = [...new Set(companyNames)];
  
   const accounts = await Company.find({})

  res.render('admin/newUser', {accounts});
}))

// Edit User Page
app.get("/admin/editUser/:userId", isLoggedIn, isAdmin, validateObjectIds, catchAsync(async (req, res) => {
  const { userId } = req.params;
  const user = await User.findById(userId)
  const accounts = await Company.find({})
 
 res.render('admin/editUser', {user, accounts});
}))

// Update user Info
app.put("/admin/editUser/:userId", isLoggedIn, isAdmin, validateObjectIds, catchAsync(async (req, res) => {
  if (!req.body.user) throw new ExpressError('Invalid user settings', 400);

  const { userId } = req.params;
  const user = await User.findById(userId);
  if (!user) {
      req.flash('error', 'User not found');
      return res.redirect('/admin');
  }

  const newUserSettings = req.body.user;

  // Update user settings
  user.firstName = newUserSettings.firstName;
  user.lastName = newUserSettings.lastName;
  user.email = newUserSettings.email;
  // user.status = newUserSettings.status;
  user.owner = newUserSettings.owner;
  user.account = newUserSettings.account;
  // user.hasProjectCap = newUserSettings.hasProjectCap;
  // user.projectCap = newUserSettings.projectCap;

  await user.save();
 
  req.flash('success', `Successfully updated ${user.fullName}'s settings.`);
  res.redirect('/admin');
}))

// Create New User 
app.post("/admin/newUser", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  if (!req.body.user) throw new ExpressError('Invalid project', 400);

  const { user } = req.body;
  const newUser = new User({ 
    email: user.email.toLowerCase(), 
    username: user.email.toLowerCase(),
    firstName: user.firstName, 
    lastName: user.lastName,
    owner: user.owner,
    account: user.account,
    admin: false
  });
  await User.register(newUser, user.password);

  // Find the master project from an admin user
  const adminUser = await User.findOne({ admin: true });
  const masterProject = await Project.findOne({ users: adminUser._id, master: true }).populate('scenarios');

  if (masterProject) {
    // Deep clone the master project and its scenarios
    let clonedScenarios = await Promise.all(masterProject.scenarios.map(async (scenario) => {
      let clonedScenario = new Scenario({ ...scenario.toObject(), _id: new mongoose.Types.ObjectId() });
      await clonedScenario.save();
      return clonedScenario._id;
    }));
    
    let clonedProject = new Project({ 
      ...masterProject.toObject(), 
      _id: new mongoose.Types.ObjectId(), 
      users: [newUser._id], 
      scenarios: clonedScenarios,
      datePlanning: new Date() // set a placeholder date
    });
    
    await clonedProject.save();

    // Associate the cloned project with the new user
    newUser.projects.push(clonedProject._id);
    await newUser.save();
  }

  req.flash('success', 'Successfully created a new user.');
  res.redirect('/admin');
}));


// Toggle Status of User
app.put("/admin/:userId/toggleStatus", isLoggedIn, isAdmin, validateObjectIds, catchAsync(async (req, res) => {
  const { userId } = req.params;
  const user = await User.findById(userId);

  if (!user) {
    req.flash('error', `Can't find user.`)
    return res.redirect("/admin");
  }

  if (user.status === "Active") {
    user.status = "Frozen"
  } else {
    user.status = "Active"
  }

  await user.save()

  req.flash('success', `${user.fullName} is now ${user.status}`)
  res.redirect("/admin")
}))



////////////////
// USER ROUTES
////////////////

app.get("/user", isLoggedIn, requirePasswordUpdate, isActive, catchAsync(async (req, res) => {
  const { page = 1 } = req.query; // Default to page 1
  const limit = 10; // Projects per page
  const id = res.locals.currentUser._id;

  // Find the user and set up project filter based on ownership
  const user = await User.findById(id).populate({
      path: 'account',
      populate: { path: 'projects' }
  });

  let projectFilter = { master: false, phase: "planning" }; // Added phase filter
  if (user.owner) {
      projectFilter['_id'] = { $in: user.account.projects };
  } else {
      projectFilter['_id'] = { $in: user.projects };
  }

  // Fetch sorted and paginated projects by `dateCreated`
  const projects = await Project.find(projectFilter)
      .sort({ dateCreated: -1 }) // Sort by dateCreated (most recent first)
      .limit(limit)
      .skip((page - 1) * limit);

  const totalProjects = await Project.countDocuments(projectFilter);
  const totalPages = Math.ceil(totalProjects / limit);

  let projectCategories = [];
  let noCategory = 0;
  projects.forEach(p => {
      if (p.category && p.category.length > 0) {
          if (!projectCategories.includes(p.category)) {
            projectCategories.push(p.category);
          }
      } else {
          if (noCategory === 0) {
            projectCategories.push("No Category");
          }
          noCategory += 1;
      }
  });

  res.render("user/project/index", {
      projects,
      userId: id.toString(),
      totalPages,
      currentPage: parseInt(page),
      projectCategories
  });
}));

app.get("/user/settings", isLoggedIn, isActive, catchAsync(async (req, res) => {
  const id = res.locals.currentUser._id; // or req.user._id
  const user = await User.findById(id).populate("account");

  if (user.owner && user.owner === true) {
      // Pagination parameters
      const page = parseInt(req.query.page) || 1;
      const limit = 25;
      const skip = (page - 1) * limit;

      // Find all users associated with the user's account
      const accountId = user.account._id;
      const usersInAccount = await User.find({ account: accountId });

      // Extract user IDs
      const userIds = usersInAccount.map(u => u._id);

      // Retrieve user logs for these users
      const userLogs = await UserLog.find({ user: { $in: userIds } })
                                    .populate("user")
                                    .sort({ timestamp: -1 })
                                    .skip(skip)
                                    .limit(limit);

      // Count total logs for pagination
      const totalLogs = await UserLog.countDocuments({ user: { $in: userIds } });

      res.render("user/settings", { user, usersInAccount, userLogs, page, totalPages: Math.ceil(totalLogs / limit) });
  } else {
      res.render("user/settings", { user, usersInAccount: [], userLogs: [], page: 1, totalPages: 1 });
  }
}));

// OWNER PRIVILEGE: Update password policy settings
app.put("/user/settings/password-policy", isLoggedIn, isOwner, catchAsync(async (req, res) => {
    const user = await User.findById(req.user._id).populate("account");

    if (!user || !user.account) {
        req.flash('error', 'Account not found.');
        return res.redirect('/user/settings');
    }

    const { passwordPolicy } = req.body;
    const validDays = [90, 180, 365];
    const expirationDays = parseInt(passwordPolicy.expirationDays);

    if (!validDays.includes(expirationDays)) {
        req.flash('error', 'Invalid expiration period.');
        return res.redirect('/user/settings');
    }

    const account = await Company.findById(user.account._id);
    if (!account.passwordPolicy) account.passwordPolicy = {};
    account.passwordPolicy.enabled = passwordPolicy.enabled === 'true';
    account.passwordPolicy.expirationDays = expirationDays;
    await account.save();

    req.flash('success', 'Password policy updated successfully.');
    res.redirect('/user/settings');
}));

// OWNER PRIVILEGE: Update SSO settings
app.put("/user/settings/sso", isLoggedIn, isOwner, catchAsync(async (req, res) => {
    const user = await User.findById(req.user._id).populate("account");

    if (!user || !user.account) {
        req.flash('error', 'Account not found.');
        return res.redirect('/user/settings');
    }

    const { provider, config } = req.body;

    // Validate the SSO config
    const { error } = ssoConfigSchema.validate({ provider, config });
    if (error) {
        req.flash('error', `Invalid SSO configuration: ${error.details[0].message}`);
        return res.redirect('/user/settings');
    }

    // Test SSO connection before saving (for non-password providers)
    if (provider !== 'password') {
        try {
            if (provider === 'auth0') {
                // Test Auth0 by fetching OpenID configuration
                const openidUrl = `https://${config.auth0Domain}/.well-known/openid-configuration`;
                const response = await fetch(openidUrl, { method: 'GET', timeout: 10000 });
                if (!response.ok) {
                    req.flash('error', `Auth0 connection failed: Unable to reach Auth0 domain. Please verify your domain is correct.`);
                    return res.redirect('/user/settings');
                }
                const openidConfig = await response.json();
                if (!openidConfig.authorization_endpoint) {
                    req.flash('error', `Auth0 connection failed: Invalid OpenID configuration returned.`);
                    return res.redirect('/user/settings');
                }
            } else if (provider === 'azure') {
                // Test Azure AD by fetching OpenID configuration
                const openidUrl = `https://login.microsoftonline.com/${config.azureTenantId}/v2.0/.well-known/openid-configuration`;
                const response = await fetch(openidUrl, { method: 'GET', timeout: 10000 });
                if (!response.ok) {
                    req.flash('error', `Azure AD connection failed: Unable to verify Tenant ID. Please check your Tenant ID is correct.`);
                    return res.redirect('/user/settings');
                }
                const openidConfig = await response.json();
                if (!openidConfig.authorization_endpoint) {
                    req.flash('error', `Azure AD connection failed: Invalid OpenID configuration returned.`);
                    return res.redirect('/user/settings');
                }
            } else if (provider === 'google') {
                // Test Google by fetching OpenID configuration
                const openidUrl = 'https://accounts.google.com/.well-known/openid-configuration';
                const response = await fetch(openidUrl, { method: 'GET', timeout: 10000 });
                if (!response.ok) {
                    req.flash('error', `Google connection failed: Unable to reach Google OAuth servers.`);
                    return res.redirect('/user/settings');
                }
                // For Google, we can't fully validate client credentials without OAuth flow,
                // but we at least know Google's servers are reachable
            } else if (provider === 'okta') {
                // Test Okta by fetching OpenID configuration
                const authServerId = config.oktaAuthServerId || 'default';
                const openidUrl = `https://${config.oktaDomain}/oauth2/${authServerId}/.well-known/openid-configuration`;
                const response = await fetch(openidUrl, { method: 'GET', timeout: 10000 });
                if (!response.ok) {
                    req.flash('error', `Okta connection failed: Unable to reach Okta domain. Please verify your domain is correct.`);
                    return res.redirect('/user/settings');
                }
                const openidConfig = await response.json();
                if (!openidConfig.authorization_endpoint) {
                    req.flash('error', `Okta connection failed: Invalid OpenID configuration returned.`);
                    return res.redirect('/user/settings');
                }
            }
        } catch (fetchError) {
            console.error('SSO connection test failed:', fetchError);
            req.flash('error', `SSO connection test failed: ${fetchError.message}. Please verify your configuration.`);
            return res.redirect('/user/settings');
        }
    }

    const account = await Company.findById(user.account._id);

    // Initialize SSO object if it doesn't exist
    if (!account.sso) {
        account.sso = {};
    }

    // Store previous provider for logging
    const previousProvider = account.sso.provider || 'password';

    // Update SSO settings
    account.sso.provider = provider;
    account.sso.enabled = provider !== 'password';

    // Initialize config if it doesn't exist
    if (!account.sso.config) {
        account.sso.config = {};
    }

    // Handle provider-specific config with encryption for secrets
    if (provider === 'auth0') {
        account.sso.config.auth0Domain = config.auth0Domain;
        account.sso.config.auth0ClientId = config.auth0ClientId;
        // Only update secret if provided (not masked)
        if (config.auth0ClientSecret && !config.auth0ClientSecret.startsWith('***')) {
            account.sso.config.auth0ClientSecret = encrypt(config.auth0ClientSecret);
        }
        // Clear other provider configs
        account.sso.config.azureTenantId = null;
        account.sso.config.azureClientId = null;
        account.sso.config.azureClientSecret = null;
        account.sso.config.googleClientId = null;
        account.sso.config.googleClientSecret = null;
        account.sso.config.googleHdDomain = null;
        account.sso.config.oktaDomain = null;
        account.sso.config.oktaClientId = null;
        account.sso.config.oktaClientSecret = null;
        account.sso.config.oktaAuthServerId = null;
    } else if (provider === 'azure') {
        account.sso.config.azureTenantId = config.azureTenantId;
        account.sso.config.azureClientId = config.azureClientId;
        if (config.azureClientSecret && !config.azureClientSecret.startsWith('***')) {
            account.sso.config.azureClientSecret = encrypt(config.azureClientSecret);
        }
        // Clear other provider configs
        account.sso.config.auth0Domain = null;
        account.sso.config.auth0ClientId = null;
        account.sso.config.auth0ClientSecret = null;
        account.sso.config.googleClientId = null;
        account.sso.config.googleClientSecret = null;
        account.sso.config.googleHdDomain = null;
        account.sso.config.oktaDomain = null;
        account.sso.config.oktaClientId = null;
        account.sso.config.oktaClientSecret = null;
        account.sso.config.oktaAuthServerId = null;
    } else if (provider === 'google') {
        account.sso.config.googleClientId = config.googleClientId;
        if (config.googleClientSecret && !config.googleClientSecret.startsWith('***')) {
            account.sso.config.googleClientSecret = encrypt(config.googleClientSecret);
        }
        account.sso.config.googleHdDomain = config.googleHdDomain || null;
        // Clear other provider configs
        account.sso.config.auth0Domain = null;
        account.sso.config.auth0ClientId = null;
        account.sso.config.auth0ClientSecret = null;
        account.sso.config.azureTenantId = null;
        account.sso.config.azureClientId = null;
        account.sso.config.azureClientSecret = null;
        account.sso.config.oktaDomain = null;
        account.sso.config.oktaClientId = null;
        account.sso.config.oktaClientSecret = null;
        account.sso.config.oktaAuthServerId = null;
    } else if (provider === 'okta') {
        account.sso.config.oktaDomain = config.oktaDomain;
        account.sso.config.oktaClientId = config.oktaClientId;
        if (config.oktaClientSecret && !config.oktaClientSecret.startsWith('***')) {
            account.sso.config.oktaClientSecret = encrypt(config.oktaClientSecret);
        }
        account.sso.config.oktaAuthServerId = config.oktaAuthServerId || null;
        // Clear other provider configs
        account.sso.config.auth0Domain = null;
        account.sso.config.auth0ClientId = null;
        account.sso.config.auth0ClientSecret = null;
        account.sso.config.azureTenantId = null;
        account.sso.config.azureClientId = null;
        account.sso.config.azureClientSecret = null;
        account.sso.config.googleClientId = null;
        account.sso.config.googleClientSecret = null;
        account.sso.config.googleHdDomain = null;
    } else {
        // Password - clear all SSO configs
        account.sso.config = {};

        // Handle password policy updates if provided
        if (config && (config.passwordPolicyEnabled !== undefined || config.passwordPolicyExpiration !== undefined)) {
            if (!account.passwordPolicy) {
                account.passwordPolicy = {};
            }
            if (config.passwordPolicyEnabled !== undefined) {
                account.passwordPolicy.enabled = config.passwordPolicyEnabled === 'true';
            }
            if (config.passwordPolicyExpiration !== undefined) {
                const days = parseInt(config.passwordPolicyExpiration, 10);
                if ([90, 180, 365].includes(days)) {
                    account.passwordPolicy.expirationDays = days;
                }
            }
        }
    }

    account.sso.lastModified = new Date();
    account.sso.modifiedBy = user._id;

    await account.save();

    // Log the change
    let logDetails = `Authentication method changed from ${previousProvider} to ${provider}`;
    if (provider === 'password' && config && config.passwordPolicyEnabled !== undefined) {
        logDetails += ` (password expiration: ${config.passwordPolicyEnabled === 'true' ? 'enabled' : 'disabled'})`;
    }
    const userLog = new UserLog({
        user: user._id,
        action: 'sso_config_change',
        details: logDetails
    });
    await userLog.save();

    req.flash('success', `Authentication settings updated successfully.`);
    res.redirect('/user/settings');
}));

// OWNER PRIVILEGE: Test SSO connection
app.post("/user/settings/sso/test", isLoggedIn, isOwner, catchAsync(async (req, res) => {
    const user = await User.findById(req.user._id).populate("account");

    if (!user || !user.account) {
        return res.json({ success: false, message: 'Account not found.' });
    }

    const { provider, config } = req.body;

    // Basic validation that required fields are present
    if (provider === 'auth0') {
        if (!config.auth0Domain || !config.auth0ClientId || !config.auth0ClientSecret) {
            return res.json({ success: false, message: 'Missing required Auth0 configuration fields.' });
        }
        // Validate domain format (Auth0 domains can be *.auth0.com, *.us.auth0.com, *.eu.auth0.com, etc. or custom domains)
        if (!config.auth0Domain.match(/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.auth0\.com$|^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/)) {
            return res.json({ success: false, message: 'Invalid Auth0 domain format. Expected: yourcompany.auth0.com or yourcompany.us.auth0.com' });
        }
    } else if (provider === 'azure') {
        if (!config.azureTenantId || !config.azureClientId || !config.azureClientSecret) {
            return res.json({ success: false, message: 'Missing required Azure AD configuration fields.' });
        }
        // Validate tenant ID format (GUID)
        if (!config.azureTenantId.match(/^[a-f0-9-]{36}$/i)) {
            return res.json({ success: false, message: 'Invalid Azure Tenant ID format. Expected: GUID format.' });
        }
    } else if (provider === 'google') {
        if (!config.googleClientId || !config.googleClientSecret) {
            return res.json({ success: false, message: 'Missing required Google configuration fields.' });
        }
    } else if (provider === 'okta') {
        if (!config.oktaDomain || !config.oktaClientId || !config.oktaClientSecret) {
            return res.json({ success: false, message: 'Missing required Okta configuration fields.' });
        }
        // Validate domain format (Okta domains: *.okta.com, *.oktapreview.com, or custom domains)
        if (!config.oktaDomain.match(/^[a-zA-Z0-9-]+\.okta\.com$|^[a-zA-Z0-9-]+\.oktapreview\.com$|^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/)) {
            return res.json({ success: false, message: 'Invalid Okta domain format. Expected: yourcompany.okta.com or yourcompany.oktapreview.com' });
        }
    }

    // Check if encryption is configured
    if (!isEncryptionConfigured()) {
        return res.json({ success: false, message: 'SSO encryption is not configured. Please contact the administrator.' });
    }

    // For now, just validate the config format
    // In a production environment, you might want to actually test the OAuth flow
    return res.json({
        success: true,
        message: `${provider.charAt(0).toUpperCase() + provider.slice(1)} configuration appears valid. Save to apply changes.`
    });
}));

// OWNER PRIVILEGE: Get new user page
// New User Page
app.get("/user/newUser", isLoggedIn, isOwner, catchAsync(async (req, res) => {
  const id = res.locals.currentUser._id; // or req.user._id
  const user = await User.findById(id).populate("account");
  const usersInAccount = await User.find({ account: user.account._id });
  const account = user.account

  console.log("usersInAccount")
  console.log(usersInAccount)
  console.log("account.maxAllowedUsers")
  console.log(account.maxAllowedUsers)

  if (account.maxAllowedUsers && account.maxAllowedUsers > usersInAccount.length) {
    // Check if company uses SSO
    const usesSSO = account.sso && account.sso.enabled && account.sso.provider !== 'password';
    res.render('admin/ownerNewUser', { usesSSO });
    console.log("Proceed to create new user form")
  } else {
    console.log("Redirecting")
    req.flash("error", `You are at your maximum number of allowed users for your company's account.`)
    res.redirect("/user/settings")
  }
}))

// OWNER PRIVLEGE: IF USER AVAILABLE FOR ACCOUNT, CREATE NEW USER
app.post("/user/newUser", isLoggedIn, isOwner, catchAsync(async (req, res) => {
  console.log("Hit new user post")

  const id = res.locals.currentUser._id; // or req.user._id
  const user = await User.findById(id).populate("account");
  const usersInAccount = await User.find({ account: user.account._id });
  const account = user.account

  console.log("usersInAccount")
  console.log(usersInAccount)
  console.log("account.maxAllowedUsers")
  console.log(account.maxAllowedUsers)

  if (account.maxAllowedUsers && account.maxAllowedUsers > usersInAccount.length) {
    if (!req.body.user) throw new ExpressError('Invalid project', 400);

    // Check if company uses SSO
    const usesSSO = account.sso && account.sso.enabled && account.sso.provider !== 'password';

    // Determine password: use provided password or generate random one for SSO users
    let password = req.body.user.password;
    if (usesSSO && !password) {
      // Generate a cryptographically secure random password (will never be used for SSO)
      password = require('crypto').randomBytes(32).toString('base64');
    }

    // const { user } = req.body;
    const newUser = new User({
      email: req.body.user.email.toLowerCase(),
      username: req.body.user.email.toLowerCase(),
      firstName: req.body.user.firstName,
      lastName: req.body.user.lastName,
      owner: false,
      account: user.account,
      admin: false
    });
    await User.register(newUser, password);

    // Find the master project from an admin user
    // const adminUser = await User.findOne({ admin: true });
    // const masterProject = await Project.findOne({ users: adminUser._id, master: true }).populate('scenarios');

    // if (masterProject) {
    //   // // Deep clone the master project and its scenarios
    //   // let clonedScenarios = await Promise.all(masterProject.scenarios.map(async (scenario) => {
    //   //   let clonedScenario = new Scenario({ ...scenario.toObject(), _id: new mongoose.Types.ObjectId() });
    //   //   await clonedScenario.save();
    //   //   return clonedScenario._id;
    //   // }));
      
    //   // let clonedProject = new Project({ 
    //   //   ...masterProject.toObject(), 
    //   //   _id: new mongoose.Types.ObjectId(), 
    //   //   users: [newUser._id], 
    //   //   scenarios: clonedScenarios,
    //   //   datePlanning: new Date() // set a placeholder date
    //   // });
      
    //   // await clonedProject.save();

    //   // Associate the cloned project with the new user
    //   newUser.projects.push(clonedProject._id);
      
    // }

    await newUser.save();

    req.flash('success', 'Successfully created a new user.');
    res.redirect("/user/settings");
  } else {
    req.flash("error", `You are at your maximum number of allowed users for your company's account.`)
    res.redirect("/user/settings")
  } 

}))

// app.get("/user/projects", isLoggedIn, isActive, catchAsync(async (req, res) => {
//   const id = res.locals.currentUser._id;
//   const user = await User.findById(id).populate({
//                                                   path: 'account',
//                                                   populate: {
//                                                     path: 'projects'
//                                                   }
//                                                 });

//   let showProjects;
//   if (user.owner) {
//       // If the user is an owner, fetch all projects where master is false for their company
//       // const companyUsers = await User.find({ company: user.company });
//       // const companyProjectIds = new Set(companyUsers.flatMap(companyUser => companyUser.projects));
//       // showProjects = await Project.find({ _id: { $in: Array.from(companyProjectIds) }, master: false });
//       showProjects = user.account.projects
//   } else {
//       // If the user is not an owner, populate their projects with master = false
//       await user.populate({
//           path: 'projects',
//           match: { master: false }
//       });
//       showProjects = user.projects;
//   }

//   res.render("user/project/index", { projects: showProjects, userId: id.toString() });
// }));

app.get("/user/projects", isLoggedIn, requirePasswordUpdate, isActive, catchAsync(async (req, res) => {
  const { page = 1 } = req.query; // Default to page 1
  const limit = 10; // Projects per page
  const id = res.locals.currentUser._id;

  // Find the user and set up project filter based on ownership
  const user = await User.findById(id).populate({
      path: 'account',
      populate: { path: 'projects' }
  });

  let projectFilter = { master: false, phase: "planning" }; // Added phase filter
  if (user.owner) {
      projectFilter['_id'] = { $in: user.account.projects };
  } else {
      projectFilter['_id'] = { $in: user.projects };
  }

  // Fetch sorted and paginated projects by `dateCreated`
  const projects = await Project.find(projectFilter)
      .sort({ dateCreated: -1 }) // Sort by dateCreated (most recent first)
      .limit(limit)
      .skip((page - 1) * limit);

  const totalProjects = await Project.countDocuments(projectFilter);
  const totalPages = Math.ceil(totalProjects / limit);

  let projectCategories = [];
  let noCategory = 0;
  projects.forEach(p => {
      if (p.category && p.category.length > 0) {
          if (!projectCategories.includes(p.category)) {
            projectCategories.push(p.category);
          }
      } else {
          if (noCategory === 0) {
            projectCategories.push("No Category");
          }
          noCategory += 1;
      }
  });

  res.render("user/project/index", {
      projects,
      userId: id.toString(),
      totalPages,
      currentPage: parseInt(page),
      projectCategories
  });
}));

app.get("/user/projects/construction", isLoggedIn, isActive, catchAsync(async (req, res) => {
  const { page = 1 } = req.query; // Default to page 1
  const limit = 10; // Projects per page
  const id = res.locals.currentUser._id;

  // Find the user and set up project filter based on ownership
  const user = await User.findById(id).populate({
      path: 'account',
      populate: { path: 'projects' }
  });

  let projectFilter = { master: false, phase: "construction" }; // Added phase filter
  if (user.owner) {
      projectFilter['_id'] = { $in: user.account.projects };
  } else {
      projectFilter['_id'] = { $in: user.projects };
  }

  // Fetch sorted and paginated projects by `dateCreated`
  const projects = await Project.find(projectFilter)
      .sort({ dateCreated: -1 }) // Sort by dateCreated (most recent first)
      .limit(limit)
      .skip((page - 1) * limit);

  const totalProjects = await Project.countDocuments(projectFilter);
  const totalPages = Math.ceil(totalProjects / limit);

  let projectCategories = [];
  let noCategory = 0;
  projects.forEach(p => {
      if (p.category && p.category.length > 0) {
          if (!projectCategories.includes(p.category)) {
            projectCategories.push(p.category);
          }
      } else {
          if (noCategory === 0) {
            projectCategories.push("No Category");
          }
          noCategory += 1;
      }
  });

  res.render("user/project/construction", {
      projects,
      userId: id.toString(),
      totalPages,
      currentPage: parseInt(page),
      projectCategories
  });
}));

app.get("/user/projects/completed", isLoggedIn, isActive, catchAsync(async (req, res) => {
  const { page = 1 } = req.query; // Default to page 1
  const limit = 10; // Projects per page
  const id = res.locals.currentUser._id;

  // Find the user and set up project filter based on ownership
  const user = await User.findById(id).populate({
      path: 'account',
      populate: { path: 'projects' }
  });

  let projectFilter = { master: false, phase: "completed" }; // Added phase filter
  if (user.owner) {
      projectFilter['_id'] = { $in: user.account.projects };
  } else {
      projectFilter['_id'] = { $in: user.projects };
  }

  // Fetch sorted and paginated projects by `dateCreated`
  const projects = await Project.find(projectFilter)
      .sort({ dateCreated: -1 }) // Sort by dateCreated (most recent first)
      .limit(limit)
      .skip((page - 1) * limit);

  const totalProjects = await Project.countDocuments(projectFilter);
  const totalPages = Math.ceil(totalProjects / limit);

  let projectCategories = [];
  let noCategory = 0;
  projects.forEach(p => {
      if (p.category && p.category.length > 0) {
          if (!projectCategories.includes(p.category)) {
            projectCategories.push(p.category);
          }
      } else {
          if (noCategory === 0) {
            projectCategories.push("No Category");
          }
          noCategory += 1;
      }
  });

  res.render("user/project/completed", {
      projects,
      userId: id.toString(),
      totalPages,
      currentPage: parseInt(page),
      projectCategories
  });
}));



app.get("/user/projects/:projectId/getUserDetails", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId } = req.params;

  try {
      const project = await Project.findById(projectId);
      if (!project) {
          return res.status(404).json({ message: "Project not found" });
      }

      // Find User
      const userId = res.locals.currentUser._id;
      const user = await User.findById(userId);
      const companyUsers = await User.find({ account: user.account });

      let usersAssociatedWithProject = [];
      let usersNotAssociatedWithProject = [];

      for (let companyUser of companyUsers) {
          if (companyUser.projects.includes(projectId) || companyUser.owner) {
              usersAssociatedWithProject.push(companyUser);
          } else {
              usersNotAssociatedWithProject.push(companyUser);
          }
      }

      res.json({
          usersAssociatedWithProject,
          usersNotAssociatedWithProject
      });
  } catch (error) {
      res.status(500).json({ message: "An error occurred", error });
  }
}));

app.put("/user/projects/:projectId/updateProjectAccess", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId } = req.params;
  const { userIds = [] } = req.body; // Extract userIds from req.body, default to an empty array if not present

  // console.log("userIds")
  // console.log(userIds)

  const project = await Project.findById(projectId).populate('users');
  if (!project) {
      req.flash('error', 'Project not found.');
      return res.redirect('/user/projects');
  }

  // Check if any of the users are owners, add them to userIds if need be
  for (let user of project.users) {
    if (user.owner === true) {
      userIds.push(user._id.toString())
    }
  }

  // Find all users in the company
  const companyUsers = await User.find({ account: req.user.account });

  // Update project's users array
  project.users = userIds;
  await project.save();

  // Add the project to the users' projects array and remove from those not associated
  for (let companyUser of companyUsers) {
      if (userIds.includes(companyUser._id.toString())) {
          if (!companyUser.projects.includes(projectId)) {
              companyUser.projects.push(projectId);
          }
      } else {
          companyUser.projects = companyUser.projects.filter(projId => projId.toString() !== projectId);
      }
      await companyUser.save();
  }

  req.flash('success', 'Successfully updated project access');
  res.redirect("/user/projects");
}));

app.put("/user/projects/:projectId/updateStatus", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log(req.body.phase)

  const { projectId } = req.params;
  const project = await Project.findById(projectId);

  project.phase = req.body.phase;

  await project.save();

  res.json({ status: "success" });
}));

// New Project Page
app.get("/user/projects/new", isLoggedIn, isActive, catchAsync(async (req, res) => {
  const id = res.locals.currentUser._id;

  // Find the user and set up project filter based on ownership
  const user = await User.findById(id).populate({
    path: 'account',
    populate: { path: 'projects' }
  });

  let projectFilter = { master: false }; // Added phase filter
  if (user.owner) {
    projectFilter['_id'] = { $in: user.account.projects };
  } else {
    projectFilter['_id'] = { $in: user.projects };
  }

  // Fetch sorted and paginated projects by `dateCreated`
  const projects = await Project.find(projectFilter)

  let projectCategories = [];
  projects.forEach(p => {
    if (p.category && p.category.length > 0) {
      if (!projectCategories.includes(p.category)) {
        projectCategories.push(p.category);
      }
    } 
  });
  
  res.render("user/project/new", {projectCategories});
}));



// Create new project
app.post("/user/projects", isLoggedIn, isActive, checkProjectCap, validateProject, catchAsync(async (req, res) => {
  if(!req.body.project) throw new ExpressError('Invalid project', 400);

  // Check if datePlanning is in the past
  const today = new Date();
  const oneYearFromToday = new Date();
  oneYearFromToday.setFullYear(today.getFullYear() + 1);

  if (req.body.project.datePlanning) {
    const planningDate = new Date(req.body.project.datePlanning);
    if (planningDate < today) {
      req.body.project.datePlanning = oneYearFromToday.toISOString().split('T')[0];
      req.flash('error', 'The planning date was in the past, so it was set to one year from today.');
    }
  } else {
    // If no date provided, set to one year from today
    req.body.project.datePlanning = oneYearFromToday.toISOString().split('T')[0];
  }

  // Find User
  const userId = res.locals.currentUser._id;
  const user = await User.findById(userId).populate("account");

  // Find Account
  const account = await Company.findById(user.account._id)

  // Find Project
  const project = new Project(req.body.project);
  project.users.push(userId);
  await project.save();

  // Push Project to User
  user.projects.push(project);
  await user.save();

  // Push Project to Account
  account.projects.push(project)
  await account.save();

  // Log Project Creation
  const userLog = new UserLog({
    user: userId,
    action: 'project_creation',
    details: project._id
  });
  
  await userLog.save();

  req.flash('success', 'Successfully made a new project')
  res.redirect(`/user/projects/${project._id}`);
}));

// Edit a project
app.get("/user/projects/:projectId/edit", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId)

    const id = res.locals.currentUser._id;

    // Find the user and set up project filter based on ownership
    const user = await User.findById(id).populate({
      path: 'account',
      populate: { path: 'projects' }
    });

    let projectFilter = { master: false}; // Added phase filter
    if (user.owner) {
      projectFilter['_id'] = { $in: user.account.projects };
    } else {
      projectFilter['_id'] = { $in: user.projects };
    }

    // Fetch sorted and paginated projects by `dateCreated`
    const projects = await Project.find(projectFilter)

    let projectCategories = [];
    projects.forEach(p => {
      if (p.category && p.category.length > 0) {
        if (!projectCategories.includes(p.category)) {
          projectCategories.push(p.category);
        }
      } 
    });

    res.render("user/project/edit", { project, projectId, projectCategories })
  } catch (err) {
    console.error(err);
    res.status(500).render("error", { error: err }); // Render an error page or handle the error as needed
  }
}));

// Update a Project
app.put("/user/projects/:projectId", isLoggedIn, validateObjectIds, verifyUser, validateProject, catchAsync(async (req, res) => {
  if(!req.body.project) throw new ExpressError('Invalid project', 400);
  const { projectId } = req.params;
  const project = await Project.findById(projectId)

  
  // Update the properties of the space
  Object.assign(project, req.body.project);

  console.log("Updating Project");
  // Save the scenario document
  await project.save();
  console.log("Project Updated");
  req.flash('success', 'Project successfully updated.')
  res.redirect(`/user/projects/${projectId}`);

}));

// Delete project
app.delete("/user/projects/:projectId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(projects.deleteProject));

// Delete Scenario
app.delete("/user/projects/:projectId/scenarios/:scenarioId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;

  const scenario = await Scenario.findById(scenarioId)


  // Delete Departments
  if (scenario.departments && scenario.departments.length > 0) {
    for (let i = 0; i < scenario.departments.length; i++) {
      const department = scenario.departments[i]
      console.log(`Deleting department id: ${department._id}`)
      await Department.findByIdAndDelete(department._id);
    }
  }

  // Remove the scenario from the project's scenarios array
  await Project.findByIdAndUpdate(projectId, { $pull: { scenarios: scenarioId } });

  await Scenario.findByIdAndDelete(scenarioId);
  res.redirect(`/user/projects/${projectId}`);
}));


// Checks what the current access settings are when you click the share button so that it can update the share modal, contextual to settings
app.get("/user/projects/:projectId/scenarios/:scenarioId/checkAccessStatus", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;

  try {
    const scenario = await Scenario.findById(scenarioId);
    if (!scenario) {
      return res.status(404).json({ message: "Scenario not found" });
    }

    let accessStatus = false;
    let hasPassword = false

    if (scenario.sharing.sharingEnabled) {
      accessStatus = scenario.sharing.sharingEnabled
    }

    if (scenario.sharing.password && scenario.sharing.password.length > 0) {
      hasPassword = true;
    }
    
    res.json({accessStatus: accessStatus, hasPassword: hasPassword});
  } catch (error) {
    res.status(500).json({ message: "An error occurred", error });
  }

}));

// Update share access
app.put("/user/projects/:projectId/scenarios/:scenarioId/shareAccess", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit share access")
  const { scenarioId } = req.params;
  const { sharingEnabled, password } = req.body;

  try {
    const scenario = await Scenario.findById(scenarioId);
    if (!scenario) {
      return res.status(404).json({ message: "Scenario not found" });
    }

    scenario.sharing.sharingEnabled = sharingEnabled === true;
    
    if (sharingEnabled === true && password) {
      const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
      scenario.sharing.password = hashedPassword;
    } else {
      scenario.sharing.password = null;
    }

    await scenario.save();
    res.status(200).json({ message: "Sharing settings updated" });
  } catch (error) {
    res.status(500).json({ message: "An error occurred", error });
  }
}));

app.get("/user/projects/:projectId/scenarios/:scenarioId/guestProgram", validateObjectIds, catchAsync(async (req, res) => {
  try {
    const { scenarioId } = req.params;
  
    const scenario = await Scenario.findById(scenarioId)
  
    if (!scenario) {
      req.flash('error', 'This scenario does not exist.');
      return res.redirect('/')
    }
  
    if (scenario.sharing.sharingEnabled === false) {
      req.flash('error', 'This scenario does not allow sharing. Please contact the scenario owner to adjust the settings and for the password.');
      return res.redirect('/'); // Redirect to a user-specific or home page
    }
  
    res.render("user/scenario/guestProgram", {scenarioId, flow: scenario.flow})
  } catch {
    req.flash('error', 'This scenario does not exist.');
    return res.redirect('/');
  }
}));

app.post("/api/scenarios/:scenarioId/guestProgramLogin", validateObjectIds, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  const { password } = req.body;

  try {
    console.log(`Received login request for scenarioId: ${scenarioId}`);

    const scenario = await Scenario.findById(scenarioId);
    if (!scenario) {
      console.error(`Scenario with ID ${scenarioId} not found`);
      return res.status(404).json({ message: "Scenario not found" });
    }

    if (!scenario.sharing.sharingEnabled) {
      console.error(`Sharing is disabled for scenario ID ${scenarioId}`);
      return res.status(403).json({ message: "Sharing is disabled for this scenario." });
    }

    console.log(scenario.sharing.password)
    const isMatch = await bcrypt.compare(password, scenario.sharing.password);
    if (!isMatch) {
      console.error(`Invalid password for scenario ID ${scenarioId}`);
      return res.status(401).json({ message: "Invalid password." });
    }

    const token = jwt.sign({ scenarioId }, JWT_SECRET, { expiresIn: '1h' });

    console.log(`Login successful for scenario ID ${scenarioId}`);
    console.log(`Generated Token: ${token}`);
    res.status(200).json({ message: "Login successful", token });
  } catch (error) {
    console.error(`An error occurred during login for scenario ID ${scenarioId}:`, error);
    res.status(500).json({ message: "An error occurred", error });
  }
}));






app.get("/api/scenarios/:scenarioId/retrieveGuestProgram", authenticateToken, validateObjectIds, catchAsync(async (req, res) => {
  console.log("Hit retrieve guest program")
  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId).populate("departments");
  if (!scenario) {
    return res.status(404).json({ error: "Cannot find that scenario" });
  }

  console.log("Found scenario!")

  // const project = await Project.findById(scenario.projectId);
  // if (!project) {
  //   return res.status(404).json({ error: "Cannot find the project for this scenario" });
  // }

  const categoryTotals = programFunctions.getRSFByCategory(scenario.spaces, scenario.departments)

  // console.log("Category Totals: ", categoryTotals)
  
  const spacesWithQty = scenario.spaces.filter(space => {
    return (space.finalQty > 0);
  })

  let scenarioHasAttributes = false;
  let attributes = {};

  let meetingRooms = 0;
  let meetingRoomSeats = 0;
  let openCollab = 0;
  let openCollabSeats = 0;
  
  const totalRSF = scenario.totalArea.rentable;

  spacesWithQty.forEach(space => {
    // totalRSF += space.rentableArea;

    // Attribute Portion
    if (space.attributes && space.attributes.length > 0) {
      if (!scenarioHasAttributes) {
        scenarioHasAttributes = true;
      }
      space.attributes.forEach(currentAttribute => {
        // Use an object map instead of a list for easier look-ups
        if (!attributes[currentAttribute.category]) {
          attributes[currentAttribute.category] = { totalCost: 0, map: {} };
        }
  
        const attributeKey = currentAttribute._id.toString();
        const existingAttribute = attributes[currentAttribute.category].map[attributeKey];
  
        if (existingAttribute) {
          // Update existing attribute
          existingAttribute.qty += currentAttribute.qty * space.finalQty; // Adjust qty based on space.finalQty
          existingAttribute.associatedSpaces.push({name: space.fullName, id: space._id, qty: currentAttribute.qty * space.finalQty});
        } else {
          // Create a new attribute entry
          attributes[currentAttribute.category].map[attributeKey] = {
            name: currentAttribute.name,
            qty: currentAttribute.qty * space.finalQty,
            price: currentAttribute.price,
            link: currentAttribute.link,
            notes: currentAttribute.notes,
            category: currentAttribute.category,
            id: attributeKey,
            images: currentAttribute.images,
            associatedSpaces: [{name: space.fullName, id: space._id, qty: currentAttribute.qty * space.finalQty}]
          };
        }
      });
    }

    // // Collaboration Portion
    // if (space.category === "Collaboration") {
    //   if (space.openEnclosed === "Enclosed") {
    //     meetingRooms += space.finalQty
    //     meetingRoomSeats += (space.finalQty * space.seats)
    //   } else {
    //     openCollab += space.finalQty
    //     openCollabSeats += (space.finalQty * space.seats)
    //   }
    // }
  })

  // console.log("total RSF: ", totalRSF)
  // console.log(attributes)

  let planningPopulation = 0;
  let sharingPopulation = 0;

  if (scenario.flow === 'Headcount') {
    planningPopulation = scenario.planningPopulation;
    scenario.departments.forEach(department => sharingPopulation += department.sharingPopulation)
  } else {
    planningPopulation = scenario.dynamicHeadcount;
    sharingPopulation = scenario.dynamicHeadcount - (scenario.summaryStats.workstations.assigned + scenario.summaryStats.offices.assigned);
  }

  // console.log("Planning Population: ", planningPopulation)
  // console.log("Sharing Population: ", sharingPopulation)
  

  let kpis = {
    designFactors: {
      openCirculation: scenario.designAssumptions.openCirculation,
      enclosedCirculation: scenario.designAssumptions.enclosedCirculation,
      lossFactor: scenario.designAssumptions.lossFactor
    },
    efficiency: {
      population: planningPopulation,
      individualSeats: (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all),
      sharingRatioEntirePopulation: Math.round(planningPopulation / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * 100) / 100,
      rsfPerEmployee: Math.round(totalRSF / planningPopulation),
      rsfPerSeat:  Math.round(totalRSF /  (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)),
      sharingRatioSharingPopulation: Math.round(sharingPopulation / (scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared) * 100) / 100
    },
    individualSeats: {
      assignedWorkstations: scenario.summaryStats.workstations.assigned,
      assignedOffices: scenario.summaryStats.offices.assigned,
      assignedSeats: scenario.summaryStats.workstations.assigned + scenario.summaryStats.offices.assigned,
      sharedWorkstations: scenario.summaryStats.workstations.shared,
      sharedOffices: scenario.summaryStats.offices.shared,
      sharedSeats: scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared
    },
    collaborationSeats: {
      meetingRooms: scenario.summaryStats.meetingRooms.settings,
      meetingRoomSeats: scenario.summaryStats.meetingRooms.seats,
      collaborationRatioEnclosed: Math.round(scenario.summaryStats.meetingRooms.seats / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * 100) / 100,
      openCollab: scenario.summaryStats.openCollabs.settings,
      openCollabSeats: scenario.summaryStats.openCollabs.seats,
      collaborationRatioAll: Math.round((scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * 100) / 100
    }
  };

  // console.log("KPI's:")
  // console.log(kpis)

  let departmentsData = {};

  // Departments Data
  if (scenario.flow === 'Headcount') {
    // Department Summary
    // Using this to organize departments a bit when user uses multiple roles
    // for the same department name

    scenario.departments.forEach(dept => {
      let deptName = dept.name;
      let roleName = dept.role || 'No Role';
    
      if (!departmentsData[deptName]) {
        departmentsData[deptName] = {
          totalHeadcount: 0,
          assignedWorkstations: 0,
          sharedWorkstations: 0,
          assignedOffices: 0,
          sharedOffices: 0,
          roles: {}
        };
      }
    
      if (!departmentsData[deptName].roles[roleName]) {
        departmentsData[deptName].roles[roleName] = {
          headcount: 0,
          workstations: [],
          offices: [],
          qtyAssignedWorkstations: 0,
          qtySharedWorkstations: 0,
          qtyAssignedOffices: 0,
          qtySharedOffices: 0
        };
      }
    
      let roleData = departmentsData[deptName].roles[roleName];
      roleData.headcount += dept.planningHeadcount;
    
      if (scenario.designAssumptions.individualAllocation === 'Standard') {
        roleData.workstations.push({
          name: dept.individualWorkSeating.defaultWorkstation.fullName,
          assignedQty: dept.seats.workstations.assigned,
          sharedQty: dept.seats.workstations.shared
        });
    
        roleData.offices.push({
          name: dept.individualWorkSeating.defaultOffice.fullName,
          assignedQty: dept.seats.offices.assigned,
          sharedQty: dept.seats.offices.shared
        });
    
        roleData.qtyAssignedWorkstations += dept.seats.workstations.assigned;
        roleData.qtySharedWorkstations += dept.seats.workstations.shared;
        roleData.qtyAssignedOffices += dept.seats.offices.assigned;
        roleData.qtySharedOffices += dept.seats.offices.shared;
    
        departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
        departmentsData[deptName].assignedWorkstations += dept.seats.workstations.assigned;
        departmentsData[deptName].sharedWorkstations += dept.seats.workstations.shared;
        departmentsData[deptName].assignedOffices += dept.seats.offices.assigned;
        departmentsData[deptName].sharedOffices += dept.seats.offices.shared;
    
      } else if (scenario.designAssumptions.individualAllocation === 'Advanced') {
        if (dept.individualWorkSeating.useDefault === true) {
          dept.individualWorkSeating.workstations.forEach(ws => {
            roleData.workstations.push({
              name: ws.object.fullName,
              assignedQty: ws.assignedQty,
              sharedQty: ws.sharedQty
            });
    
            roleData.qtyAssignedWorkstations += ws.assignedQty;
            roleData.qtySharedWorkstations += ws.sharedQty;
    
            departmentsData[deptName].assignedWorkstations += ws.assignedQty;
            departmentsData[deptName].sharedWorkstations += ws.sharedQty;
          });
    
          dept.individualWorkSeating.offices.forEach(off => {
            roleData.offices.push({
              name: off.object.fullName,
              assignedQty: off.assignedQty,
              sharedQty: off.sharedQty
            });
    
            roleData.qtyAssignedOffices += off.assignedQty;
            roleData.qtySharedOffices += off.sharedQty;
    
            departmentsData[deptName].assignedOffices += off.assignedQty;
            departmentsData[deptName].sharedOffices += off.sharedQty;
          });
    
          departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
        } else {
          roleData.workstations.push({
            name: dept.individualWorkSeating.defaultWorkstation.fullName,
            assignedQty: dept.seats.workstations.assigned,
            sharedQty: dept.seats.workstations.shared
          });
    
          roleData.offices.push({
            name: dept.individualWorkSeating.defaultOffice.fullName,
            assignedQty: dept.seats.offices.assigned,
            sharedQty: dept.seats.offices.shared
          });
    
          roleData.qtyAssignedWorkstations += dept.seats.workstations.assigned;
          roleData.qtySharedWorkstations += dept.seats.workstations.shared;
          roleData.qtyAssignedOffices += dept.seats.offices.assigned;
          roleData.qtySharedOffices += dept.seats.offices.shared;
    
          departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
          departmentsData[deptName].assignedWorkstations += dept.seats.workstations.assigned;
          departmentsData[deptName].sharedWorkstations += dept.seats.workstations.shared;
          departmentsData[deptName].assignedOffices += dept.seats.offices.assigned;
          departmentsData[deptName].sharedOffices += dept.seats.offices.shared;
        }
      }
    });
  }
  
  const programHelper = programFunctions.organizeSpaces(spacesWithQty);

  let individualSpace = {};
  // Get Workstations and Offices Objects
  if (scenario.flow === 'Headcount') {
    individualSpace = programFunctions.calcWorkstationOfficeObjects(scenario.departments, scenario)
    console.log("Workstations: ", individualSpace.workstations)
    console.log("Offices: ", individualSpace.offices)
} else {
    const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);


    console.log("Assigned Workstations: ", workstations.assigned.spaces);
    console.log("Shared Workstations: ", workstations.shared.spaces);
    console.log("Assigned Offices: ", offices.assigned.spaces);
    console.log("Shared Offices: ", offices.shared.spaces);

    individualSpace = {
        workstations: {},
        offices: {}
    };

    const processSpaces = (spaces, spaceType) => {
        for (const space of spaces) {
            const spaceKey = space.object._id.toString();
            if (!(spaceKey in individualSpace[spaceType])) {
                individualSpace[spaceType][spaceKey] = {
                    name: space.object.fullName,
                    size: space.object.size.size,
                    id: spaceKey,
                    qty: 0
                };
            }
            individualSpace[spaceType][spaceKey].qty += space.qty;
        }
    };

    // Process assigned and shared workstations and offices
    processSpaces(workstations.assigned.spaces, 'workstations');
    processSpaces(workstations.shared.spaces, 'workstations');
    processSpaces(offices.assigned.spaces, 'offices');
    processSpaces(offices.shared.spaces, 'offices');

    console.log("Workstations: ", individualSpace.workstations)
    console.log("Offices: ", individualSpace.offices)
}

  // console.log("Departments Data: ", departmentsData)
  
  res.json({
    totalArea: scenario.totalArea,
    categoryTotals,
    name: scenario.name,
    programHelper,
    attributes,
    scenarioHasAttributes: scenarioHasAttributes,
    departmentsData: departmentsData,
    kpis,
    unitOfMeasurement: scenario.designAssumptions.unitOfMeasurement,
    numFloors: scenario.designAssumptions.numFloors,
    categoryColors: scenario.categoryColors, 
    workstations: individualSpace.workstations,
    offices: individualSpace.offices
  });
}));

// Project Details Page
app.get("/user/projects/:projectId", isLoggedIn, isActive, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user._id; 

    const user = await User.findById(userId).populate("account")
    const account = await Company.findById(user.account._id).populate({
                                                              path: 'assumptions',
                                                              populate: {
                                                                path: 'scenarios'
                                                              }
                                                            });
                                                        
    const assumptions = account.assumptions.scenarios

    const project = await Project.findById(projectId)
      .populate({
        path: 'scenarios',
        populate: {
          path: 'testFits',
          model: 'TestFit'
        }
      });
    
    if(!project) {
      req.flash('error', "Cannot find that project");
      return res.redirect("/user/projects");
    }

    let scenarios = []
    
    if (project.scenarios && project.scenarios.length > 0) {
        scenarios = project.scenarios.sort((a, b) => {
          return b.favorited - a.favorited;
        });
    }
    
    let testFits = projects.getTestFits(project);
    const hasFinalProgram = testFits.some(tf => tf.favorited === true);

    if (testFits.length > 0 && hasFinalProgram) {
      testFits = testFits.sort((a, b) => {
        return b.favorited - a.favorited;
      });
    }

    // console.log("Test Fits: ", testFits)

    const { unitOfMeasurement } = project;

    const presets = assumptions.filter(assumption => assumption.master === false && assumption.designAssumptions.unitOfMeasurement === unitOfMeasurement)

    const planningDate = project.datePlanning;
    const dateCreated = project.dateCreated;
    const timeHorizonString = projects.getYearsAndMonthsBetween(dateCreated, planningDate);

    const forceCheckoutModal = req.flash('forceCheckoutModal');
    const showForceCheckoutModal = forceCheckoutModal.length > 0 ? forceCheckoutModal[0] : null;

    res.render("user/project/details", {
      project,
      scenarios,
      projectId,
      // scenarioSeatsMap,
      timeHorizonString,
      presets,
      showForceCheckoutModal,
      testFits,
      hasFinalProgram,
      numScenarios: scenarios.length
    });
}));

app.get("/user/projects/:projectId/sideBySide", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId } = req.params;

  const project = await Project.findById(projectId)
    .populate({
      path: 'scenarios', // First level of population
      populate: {
        path: 'departments', // Second level of population within each 'scenario'
        model: 'Department' // Specify the model for 'departments' if necessary
      }
    });

  // console.log("Current Rentable: ")
  // console.log(project.currentRentable)

  if (!project.measures || project.measures.length === 0) {
    if (project.unitOfMeasurement === 'Square Feet') {
      project.measures = [
        {measureId: 'headcount', name: 'Headcount', category: 'General', isEnabled: true, order: 0},
        {measureId: 'totalIndividualSeats', name: 'Total Individual Seats', category: 'Individual Seating', isEnabled: true, order: 1},
        {measureId: 'totalAssignedSeats', name: 'Total Assigned Seats', category: 'Individual Seating', isEnabled: true, order: 2},
        {measureId: 'totalSharedSeats', name: 'Total Shared Seats', category: 'Individual Seating', isEnabled: true, order: 3},
        {measureId: 'sharingRatioSharingPop', name: 'Sharing Ratio (Sharing Population)', category: 'Individual Seating', isEnabled: true, order: 4},
        {measureId: 'sharingRatioAll', name: 'Sharing Ratio (Total Population)', category: 'Individual Seating', isEnabled: true, order: 5},
        {measureId: 'rsfPerSeat', name: 'RSF / Seat', category: 'KPI', isEnabled: true, order: 6},
        {measureId: 'rsfPerEmployee', name: 'RSF / Employee', category: 'KPI', isEnabled: true, order: 7},
        {measureId: 'totalRSF', name: 'Total RSF', category: 'General', isEnabled: true, order: 8},
        {measureId: 'totalUSF', name: 'Total USF', category: 'General', isEnabled: false, order: 9},
        {measureId: 'totalNSF', name: 'Total NSF', category: 'General', isEnabled: false, order: 10},
        {measureId: 'numFloors', name: 'Number of Floors', category: 'General', isEnabled: false, order: 11},
        {measureId: 'numWorkstationsTotal', name: 'Total Number of Workstations', category: 'Individual Seating', isEnabled: true, order: 12},
        {measureId: 'numWorkstationsAssigned', name: 'Number of Assigned Workstations', category: 'Individual Seating', isEnabled: false, order: 13},
        {measureId: 'numWorkstationsShared', name: 'Number of Shared Workstations', category: 'Individual Seating', isEnabled: false, order: 14},
        {measureId: 'numOfficesTotal', name: 'Total Number of Offices', category: 'Individual Seating', isEnabled: true, order: 15},
        {measureId: 'numOfficesAssigned', name: 'Number of Assigned Offices', category: 'Individual Seating', isEnabled: false, order: 16},
        {measureId: 'numOfficesShared', name: 'Number of Shared Offices', category: 'Individual Seating', isEnabled: false, order: 17},
        {measureId: 'typeWorkstation', name: 'Workstation Type', category: 'Individual Seating', isEnabled: false, order: 18},
        {measureId: 'typeOffice', name: 'Office Type', category: 'Individual Seating', isEnabled: false, order: 19},
        {measureId: 'numMeetingRooms', name: 'Number of Meeting Rooms', category: 'Collaboration Space', isEnabled: true, order: 20},
        {measureId: 'numMeetingRoomSeats', name: 'Number of Meeting Room Seats', category: 'Collaboration Space', isEnabled: false, order: 21},
        {measureId: 'numOpenCollabs', name: 'Number of Open Collaboration Spaces', category: 'Collaboration Space', isEnabled: true, order: 22},
        {measureId: 'numOpenCollabSeats', name: 'Number of Open Collaboration Seats', category: 'Collaboration Space', isEnabled: false, order: 23},
        {measureId: 'totalCollaborationSeats', name: 'Total Collaboration Seats', category: 'Collaboration Space', isEnabled: true, order: 24},
        {measureId: 'totalCollaborationSettings', name: 'Total Collaboration Settings', category: 'Collaboration Space', isEnabled: true, order: 25},
        {measureId: 'collaborationRatioEnclosed', name: 'Collaboration Ratio (Enclosed Spaces)', category: 'Collaboration Space', isEnabled: true, order: 26},
        {measureId: 'collaborationRatioAll', name: 'Collaboration Ratio (All Spaces)', category: 'Collaboration Space', isEnabled: true, order: 27},
        {measureId: 'totalCost', name: 'Total Cost', category: 'General', isEnabled: true, order: 28},
        {measureId: 'spaceSavings', name: 'Space Savings', category: 'General', isEnabled: true, order: 29}
      ]
    } else {
      project.measures = [
        {measureId: 'headcount', name: 'Headcount', category: 'General', isEnabled: true, order: 0},
        {measureId: 'totalIndividualSeats', name: 'Total Individual Seats', category: 'Individual Seating', isEnabled: true, order: 1},
        {measureId: 'totalAssignedSeats', name: 'Total Assigned Seats', category: 'Individual Seating', isEnabled: true, order: 2},
        {measureId: 'totalSharedSeats', name: 'Total Shared Seats', category: 'Individual Seating', isEnabled: true, order: 3},
        {measureId: 'sharingRatioSharingPop', name: 'Sharing Ratio (Sharing Population)', category: 'Individual Seating', isEnabled: true, order: 4},
        {measureId: 'sharingRatioAll', name: 'Sharing Ratio (Total Population)', category: 'Individual Seating', isEnabled: true, order: 5},
        {measureId: 'rsfPerSeat', name: 'RSqM / Seat', category: 'KPI', isEnabled: true, order: 6},
        {measureId: 'rsfPerEmployee', name: 'RSqM / Employee', category: 'KPI', isEnabled: true, order: 7},
        {measureId: 'totalRSF', name: 'Total RSqM', category: 'General', isEnabled: true, order: 8},
        {measureId: 'totalUSF', name: 'Total USqM', category: 'General', isEnabled: false, order: 9},
        {measureId: 'totalNSF', name: 'Total NSqM', category: 'General', isEnabled: false, order: 10},
        {measureId: 'numFloors', name: 'Number of Floors', category: 'General', isEnabled: false, order: 11},
        {measureId: 'numWorkstationsTotal', name: 'Total Number of Workstations', category: 'Individual Seating', isEnabled: true, order: 12},
        {measureId: 'numWorkstationsAssigned', name: 'Number of Assigned Workstations', category: 'Individual Seating', isEnabled: false, order: 13},
        {measureId: 'numWorkstationsShared', name: 'Number of Shared Workstations', category: 'Individual Seating', isEnabled: false, order: 14},
        {measureId: 'numOfficesTotal', name: 'Total Number of Offices', category: 'Individual Seating', isEnabled: true, order: 15},
        {measureId: 'numOfficesAssigned', name: 'Number of Assigned Offices', category: 'Individual Seating', isEnabled: false, order: 16},
        {measureId: 'numOfficesShared', name: 'Number of Shared Offices', category: 'Individual Seating', isEnabled: false, order: 17},
        {measureId: 'typeWorkstation', name: 'Workstation Type', category: 'Individual Seating', isEnabled: false, order: 18},
        {measureId: 'typeOffice', name: 'Office Type', category: 'Individual Seating', isEnabled: false, order: 19},
        {measureId: 'numMeetingRooms', name: 'Number of Meeting Rooms', category: 'Collaboration Space', isEnabled: true, order: 20},
        {measureId: 'numMeetingRoomSeats', name: 'Number of Meeting Room Seats', category: 'Collaboration Space', isEnabled: false, order: 21},
        {measureId: 'numOpenCollabs', name: 'Number of Open Collaboration Spaces', category: 'Collaboration Space', isEnabled: true, order: 22},
        {measureId: 'numOpenCollabSeats', name: 'Number of Open Collaboration Seats', category: 'Collaboration Space', isEnabled: false, order: 23},
        {measureId: 'totalCollaborationSeats', name: 'Total Collaboration Seats', category: 'Collaboration Space', isEnabled: true, order: 24},
        {measureId: 'totalCollaborationSettings', name: 'Total Collaboration Settings', category: 'Collaboration Space', isEnabled: true, order: 25},
        {measureId: 'collaborationRatioEnclosed', name: 'Collaboration Ratio (Enclosed Spaces)', category: 'Collaboration Space', isEnabled: true, order: 26},
        {measureId: 'collaborationRatioAll', name: 'Collaboration Ratio (All Spaces)', category: 'Collaboration Space', isEnabled: true, order: 27},
        {measureId: 'totalCost', name: 'Total Cost', category: 'General', isEnabled: true, order: 28},
        {measureId: 'spaceSavings', name: 'Space Savings', category: 'General', isEnabled: true, order: 29}
      ]
    }
    
  } else {
    console.log("Already have measures")
  }

  const measureValues = project.measures.filter(m => m.isEnabled).sort((a, b) => a.order - b.order).map(measure => {
    const values = project.scenarios.map(scenario => {
      // Check if scenario.flow equals 'Area'
      if (scenario.flow === 'Area') {
        // If yes, use projects.getMeasureValueArea
        return projects.getMeasureValueArea(scenario, measure, project);
      } else {
        // Otherwise, use the original projects.getMeasureValue
        return projects.getMeasureValue(scenario, measure, project);
      }
    });
    return { measure, values };
  });
  

  let currencySymbol ='$';
  if (project.currency) {
    currencySymbol = project.currency;
  }

  await project.save();

  res.render("user/project/sideBySide", { projectId, measures: project.measures, scenarios: project.scenarios, measureValues, currencySymbol });
}));

app.put("/user/projects/:projectId/removeMeasure/:measureId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit remove measure")
  const { projectId, measureId } = req.params;
  // Logic to remove the measure from the project
  // This might involve finding the project, updating the measures array, and saving the project
  
  // await Project.updateOne({ _id: projectId }, { $pull: { measures: { measureId: measureId } } });
  const project = await Project.findById(projectId)
  let measure = project.measures.find(m => m.measureId === measureId);
  
  if (measure) {
    measure.isEnabled = false
    await project.save();
    res.json({ status: "success" })
  } else {
    res.status(404).json({ status: "error", message: "Measure not found" });
  }
}));


app.put("/user/projects/:projectId/updateMeasureOrder", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId } = req.params;
  const { orderData } = req.body; // orderData is expected to be an array of objects with measureId and order

  const project = await Project.findById(projectId);

  if (project) {
    // Map each measureId to its new order using a hash map for quick lookup
    const orderMap = new Map(orderData.map(item => [item.measureId, item.order]));

    // Update the order of the measures based on the new order
    project.measures.forEach(measure => {
      const newOrder = orderMap.get(measure.measureId.toString());
      if (newOrder !== undefined) {
        measure.order = newOrder;
      }
    });

    // Sort the measures array by the new order
    project.measures.sort((a, b) => a.order - b.order);

    await project.save();
    res.json({ status: "success", message: "Order updated successfully" });
  } else {
    res.status(404).json({ status: "error", message: "Project not found" });
  }
}));


app.put("/user/projects/:projectId/addMeasures", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit add measures")
  
  const { projectId } = req.params;
  const { measures } = req.body; // Assuming 'measures' is an array of measureId's from the form
  
  
  // Fetch the project document from the database
  const project = await Project.findById(projectId);

  // Check if the project exists
  if (!project) {
    return res.status(404).send("Project not found");
  }

  // Enable the selected measures
  measures.forEach(measureId => {
    const measure = project.measures.find(m => m.measureId === measureId);
    if (measure) {
      measure.isEnabled = true;
    }
  });

  // Save the updated project
  await project.save();

  // Redirect or send a response upon success
  res.redirect(`/user/projects/${projectId}/sideBySide`);
}));

app.put("/user/projects/:projectId/addCurrentState/:measureId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, measureId } = req.params;
  const { currentState } = req.body; // orderData is expected to be an array of objects with measureId and order

  const project = await Project.findById(projectId);

  if (project) {
    const measure = project.measures.find(m => m.measureId === measureId)

    if (measure) {
      measure.currentState = currentState;
    }

    await project.save();

    res.json({ status: "success", message: "Current State Saved" });
  } else {
    res.status(404).json({ status: "error", message: "Project not found" });
  }
}));


// Update Favorite Scenario
app.put("/user/projects/:projectId/scenarios/:scenarioId/toggleFavorite", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;

  const project = await Project.findById(projectId).populate("scenarios");

  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect("/user/projects");
  }

  // Iterate through project.scenarios and set favorited to false for all except the one being toggled
  project.scenarios.forEach(async (s) => {
    const scenario = await Scenario.findById(s._id)

    if (scenario._id.toString() === scenarioId) {
      scenario.favorited = !scenario.favorited
    } else {
      scenario.favorited = false
    }
    await scenario.save();
  })

  res.json({ status: "success" })
}));

// Create New Scenario
app.post("/user/projects/:projectId", isLoggedIn, validateObjectIds, verifyUser, validateScenario, catchAsync(async (req, res) => {
  if(!req.body.scenario) throw new ExpressError('Invalid scenario', 400);
  if(!req.body.assumptions) throw new ExpressError('Invalid assumptions', 400);
  
  console.log("Hit create new scenario")

  // Get User ID
  const userId = req.user._id; 
  // Get User Object via user id and populate account so that we can retrieve account id
  const user = await User.findById(userId).populate("account")
  // Get account via account id and populate scenarios WITHIN assumptions project
  const account = await Company.findById(user.account._id).populate({
                                                            path: 'assumptions',
                                                            populate: {
                                                              path: 'scenarios'
                                                            }
                                                          });
  // Package assumptions (scenarios) in allAssumptions 
  const allAssumptions = account.assumptions.scenarios
  
  const { projectId } = req.params;
  const project = await Project.findById(projectId).populate('scenarios');

  if (project.scenarios.length >= 5) {
    req.flash('error', 'Hit Scenario Limit: A project can only have 5 scenarios.')
    return res.redirect(`/user/projects/${projectId}`)
  }

  const { unitOfMeasurement } = project;
  const presets = allAssumptions.filter(assumption => assumption.master === false && assumption.designAssumptions.unitOfMeasurement === unitOfMeasurement)
  const defaultAssumption = allAssumptions.find(assumption => assumption.master === true && assumption.designAssumptions.unitOfMeasurement === unitOfMeasurement)
  // console.log("Default Assumption Object:")
  // console.log(defaultAssumption)

  const { scenario } = req.body;
  // console.log("Body:", req.body)
  // console.log("Scenario from body: ")
  // console.log(scenario)
  scenario.originalAssumptions = "";

  const { source, id } = scenarios.grabScenarioAssumptions(req.body.assumptions);
  console.log("Source: ", source);
  console.log("Id: ", id);

  let newScenario = new Scenario(scenario);
  const newScenarioId = newScenario._id

  if (scenario.flow === "Headcount" && req.body.populationType === "single") {
    req.body.lumpPopulation = parseInt(req.body.lumpPopulation.replace(/,/g, ''), 10);
  }

  let assumptions;
  let spaces;
  let attributes;
  let seating;
  let originalAssumptions;
  let categoryColors;
  let categoryOrder;
  let workpoints;

  

  if (source === "default") {    
    assumptions = defaultAssumption.designAssumptions;
    spaces = defaultAssumption.spaces;
    seating = defaultAssumption.defaultSeating;
    originalAssumptions = defaultAssumption._id;
    attributes = defaultAssumption.attributes;
    categoryColors = defaultAssumption.categoryColors;
    categoryOrder = defaultAssumption.categoryOrder;
    financials = defaultAssumption.financials;

    if (!defaultAssumption.workpoints) {
      let newWorkpoints = new Map();
      newWorkpoints.set("Individual", {
        totalSeats: 0,
        efficiency: 100
      });
      workpoints = newWorkpoints
    } else {
      workpoints = defaultAssumption.workpoints;
    }

    // originalAssumptions = defaultScenario._id

  } else if (source === "preset") {
    // // Fetch the Presets
    // const masterProject = await Project.findOne({ master: true, users: userId }).populate({
    //   path: "scenarios",
    //   match: { master: false },
    // });

    // if (!masterProject) {
    //   return res.status(404).send("Master project not found.");
    // }

    // const presets = masterProject.scenarios;
    const foundPreset = presets.find(s => s._id.toString() === id);
    
    assumptions = foundPreset.designAssumptions;
    spaces = foundPreset.spaces;
    seating = foundPreset.defaultSeating;
    originalAssumptions = foundPreset._id;
    attributes = foundPreset.attributes;
    categoryColors = foundPreset.categoryColors;
    categoryOrder = foundPreset.categoryOrder;
    financials = foundPreset.financials;

    if (!foundPreset.workpoints) {
      let newWorkpoints = new Map();
      newWorkpoints.set("Individual", {
        totalSeats: 0,
        efficiency: 100
      });
      workpoints = newWorkpoints
    } else {
      workpoints = foundPreset.workpoints;
    }    

  } else if (source === "scenario") {
    const selectedScenario = project.scenarios.find(s => s._id.toString() === id);
    // console.log("Selected Scenario: ", selectedScenario)

    assumptions = selectedScenario.designAssumptions;
    spaces = selectedScenario.spaces;
    
    // 
    spaces.forEach(space => {
        if (space.primaryAllocation.specificDepartments) {
          space.primaryAllocation.specificDepartments = []
        }         
      
        if (space.alternativeAllocation.specificDepartments) {
          space.alternativeAllocation.specificDepartments = []
        }  
    })

    seating = selectedScenario.defaultSeating;
    originalAssumptions = selectedScenario._id;
    attributes = selectedScenario.attributes;
    categoryColors = selectedScenario.categoryColors;
    categoryOrder = selectedScenario.categoryOrder;
    financials = selectedScenario.financials;

    if (!selectedScenario.workpoints) {
      let newWorkpoints = new Map();
      newWorkpoints.set("Individual", {
        totalSeats: 0,
        efficiency: 100
      });
      workpoints = newWorkpoints
    } else {
      workpoints = selectedScenario.workpoints;
    }    

  } else {
    res.status(500).send("Something went wrong.");
    return; // Add return to prevent further execution
  }

  newScenario.spaces = spaces;
  newScenario.designAssumptions = assumptions;
  newScenario.defaultSeating = seating;
  newScenario.description = "Description";
  newScenario.originalAssumptions = originalAssumptions;
  newScenario.attributes = attributes;
  newScenario.categoryColors = categoryColors;
  newScenario.categoryOrder = categoryOrder;
  newScenario.financials = financials;
  newScenario.workpoints = workpoints;
  newScenario.totalWorkpoints = 0;

  if (scenario.flow === "Area") {
    const targetArea = parseInt(scenario.targetArea.area.replace(/,/g, ''), 10);
    console.log("Target Area: ", targetArea)
    newScenario.targetArea.area = targetArea;
    newScenario.targetArea.unit = project.unitOfMeasurement;
  }

  await newScenario.save();
  newScenario = await Scenario.findById(newScenarioId)

  console.log("New scenario created")

    
  // If scenario.flow === headcount && using a lump sum population, create a department called 'Planning Population'
  if (newScenario.flow === "Headcount" && req.body.populationType === "single") {
    const defaultSeating = newScenario.defaultSeating;
    const {
      dsr,
      percentAssigned,
      assignedPercentEnclosed,
      sharedPercentEnclosed,
      defaultWorkstation,
      defaultOffice,
    } = defaultSeating;

    let department = {
      name: "Planning Population", 
      currentHeadcount: req.body.lumpPopulation,
      planningHeadcount: req.body.lumpPopulation,
      plusMinus: 0,
      growth: {
        typeOfGrowth: "No Growth",
        growthRate: 0
      },
      individualWorkSeating: {
        useDefault: true,
        dsr: dsr,
        percentAssigned: percentAssigned,
        assignedPercentEnclosed: assignedPercentEnclosed,
        sharedPercentEnclosed: sharedPercentEnclosed,
        defaultWorkstation: defaultWorkstation,
        defaultOffice: defaultOffice,
      },
      seats: {
        workstations : {
          assigned: 0,
          shared: 0,
          total: 0
        },
        offices: {
          assigned: 0,
          shared: 0,
          total: 0
        }
      }
    }

    const newDepartment = new Department(department);
    await newDepartment.save();

    newScenario.departments.push(newDepartment);

    await newScenario.save();
    
    newScenario = await Scenario.findById(newScenarioId)

    await departments.setupDepartmentSeats([newDepartment], newScenario);
    await newScenario.save();
    await calculator.calcProgramFromSeats(newScenarioId);
  }

  if (newScenario.flow === "Area") { 
    await area.calculateProgram(newScenarioId);
    // const comboMombo = await area.solveForHeadcount(newScenario.targetArea.area, newScenarioId)
    // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

    // newScenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
    // newScenario.summaryStats.workstations.shared = workstations.shared.totalQty;
    // newScenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

    // newScenario.summaryStats.offices.assigned = offices.assigned.totalQty;
    // newScenario.summaryStats.offices.shared = offices.shared.totalQty;
    // newScenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

    // newScenario.summaryStats.meetingRooms.settings = meetingRooms.qty
    // newScenario.summaryStats.meetingRooms.seats = meetingRooms.seats

    // newScenario.summaryStats.openCollabs.settings = openCollab.qty
    // newScenario.summaryStats.openCollabs.seats = openCollab.seats
    
    // newScenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty

    // await newScenario.save();
  }

  newScenario = await Scenario.findById(newScenarioId)
  project.scenarios.push(newScenario);

  const urlFlow = newScenario.flow.toLowerCase();
  // await newScenario.save();
  await project.save();

  req.flash('success', 'New scenario created')

  if (req.body.startingLocation === "program") {
    if (scenario.flow === "Area") {
      return res.redirect(`/user/projects/${projectId}/scenarios/${newScenario._id}/area/program`);
    } 

    if (scenario.flow === "Headcount" && req.body.populationType === "single") {
      return res.redirect(`/user/projects/${projectId}/scenarios/${newScenario._id}/headcount/program`);
    }
  }


  if (scenario.flow === "Headcount" && req.body.populationType === "single") {
    return res.redirect(`/user/projects/${projectId}/scenarios/${newScenario._id}/headcount/seats`);
  }
  res.redirect(`/user/projects/${projectId}/scenarios/${newScenario._id}/${urlFlow}`);
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/resetToOriginal", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;   
  let scenario = await Scenario.findById(scenarioId);
  console.log("Original Assumptions:")
  console.log(scenario.originalAssumptions)
  const originalAssumptions = await Scenario.findById(scenario.originalAssumptions)
  console.log(originalAssumptions)

  if (originalAssumptions) {
    scenario.spaces = originalAssumptions.spaces;
    scenario.designAssumptions = originalAssumptions.designAssumptions;
    scenario.defaultSeating = originalAssumptions.defaultSeating;
    scenario.attributes = originalAssumptions.attributes;
    scenario.categoryColors = originalAssumptions.categoryColors;
    scenario.categoryOrder = originalAssumptions.categoryOrder;
  
    await scenario.save();

    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);
      // scenario = await Scenario.findById(scenarioId)
  
      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)
      // // console.log("COMBO MOMBO")
      // // console.log(comboMombo)
  
      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;
  
      // scenario = await Scenario.findById(scenarioId)
  
      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);
  
      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);
  
      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats
  
      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      scenario = await Scenario.findById(scenarioId).populate("departments");
      await departments.setupDepartmentSeats(scenario.departments, scenario);
      await scenario.save();
      await calculator.calcProgramFromSeats(scenarioId);
    }

    req.flash('success', 'Scenario assumptions were successfully reset to the original assumptions at scenario creation.')
  } else {
    req.flash('success', 'We were unable to locate your original assumptions. It is possible they may have been deleted since this scenario was first created.')
  }

  if (scenario.flow === "Headcount") {
    return res.status(303).redirect(
      `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`
    );
  } else {
    return res.redirect(
      `/user/projects/${projectId}/scenarios/${scenarioId}/area`
    );
  }
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/updateScenarioName", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);

  scenario.name = req.body.newName;

  await scenario.save();
  
  res.json({success: true})
}));

// Define Input
// HEAD
app.get("/user/projects/:projectId/scenarios/:scenarioId/headcount", isLoggedIn, validateObjectIds, verifyUser, scenarioCheckout, catchAsync(async (req, res) => {
    const { projectId, scenarioId } = req.params;

    console.log("HIT GET HEADCOUNT")

    const project = await Project.findById(projectId)
      .populate({
        path: 'scenarios', // Populate scenarios in the project
        populate: {
          path: 'departments', // Further populate departments in each scenario
          model: 'Department' // Specify the model for departments
        }
      })
    if(!project) {
      req.flash('error', "Cannot find that project");
      return res.redirect("/user/projects");
    }

    const scenario = await Scenario.findById(scenarioId).populate("departments");
    if(!scenario) {
      req.flash('error', "Cannot find that scenario");
      return res.redirect(`/user/projects/${projectId}`);
    }

    const planningDate = project.datePlanning;
    const planningYear = planningDate.getFullYear();
    const dateCreated = project.dateCreated;
    const timeHorizon = projects.getYearDifference(dateCreated, planningDate);
    const timeHorizonString = projects.getYearsAndMonthsBetween(
      dateCreated,
      planningDate
    );

    const departmentNames = [...new Set(scenario.departments.map(dept => dept.name))];
    const departmentRoles = [...new Set(scenario.departments.map(dept => dept.role))];

    const departments = scenario.departments

    // departments.forEach(department => {
    //   console.log("Department: ", department.name)

    //   if (department.role) {
    //     console.log("Role: ", department.role)
    //   }

    //   console.log("Current Headcount: ", department.currentHeadcount)
    //   console.log("Planning Headcount: ", department.planningHeadcount)
    // })

    // await scenario.save();

    res.render("user/scenario/headcount/headcount", {
      project,
      scenario,
      projectId,
      scenarioId,
      planningYear,
      timeHorizon,
      currentPopulation: scenario.currentPopulation,
      planningPopulation: scenario.planningPopulation,
      timeHorizonString,
      departments: scenario.departments,
      departmentNames,
      departmentRoles
    });
  }
));


// Route for 'copying' over headcount from another scenario
app.post("/user/projects/:projectId/scenarios/:scenarioId/populateHeadcount", fileStorage.none(), isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if (!req.body.scenarioToCopy) throw new ExpressError('Issue with the scenario you are trying to copy', 400);
  console.log("********");
  console.log("********");
  console.log("Post route running to populate headcount from another scenario");
  const { projectId, scenarioId } = req.params;
  let scenario = await Scenario.findById(scenarioId);
  const project = await Project.findById(projectId).populate({
    path: 'scenarios', // Populate scenarios in the project
    populate: {
      path: 'departments', // Further populate departments in each scenario
      model: 'Department' // Specify the model for departments
    }
  });

  const scenarioToCopy = project.scenarios.find(s => s.name === req.body.scenarioToCopy);
  if (!scenarioToCopy) {
    req.flash('error', 'Scenario to copy not found');
    return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount`);
  }

  const departmentsToCopy = scenarioToCopy.departments;

  // Create new department objects based on the data from the scenario to copy
  const newDepartments = await Promise.all(departmentsToCopy.map(async (dept) => {
    const newDepartment = new Department({
      name: dept.name,
      role: dept.role,
      currentHeadcount: dept.currentHeadcount,
      planningHeadcount: dept.planningHeadcount,
      plusMinus: dept.plusMinus,
      individualWorkSeating: {
        ...dept.individualWorkSeating
      },
      seats: {
        workstations: { ...dept.seats.workstations },
        offices: { ...dept.seats.offices }
      },
      growth: {
        typeOfGrowth: dept.growth?.typeOfGrowth || 'No Growth',
        growthRate: dept.growth?.growthRate || 0
      }
    });
    await newDepartment.save();
    return newDepartment;
  }));

  // console.log("New Departments: ")
  // console.log(newDepartments)

  // Add the new departments to the scenario
  scenario.departments = newDepartments;
  scenario.markModified("departments")

  await departments.setupDepartmentSeats(newDepartments, scenario);
  await scenario.save();
  await calculator.calcProgramFromSeats(scenarioId);

  res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount`);
}));

// Add Department to Scenario
app.post("/user/projects/:projectId/scenarios/:scenarioId/headcount", fileStorage.none(), isLoggedIn, validateObjectIds, verifyUser, validateDepartment, catchAsync(async (req, res) => {
  console.log("Post route running to create department");
  const { projectId, scenarioId } = req.params;
  let scenario = await Scenario.findById(scenarioId).populate("departments");
  const project = await Project.findById(projectId);

  if (!project || !scenario) {
    req.flash('error', "Cannot find the project or scenario");
    return res.redirect(`/user/projects`);
  }

  let yearRounding;

  // console.log("Req.body.yearRounding: ", req.body.yearRounding)

  if (req.body.yearRounding) {
    yearRounding = req.body.yearRounding === 'on'
  } else {
    yearRounding = false
  }

  // console.log("Year Rounding: ", yearRounding)

  const { datePlanning, dateCreated } = project;
  const timeHorizon = projects.getYearDifference(dateCreated, datePlanning);

  const { department } = req.body;
  department.individualWorkSeating = {};
  department.seats = {};
  department.seats.workstations = {};
  department.seats.offices = {};
  
  department.planningHeadcount = projects.calcGrowth(department, timeHorizon, yearRounding);
  department.plusMinus = projects.calcPlusMinus(department, timeHorizon);

  department.individualWorkSeating.useDefault = true;
  
  const newDepartment = new Department(department);
  await newDepartment.save();

  scenario.departments.push(newDepartment);
  scenario.markModified("departments")
  
  // console.log("***********")
  // console.log("Departments:")
  // console.log(scenario.departments)

  console.log("New Department: ")
  console.log(newDepartment)

  await departments.setupDepartmentSeats([newDepartment], scenario);
  await scenario.save();
  await calculator.calcProgramFromSeats(scenarioId);
  

  res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount?highlighted=${newDepartment._id}`);
}));

// AJAX Version - Add Department to Scenario (returns JSON)
app.post("/user/projects/:projectId/scenarios/:scenarioId/headcount/ajax", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("AJAX Post route running to create department");
  const { projectId, scenarioId } = req.params;
  let scenario = await Scenario.findById(scenarioId).populate("departments");
  const project = await Project.findById(projectId);

  if (!project || !scenario) {
    return res.status(404).json({ success: false, error: "Cannot find the project or scenario" });
  }

  const { department } = req.body;

  // Validate required fields
  if (!department || !department.name || !department.currentHeadcount) {
    return res.status(400).json({ success: false, error: "Department name and current headcount are required" });
  }

  let yearRounding = false;
  if (req.body.yearRounding) {
    yearRounding = req.body.yearRounding === 'on' || req.body.yearRounding === true;
  }

  const { datePlanning, dateCreated } = project;
  const timeHorizon = projects.getYearDifference(dateCreated, datePlanning);

  // Set up department structure
  department.individualWorkSeating = {};
  department.seats = {};
  department.seats.workstations = {};
  department.seats.offices = {};

  // Set default growth if not provided
  if (!department.growth) {
    department.growth = { typeOfGrowth: 'No Growth', growthRate: 0 };
  }

  department.planningHeadcount = projects.calcGrowth(department, timeHorizon, yearRounding);
  department.plusMinus = projects.calcPlusMinus(department, timeHorizon);
  department.individualWorkSeating.useDefault = true;

  const newDepartment = new Department(department);
  await newDepartment.save();

  scenario.departments.push(newDepartment);
  scenario.markModified("departments");

  await departments.setupDepartmentSeats([newDepartment], scenario);
  await scenario.save();
  await calculator.calcProgramFromSeats(scenarioId);

  // Fetch the updated scenario to get fresh summaryStats
  scenario = await Scenario.findById(scenarioId);

  res.json({
    success: true,
    department: newDepartment,
    summaryStats: scenario.summaryStats
  });
}));

// Update Department
app.put("/user/projects/:projectId/scenarios/:scenarioId/headcount", isLoggedIn, validateObjectIds, verifyUser, validateDepartment, catchAsync(async (req, res) => {
  if(!req.body.department) throw new ExpressError('Invalid department', 400);  
  console.log("Hit update department")
  console.log("Body: ",req.body);
  const { scenarioId, projectId } = req.params;

  // Need project for dates to get time horizon
  const project = await Project.findById(projectId);
  const { datePlanning, dateCreated } = project;
  const timeHorizon = projects.getYearDifference(dateCreated, datePlanning);

  let yearRounding;

  if (req.body.yearRounding) {
    yearRounding = req.body.yearRounding === 'on'
  } else {
    yearRounding = false
  }

  req.body.department.planningHeadcount = projects.calcGrowth(
    req.body.department,
    timeHorizon,
    yearRounding
  );
  console.log(req.body.department.planningHeadcount);
  req.body.department.plusMinus = projects.calcPlusMinus(
    req.body.department,
    timeHorizon
  );

  // Find the scenario with populated departments
  let scenario = await Scenario.findById(scenarioId).populate("departments");

  const department = scenario.departments.find((dept) => {
    const reqDeptName = req.body.department.name;
    const reqDeptRole = req.body.department.role;
    const deptRole = dept.role || '';
  
    if (reqDeptRole === '') {
      return dept.name === reqDeptName;
    }
  
    return dept.name === reqDeptName && deptRole === reqDeptRole;
  });
  

  if (department) {
    // Update the department document directly since it's a separate collection
    await Department.findByIdAndUpdate(department._id, req.body.department);
    await scenario.save();

    scenario = await Scenario.findById(scenario).populate('departments');

    departments.setupDepartmentSeats(scenario.departments, scenario);
    await scenario.save();

    await calculator.calcProgramFromSeats(scenarioId);

    console.log("Department updated successfully");
    res.redirect(
      `/user/projects/${req.params.projectId}/scenarios/${scenarioId}/headcount?highlighted=${department._id}`
    );
  } else {
    res.status(404).send("Department not found");
  }
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/customizeDepartment/:departmentId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit customize department")
  const { scenarioId, departmentId } = req.params;
  console.log(req.body)
  const {
    planningHeadcount,
    defaultWorkstation,
    defaultOffice
  } = req.body.data;
  
  let scenario = await Scenario.findById(scenarioId).populate("departments");
  const workstation = scenario.spaces.id(defaultWorkstation);
  const office = scenario.spaces.id(defaultOffice);
  req.body.data.individualWorkSeating.defaultWorkstation = workstation;
  req.body.data.individualWorkSeating.defaultOffice = office;

  // Handle multiple mode: map space IDs to actual space subdocs
  const iwsData = req.body.data.individualWorkSeating;
  if ((iwsData.workstations && iwsData.workstations.length > 0) || (iwsData.offices && iwsData.offices.length > 0)) {
    iwsData.workstations = (iwsData.workstations || []).map(ws => ({
      object: scenario.spaces.id(ws.object),
      assignedQty: ws.assignedQty,
      sharedQty: ws.sharedQty,
      totalQty: ws.totalQty,
      assignedComposition: ws.assignedComposition || 0,
      sharedComposition: ws.sharedComposition || 0
    })).filter(ws => ws.object != null);
    iwsData.offices = (iwsData.offices || []).map(off => ({
      object: scenario.spaces.id(off.object),
      assignedQty: off.assignedQty,
      sharedQty: off.sharedQty,
      totalQty: off.totalQty,
      assignedComposition: off.assignedComposition || 0,
      sharedComposition: off.sharedComposition || 0
    })).filter(off => off.object != null);
  } else {
    // Single mode: clear arrays
    iwsData.workstations = [];
    iwsData.offices = [];
  }

  const department = await Department.findById(departmentId);
  let updatedDepartment = department;
  updatedDepartment.planningHeadcount = planningHeadcount;
  updatedDepartment.individualWorkSeating = req.body.data.individualWorkSeating;
  updatedDepartment.seats = req.body.data.seats;

  Object.assign(department, updatedDepartment);
  await department.save();

  console.log("scenario.departments: ")
  console.log(scenario.departments)

  await scenario.save();
  scenario = await Scenario.findById(scenarioId).populate('departments');

  departments.setupDepartmentSeats(scenario.departments, scenario);
  await scenario.save();

  await calculator.calcProgramFromSeats(scenarioId);

  res.json({ status: "success" });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/bulkCustomizeDepartments", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  const { departments: deptUpdates } = req.body;

  let scenario = await Scenario.findById(scenarioId).populate("departments");

  let anyChanged = false;

  for (const update of deptUpdates) {
    const department = await Department.findById(update._id);
    if (!department) continue;

    const planningHC = Number(update.planningHeadcount) || 0;
    const asgnOff = Number(update.seats.offices.assigned) || 0;
    const sharedOff = Number(update.seats.offices.shared) || 0;
    const asgnWks = Number(update.seats.workstations.assigned) || 0;
    const sharedWks = Number(update.seats.workstations.shared) || 0;

    // Check if anything actually changed
    const currentSeats = department.seats || {};
    const hcChanged = planningHC !== (department.planningHeadcount || 0);
    const seatsChanged = asgnOff !== (currentSeats.offices?.assigned || 0) ||
                         sharedOff !== (currentSeats.offices?.shared || 0) ||
                         asgnWks !== (currentSeats.workstations?.assigned || 0) ||
                         sharedWks !== (currentSeats.workstations?.shared || 0);
    const officeId = department.individualWorkSeating?.defaultOffice?._id?.toString() || department.individualWorkSeating?.defaultOffice?.toString() || '';
    const wksId = department.individualWorkSeating?.defaultWorkstation?._id?.toString() || department.individualWorkSeating?.defaultWorkstation?.toString() || '';
    const spaceChanged = (update.defaultOffice && update.defaultOffice !== officeId) ||
                         (update.defaultWorkstation && update.defaultWorkstation !== wksId);

    if (!hcChanged && !seatsChanged && !spaceChanged) continue;

    anyChanged = true;

    const totalAssigned = asgnOff + asgnWks;
    const totalShared = sharedOff + sharedWks;

    // Back-solve percentages from seat counts
    const percentAssigned = planningHC > 0 ? Math.min(Math.round(totalAssigned / planningHC * 100), 100) : 0;
    const assignedPercentEnclosed = totalAssigned > 0 ? Math.round(asgnOff / totalAssigned * 100) : 0;
    const sharedPercentEnclosed = totalShared > 0 ? Math.round(sharedOff / totalShared * 100) : 0;

    // Back-solve DSR
    const assignedPop = planningHC > 0 ? Math.round(planningHC * percentAssigned / 100) : 0;
    const sharingPop = planningHC - assignedPop;
    let dsr = 1;
    if (sharingPop > 0 && totalShared > 0) {
      dsr = Math.max(1, Math.round((sharingPop / totalShared) * 100) / 100);
    }

    // Resolve space objects
    const workstation = scenario.spaces.id(update.defaultWorkstation);
    const office = scenario.spaces.id(update.defaultOffice);

    department.planningHeadcount = planningHC;
    department.currentHeadcount = planningHC;
    department.individualWorkSeating = {
      ...department.individualWorkSeating.toObject(),
      useDefault: false,
      dsr: dsr,
      percentAssigned: percentAssigned,
      assignedPercentEnclosed: assignedPercentEnclosed,
      sharedPercentEnclosed: sharedPercentEnclosed,
      defaultWorkstation: workstation || department.individualWorkSeating.defaultWorkstation,
      defaultOffice: office || department.individualWorkSeating.defaultOffice,
      // Clear arrays to switch from advanced to standard mode (rapid fill only supports single standard)
      workstations: [],
      offices: [],
      // Rapid fill uses direct count entry
      allocateByCount: true
    };
    department.seats = {
      workstations: {
        assigned: asgnWks,
        shared: sharedWks,
        total: asgnWks + sharedWks
      },
      offices: {
        assigned: asgnOff,
        shared: sharedOff,
        total: asgnOff + sharedOff
      }
    };

    await department.save();
  }

  if (anyChanged) {
    scenario = await Scenario.findById(scenarioId).populate('departments');
    await departments.setupDepartmentSeats(scenario.departments, scenario);
    await scenario.save();
    await calculator.calcProgramFromSeats(scenarioId);
  }

  res.json({ status: "success" });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/bulkSharingRatios", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  const { departments: deptUpdates } = req.body;

  let scenario = await Scenario.findById(scenarioId).populate("departments");
  const scenarioDefaults = scenario.defaultSeating;

  let anyChanged = false;

  for (const update of deptUpdates) {
    const department = await Department.findById(update._id);
    if (!department) continue;

    const newPercentAssigned = Math.min(Math.max(Number(update.percentAssigned) || 0, 0), 100);
    const newDsr = Math.max(Number(update.dsr) || 1, 1);
    const newAsgnPctEnclosed = Math.min(Math.max(Number(update.assignedPercentEnclosed) || 0, 0), 100);
    const newShrdPctEnclosed = Math.min(Math.max(Number(update.sharedPercentEnclosed) || 0, 0), 100);

    const iws = department.individualWorkSeating || {};

    // For comparison, resolve current values (use scenario defaults if useDefault)
    const curPercentAssigned = iws.percentAssigned ?? scenarioDefaults.percentAssigned ?? 100;
    const curDsr = iws.dsr ?? scenarioDefaults.dsr ?? 1;
    const curAsgnPctEnclosed = iws.assignedPercentEnclosed ?? scenarioDefaults.assignedPercentEnclosed ?? 0;
    const curShrdPctEnclosed = iws.sharedPercentEnclosed ?? scenarioDefaults.sharedPercentEnclosed ?? 0;

    const curOfficeId = (iws.defaultOffice?._id || iws.defaultOffice || '').toString();
    const curWksId = (iws.defaultWorkstation?._id || iws.defaultWorkstation || '').toString();
    const spaceChanged = (update.defaultOffice && update.defaultOffice !== curOfficeId) ||
                         (update.defaultWorkstation && update.defaultWorkstation !== curWksId);

    const valuesChanged = newPercentAssigned !== curPercentAssigned ||
                          Math.abs(newDsr - curDsr) > 0.009 ||
                          newAsgnPctEnclosed !== curAsgnPctEnclosed ||
                          newShrdPctEnclosed !== curShrdPctEnclosed;

    if (!valuesChanged && !spaceChanged) continue;

    anyChanged = true;

    // Resolve space objects
    const workstation = scenario.spaces.id(update.defaultWorkstation);
    const office = scenario.spaces.id(update.defaultOffice);

    // Calculate seat counts from the sharing ratios
    const hc = department.planningHeadcount || 0;
    const assignedPopulation = Math.ceil(hc * newPercentAssigned / 100);
    const sharingPopulation = hc - assignedPopulation;
    const sharedSeats = sharingPopulation > 0 ? Math.round(sharingPopulation / newDsr) : 0;

    const assignedOffices = Math.ceil(assignedPopulation * newAsgnPctEnclosed / 100);
    const assignedWorkstations = assignedPopulation - assignedOffices;
    const sharedOffices = Math.ceil(sharedSeats * newShrdPctEnclosed / 100);
    const sharedWorkstations = sharedSeats - sharedOffices;

    department.individualWorkSeating = {
      useDefault: false,
      dsr: newDsr,
      percentAssigned: newPercentAssigned,
      assignedPercentEnclosed: newAsgnPctEnclosed,
      sharedPercentEnclosed: newShrdPctEnclosed,
      defaultWorkstation: workstation || department.individualWorkSeating.defaultWorkstation,
      defaultOffice: office || department.individualWorkSeating.defaultOffice,
      // Clear arrays to switch to standard mode (sharing ratios only supports single standard)
      workstations: [],
      offices: [],
      allocateByCount: false
    };

    department.seats = {
      offices: {
        assigned: assignedOffices,
        shared: sharedOffices,
        total: assignedOffices + sharedOffices
      },
      workstations: {
        assigned: assignedWorkstations,
        shared: sharedWorkstations,
        total: assignedWorkstations + sharedWorkstations
      }
    };

    await department.save();
  }

  if (anyChanged) {
    await calculator.calcProgramFromSeats(scenarioId);
  }

  res.json({ status: "success" });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/resetAllToDefault", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;

  let scenario = await Scenario.findById(scenarioId);
  const { dsr, percentAssigned, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;

  const individualWorkSeating = {
    useDefault: true,
    dsr: dsr,
    percentAssigned: percentAssigned,
    assignedPercentEnclosed: assignedPercentEnclosed,
    sharedPercentEnclosed: sharedPercentEnclosed,
    defaultWorkstation: defaultWorkstation,
    defaultOffice: defaultOffice,
  };

  // Reset all departments in DB first
  scenario = await Scenario.findById(scenarioId).populate('departments');
  const resetOps = scenario.departments.map(dept => ({
    updateOne: {
      filter: { _id: dept._id },
      update: { $set: { individualWorkSeating: individualWorkSeating } }
    }
  }));
  await Department.bulkWrite(resetOps);

  // Re-fetch with updated data, then run setupDepartmentSeats
  await scenario.save();
  scenario = await Scenario.findById(scenarioId).populate('departments');

  await departments.setupDepartmentSeats(scenario.departments, scenario);

  // Save seats computed by setupDepartmentSeats
  const seatOps = scenario.departments.map(dept => ({
    updateOne: {
      filter: { _id: dept._id },
      update: { $set: { individualWorkSeating: dept.individualWorkSeating, seats: dept.seats } }
    }
  }));
  await Department.bulkWrite(seatOps);
  await scenario.save();

  await calculator.calcProgramFromSeats(scenarioId);

  res.json({ status: "success" });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/backToDefault/:departmentId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, departmentId } = req.params;
    
  let scenario = await Scenario.findById(scenarioId);
  const { dsr, percentAssigned, assignedPercentEnclosed, sharedPercentEnclosed, defaultWorkstation, defaultOffice } = scenario.defaultSeating;


  const individualWorkSeating = {
    useDefault: true,
    dsr: dsr,
    percentAssigned: percentAssigned,
    assignedPercentEnclosed: assignedPercentEnclosed,
    sharedPercentEnclosed: sharedPercentEnclosed,
    defaultWorkstation: defaultWorkstation,
    defaultOffice: defaultOffice,
    // Clear arrays when resetting to default (setupDepartmentSeats will repopulate if Advanced mode)
    workstations: [],
    offices: []
  }

  const department = await Department.findById(departmentId);
  department.individualWorkSeating = individualWorkSeating
  
  await department.save();

  await scenario.save();
  scenario = await Scenario.findById(scenario).populate('departments');

  departments.setupDepartmentSeats(scenario.departments, scenario);

  // Save all departments after setupDepartmentSeats modifies them
  // Use bulkWrite to avoid Mongoose parallel save issues
  const bulkOps = scenario.departments.map(dept => ({
    updateOne: {
      filter: { _id: dept._id },
      update: { $set: { individualWorkSeating: dept.individualWorkSeating } }
    }
  }));
  await Department.bulkWrite(bulkOps);
  await scenario.save();

  await calculator.calcProgramFromSeats(scenarioId);

  res.json({ status: "success" });
}));

// Delete Department From Scenario
app.delete("/user/projects/:projectId/scenarios/:scenarioId/departments/:departmentId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(departments.deleteDepartment));

app.put("/user/projects/:projectId/scenarios/:scenarioId/updateTimeHorizon", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if(!req.body.dateCreated) throw new ExpressError('Invalid date created', 400);
  if(!req.body.datePlanning) throw new ExpressError('Invalid planning date', 400);
  
  const { projectId, scenarioId } = req.params;

  const { dateCreated, datePlanning } = req.body;

  if (dateCreated > datePlanning) {
    req.flash('error', `Your planning date must be after the start date.`)
    return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount`)
  }

  const project = await Project.findById(projectId);

  if (!project) {
    return res.status(404).send("Project not found.");
  }

  project.dateCreated = dateCreated;
  project.datePlanning = datePlanning;

  await project.save();
  req.flash('success', `Project timeline successfully updated. Please note this effects all scenarios in ${project.name}.`)
  res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount`);
  
  // res.json({
  //   success: true,
  //   dateCreated: dateCreated,
  //   datePlanning: datePlanning,
  // });
}));

// Get the departments for a scenario
app.get("/api/projects/:projectId/scenarios/:scenarioId/departments", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId).populate("departments");
  res.json(scenario.departments);
}));

// Get space details
// No projectId
app.get("/api/:scenarioId/spaces/:spaceId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, spaceId } = req.params;
  const scenario = await Scenario.findById(scenarioId);
  const space = scenario.spaces.id(spaceId)
  res.json(space);
}));


// Assign department to a specialty space
app.put("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/specialtySpace", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, spaceId } = req.params;
  const { departmentIds } = req.body; // Receive an array of departmentIds from the request body
  let scenario = await Scenario.findById(scenarioId);
  const space = scenario.spaces.id(spaceId);

  if (space.usePrimary === true) {
    space.primaryAllocation.specificDepartments = []
    space.primaryAllocation.specificDepartments.push(...departmentIds); // Use spread syntax to add all at once
  } else {
    space.alternativeAllocation.specificDepartments = []
    space.alternativeAllocation.specificDepartments.push(...departmentIds);
  }

  scenario.markModified("spaces");
  await scenario.save();
  await calculator.calcProgramFromSeats(scenarioId);

  res.json({status: "success"});
}));

// ASSUMPTIONS via Headcount Route
app.get("/user/projects/:projectId/scenarios/:scenarioId/headcount/assumptions", isLoggedIn, validateObjectIds, verifyUser, scenarioCheckout, catchAsync(async (req, res) => {
    console.log("HIT THE GET ROUTE FOR ASSUMPTIONS")
    console.log("**********************")
    const { projectId, scenarioId } = req.params;
    
    const scenario = await Scenario.findById(scenarioId).populate("departments");
    
    if(!scenario) {
      req.flash('error', "Cannot find that scenario");
      return res.redirect(`/user/projects/${projectId}`);
    }

    if (scenario.flow === 'Headcount' && scenario.planningPopulation === 0) {
      req.flash('error', "You cannot view the design assumptions page until you have provided some headcount.");
      return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount`);
    }

    const project = await Project.findById(projectId);

    if(!project) {
      req.flash('error', "Cannot find that project");
      return res.redirect(`/user/projects`);
    }

    const targetCollaborationRatio = scenario.designAssumptions.targetCollaborationRatio;
    const percentEnclosedCollaboration = scenario.designAssumptions.percentEnclosedCollaboration;
    
    let originalAssumptions = null;
    if (scenario.originalAssumptions) {
      originalAssumptions = await Scenario.findById(scenario.originalAssumptions); // Used for resetting assumptions
    }
    
    const { spaces } = scenario;

    const spacesWithQty = spaces.filter((space) => {
      return space.finalQty > 0;
    });
      
    // Check if any spaces have 'specific department' specified
    const turnedOnSpaces = spaces.filter(space => {
      return space.onByDefault === true;
    })

    // Gather spaces that need specificDepartments array specified
    let needMoreInfo = false;
    let spacesThatNeedMoreInfo = [];

    turnedOnSpaces.forEach(space => {
      if (space.usePrimary && space.usePrimary === true) {
        if (space.primaryAllocation) {
          if (space.primaryAllocation.allocationUnit === "specific departments") {
            if (space.primaryAllocation.specificDepartments) {
              if (space.primaryAllocation.specificDepartments.length === 0) {
                needMoreInfo = true;
                const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
                spacesThatNeedMoreInfo.push(spaceObject);
              }
            } else {
              needMoreInfo = true;
              const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
              spacesThatNeedMoreInfo.push(spaceObject);
            }
          }
        }
      } else {
        if (space.alternativeAllocation) {
          if (space.alternativeAllocation.allocationUnit === "specific departments") {
            if (space.alternativeAllocation.specificDepartments) {
              if (space.alternativeAllocation.specificDepartments.length === 0) {
                needMoreInfo = true;
                const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
                spacesThatNeedMoreInfo.push(spaceObject);
              }
            } else {
              needMoreInfo = true;
              const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
              spacesThatNeedMoreInfo.push(spaceObject);
            }
          }
        }
      }
    }) 
    
    const spacesNoQty = spaces.filter((space) => {
      return space.onByDefault === false;
    })

    const programHelper = programFunctions.organizeSpaces(turnedOnSpaces);
 
    // Doing this to display categories with spaces that are all off.
    // Otherwise you could never access the space
    const uniqueCategories = Array.from(new Set(spaces.map(space => space.category)));
    const categoriesWithAllOff = uniqueCategories.filter(category => 
      spaces
        .filter(space => space.category === category)
        .every(space => space.onByDefault === false)
    );
   
    res.render("user/scenario/headcount/assumptions", {
      projectId,
      scenarioId,
      scenarioName: scenario.name,
      numFloors: scenario.designAssumptions.numFloors,
      unitOfMeasurement: project.unitOfMeasurement,
      totalRentable: scenario.totalArea.rentable,
      collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
      openCirculation: scenario.designAssumptions.openCirculation,
      enclosedCirculation: scenario.designAssumptions.enclosedCirculation,
      lossFactor: scenario.designAssumptions.lossFactor,
      shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
      projectName: project.name,
      spaces,
      spacesWithQty,
      programHelper,
      targetCollaborationRatio,
      percentEnclosedCollaboration,
      collaborationInfo: scenario.collaborationInfo,
      spacesNoQty, 
      categoryTotals: scenario.categoryTotals,
      categoriesWithAllOff,
      originalAssumptions,
      needMoreInfo,
      spacesThatNeedMoreInfo,
      categoryColors: scenario.categoryColors, 
      planningMethodology: scenario.designAssumptions.planningMethodology,
    });
}));

app.get("/user/projects/:projectId/scenarios/:scenarioId/spaces/new", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;
  // console.log("Hit route")
  
  const project = await Project.findById(projectId);
  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect(`/user/projects`);
  }

  const scenario = await Scenario.findById(scenarioId).populate("departments");
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const unitOfMeasurement = scenario.designAssumptions.unitOfMeasurement;

  const spaces = scenario.spaces;

  const categoryMap = {};
  spaces.forEach(space => {
    if (!categoryMap[space.category]) {
      categoryMap[space.category] = new Set();
    }
    if (space.subcategory) {
      categoryMap[space.category].add(space.subcategory);
    }
  });

  for (const category in categoryMap) {
    categoryMap[category] = Array.from(categoryMap[category]);
  }

  // console.log("Category Map")
  // console.log(categoryMap)

  // console.log("Scenario attributes: ")
  // console.log(scenario.attributes)

  let categoriesUsingWorkpointCoverage = [];
  if (scenario.workpoints) {
    scenario.workpoints.forEach((value, key) => {
      if (value.useCoverage) {
        categoriesUsingWorkpointCoverage.push(key);
      }
    });
  }

  res.render("user/spaces/new", {
    projectId,
    scenarioId,
    scenario,
    project,
    unitOfMeasurement,
    categoryMap,
    unlinkedAttributes: scenario.attributes,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    categoriesUsingWorkpointCoverage,
    planningMethodology: scenario.designAssumptions.planningMethodology
  })
}));

app.put("/api/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/togglePrimary", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("HIT toggle primary")
  const { projectId, scenarioId, spaceId } = req.params;
  let scenario = await Scenario.findById(scenarioId);

  // Find the space within the scenario
  const space = scenario.spaces.id(spaceId);
  if (space) {
    // Toggle the usePrimary value
    space.usePrimary = !space.usePrimary;

    scenario.markModified("spaces")
    await scenario.save();

    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);
      // scenario = await Scenario.findById(scenarioId)
  
      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)
  
      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;
  
      // scenario = await Scenario.findById(scenarioId)
  
      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);
  
      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);
  
      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats
  
      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      await calculator.calcProgramFromSeats(scenarioId);
    }

    res.json({ status: "success", updatedUsePrimary: space.usePrimary });
  } else {
    res.status(404).json({ status: "error", message: "Space not found within the scenario" });
  }
}));

app.put("/api/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/removeSpaceFromScenario", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("HIT THE REMOVE SCENARIO SPACE PUT **************");
  const { scenarioId, spaceId } = req.params;
  
  // Fetch the latest version of the scenario
  let scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    console.log("Scenario not found")
    res.status(404).json({ status: "error", message: "Scenario not found" });
    return;
  }

  // Find the space within the scenario
  const space = scenario.spaces.id(spaceId);
  if (!space) {
    console.log("Space not found")
    res.status(404).json({ status: "error", message: "Space not found within the scenario" });
    return;
  }

  space.onByDefault = !space.onByDefault;

  scenario.markModified("spaces");

  await scenario.save();

  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);

      // console.log("Hit area flow funnel")
      // scenario = await Scenario.findById(scenarioId)
      // // console.log("Workpoints")
      // console.log(scenario.workpoints)
      // // console.log("Made it past regrabbing scenario")
      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)
      // // console.log("Made it past combo mombo")
      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario = await Scenario.findById(scenarioId)

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      await calculator.calcProgramFromSeats(scenarioId);
    }
  } else {
    // console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
  }
  
  // console.log("End remove space / toggle onByDefault")
  res.json({ status: "success" });
  
}));

// Backend route for bulk toggling spaces
app.put("/api/projects/:projectId/scenarios/:scenarioId/spaces/toggleBulk", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("HIT THE BULK TOGGLE SPACES PUT **************");
  
  if(!req.body.spaceIds || !Array.isArray(req.body.spaceIds)) {
    throw new ExpressError('Invalid spaceIds array', 400);
  }
  
  const { scenarioId } = req.params;
  const { spaceIds } = req.body; // expecting an array of spaceId strings
  
  console.log("BULK TOGGLE SPACES: ", spaceIds);

  // Validate the spaceIds array
  if (spaceIds.length === 0) {
    return res.status(400).send('No spaces provided for toggle');
  }

  // Fetch the latest version of the scenario
  let scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    console.log("Scenario not found");
    return res.status(404).json({ status: "error", message: "Scenario not found" });
  }

  // Track results and validate all spaces exist first
  const results = [];
  const spacesToToggle = [];

  // First pass: validate all spaces exist
  for (const spaceId of spaceIds) {
    const space = scenario.spaces.id(spaceId);
    if (!space) {
      console.log(`Space ${spaceId} not found`);
      return res.status(404).json({ status: "error", message: `Space ${spaceId} not found within the scenario` });
    }
    spacesToToggle.push({ space, spaceId });
  }

  // Second pass: toggle all spaces
  for (const { space, spaceId } of spacesToToggle) {
    const previousState = space.onByDefault;
    space.onByDefault = !space.onByDefault;
    
    results.push({
      spaceId: spaceId,
      previousState: previousState,
      newState: space.onByDefault,
    });
  }

  // Mark the spaces array as modified
  scenario.markModified("spaces");
  await scenario.save();

  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);
    } else {
      await calculator.calcProgramFromSeats(scenarioId);
    }
  }
  
  console.log("End bulk toggle spaces");
  res.json({ 
    status: "success", 
    results: results,
    totalSpacesToggled: results.length
  });
}));

// Seat Allocation for Headcount Route
app.get("/user/projects/:projectId/scenarios/:scenarioId/headcount/seats", isLoggedIn, validateObjectIds, verifyUser, scenarioCheckout, catchAsync(async (req, res) => {
    const { projectId, scenarioId } = req.params;

    const project = await Project.findById(projectId);
    if(!project) {
      req.flash('error', "Cannot find that project");
      return res.redirect(`/user/projects`);
    }

    const scenario = await Scenario.findById(scenarioId).populate("departments");
    if(!scenario) {
      req.flash('error', "Cannot find that scenario");
      return res.redirect(`/user/projects/${projectId}`);
    }

    if (scenario.flow === 'Headcount' && scenario.planningPopulation === 0) {
      req.flash('error', "You cannot view the space assumptions page until you have provided some headcount.");
      return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount`);
    }

    let hasRogueDepartments = false;

    let numRogueDepartments = 0
    let popUsingDefault = 0

    let defaultDepartments = []
    let customDepartments = []
    
    scenario.departments.forEach(d => {
      let name;
      if (d.role) {
        name = `${d.name} (${d.role})`
      } else {
        name = d.name
      }

      if (d.individualWorkSeating.useDefault === false) {
        hasRogueDepartments = true;
        numRogueDepartments += 1;
        customDepartments.push(d);
      } else {
        defaultDepartments.push(name);

        popUsingDefault += d.planningHeadcount;
      }
    })

    // Grab Workpoint Info
    const workpointCategories = []

    let hasWorkpoints = true
    
    if (!scenario.workpoints) {
      scenario.workpoints = new Map();
      hasWorkpoints = false
    }

    if (hasWorkpoints) {
      scenario.spaces.forEach(space => {
        let efficiency = 100;
        let workpointCoverageIndex = 20;
        let useCoverage = true;
        if (space.onByDefault && space.seats) {
          if (space.seats > 0) {
            if (!workpointCategories.some(category => category.name === space.category)) {
              console.log("Category not yet in categories array")
              if (scenario.workpoints.has(space.category)) {
                efficiency = scenario.workpoints.get(space.category).efficiency 
                workpointCoverageIndex = scenario.workpoints.get(space.category).workpointCoverageIndex,
                useCoverage = scenario.workpoints.get(space.category).useCoverage 
              }
    
              if (space.allocationMethod === "Advanced") {
                workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
              } else {
                workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
              }
            } else {
              if (space.allocationMethod === "Advanced") {
                workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
              } else {
                workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
              }
            }
          } 
        }
      })
    } else {
      scenario.spaces.forEach(space => {
        let efficiency = 100;
        let workpointCoverageIndex = 20;
        let useCoverage = true;
        if (space.onByDefault && space.seats) {
          if (space.seats > 0) {
            if (!workpointCategories.some(category => category.name === space.category)) {
              if (space.allocationMethod === "Advanced") {
                workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
              } else {
                workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
              }
            } else {
              if (space.allocationMethod === "Advanced") {
                workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
              } else {
                workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
              }
            }
          }
        }
      })
    }
  

    const percentAssigned = scenario.defaultSeating.percentAssigned
    const assignedIndividualSeats = Math.ceil(popUsingDefault * percentAssigned / 100) 
    const individualSharingPopulation = popUsingDefault - assignedIndividualSeats
    const planningShowUpRate = scenario.designAssumptions.planningShowUpRate
    // const individualSharingPlanningPop = Math.round(individualSharingPopulation * planningShowUpRate / 100)
    // console.log("individualSharingPlanningPop: ", individualSharingPlanningPop)
    const dsr = scenario.defaultSeating.dsr
    const sharedIndividualSeats = Math.round(individualSharingPopulation / dsr)

    res.render("user/scenario/headcount/seats", {
      projectId,
      scenarioId,
      scenario,
      spaces: scenario.spaces,
      departments: scenario.departments,
      project,
      hasRogueDepartments,
      numRogueDepartments,
      defaultDepartments,
      customDepartments,
      categoryColors: scenario.categoryColors,
      workpointCategories,
      percentAssigned,
      planningMethodology: scenario.designAssumptions.planningMethodology,
      planningShowUpRate,
      assignedIndividualSeats,
      sharedIndividualSeats,
      totalIndividualSeats: assignedIndividualSeats + sharedIndividualSeats,
      dsr,
      popUsingDefault, 
      individualSharingPopulation,
    });
}));

// Seat Allocation for Headcount Route
app.put("/user/projects/:projectId/scenarios/:scenarioId/headcount/seats/ajax", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  // if(!req.body.scenario) throw new ExpressError('Invalid scenario', 400);  
  console.log("HIT SEAT ALLOCATION AJAX PUT PUT PUT")
  const { projectId, scenarioId } = req.params;
  const form = req.body.defaultSeating;
  console.log("form:")
  console.log(form)

  let scenario = await Scenario.findById(scenarioId).populate("departments");

  // console.log("Default workstation: ", scenario.defaultSeating.defaultWorkstation)

  // Set default workstation and office
  if (req.body.defaultWorkstation) {
    const defaultWorkstationObj = scenario.spaces.id(req.body.defaultWorkstation);
    if (!defaultWorkstationObj) {
      return res.status(404).send("Default workstation not found.");
    }
    form.defaultWorkstation = defaultWorkstationObj;
  }

  if (req.body.defaultOffice) {
    const defaultOfficeObj = scenario.spaces.id(req.body.defaultOffice);
    if (!defaultOfficeObj) {
      return res.status(404).send("Default office not found.");
    }
    form.defaultOffice = defaultOfficeObj;
  }

  scenario.defaultSeating = form;

  if (req.body.individualAllocation) {
    scenario.designAssumptions.individualAllocation = req.body.individualAllocation;
  }

  // If advancedData is provided, update individual compositions
  if (req.body.advancedData && Array.isArray(req.body.advancedData)) {
    for (let item of req.body.advancedData) {
      const space = scenario.spaces.id(item.spaceId);
      if (space) {
        if (item.type === 'assignedComposition') {
          space.individualComposition.assignedComposition = item.value ? item.value : 0;
        } else if (item.type === 'sharedComposition') {
          space.individualComposition.sharedComposition = item.value ? item.value : 0;
        }
      }
    }
    scenario.markModified("spaces");
  }

  await scenario.save();

  if (scenario.designAssumptions.individualAllocation === 'Advanced') {
    const assignedCompositionSpaces = scenario.spaces.filter(s => (s.subcategory === 'Workstation' || s.subcategory === 'Office') && (s.individualComposition.assignedComposition > 0));
    let assignedComposition = 0;

    if (assignedCompositionSpaces.length > 0) {
      assignedCompositionSpaces.forEach(space => {
        // console.log("space: ", space.fullName)
        // console.log("Composition: ", space.individualComposition.assignedComposition)
        assignedComposition += Number(space.individualComposition.assignedComposition)
      })
    }

    const sharedCompositionSpaces = scenario.spaces.filter(s => (s.subcategory === 'Workstation' || s.subcategory === 'Office') && (s.individualComposition.sharedComposition > 0));
    let sharedComposition = 0;
    
    if (sharedCompositionSpaces.length > 0) {
      sharedCompositionSpaces.forEach(space => {
        // console.log("space: ", space.fullName)
        // console.log("Composition: ", space.individualComposition.assignedComposition)
        sharedComposition += Number(space.individualComposition.sharedComposition)
      })
    }

    if (scenario.defaultSeating.percentAssigned < 100) {
      if (assignedComposition !== 100) {
        return res.status(400).json({ success: false, message: 'Your seating assumptions are not valid, specifically your <strong>assigned composition</strong>. Please update in order to view the program.' });
      }
    
      if (sharedComposition !== 100) {
        return res.status(400).json({ success: false, message: 'Your seating assumptions are not valid, specifically your <strong>unassigned composition</strong>. Please update in order to view the program.' });
      }
    } else {
      if (assignedComposition !== 100) {
        return res.status(400).json({ success: false, message: 'Your seating assumptions are not valid, specifically your <strong>assigned composition</strong>. Please update in order to view the program.' });
      }
    }
  }
  

  await departments.setupDepartmentSeats(scenario.departments, scenario)

  await scenario.save();

  await calculator.calcProgramFromSeats(scenarioId);

  res.json({ success: true, message: 'Update successful' });
}));

// Save Assumptions, Redirect to Program
app.put("/user/projects/:projectId/scenarios/:scenarioId/headcount/assumptions", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if(!req.body.scenario) throw new ExpressError('Invalid scenario', 400);      

  console.log("************")
  console.log("PUT ROUTE HIT FOR ASSUMPTIONS")    
  
  console.log("THIS IS THE BODY")
  console.log(req.body)

  const { projectId, scenarioId } = req.params;

  let scenario = await Scenario.findById(scenarioId).populate("departments");
  
  if (!scenario) {
    return res.status(404).send("Scenario not found.");
  }

  const unitOfMeasurement = scenario.designAssumptions.unitOfMeasurement
  req.body.scenario.designAssumptions.unitOfMeasurement = unitOfMeasurement

  const planningMethodology = scenario.designAssumptions.planningMethodology
  req.body.scenario.designAssumptions.planningMethodology = planningMethodology
  
  if (req.body.scenario.designAssumptions.numFloors === undefined) {
    req.body.scenario.designAssumptions.numFloors = 1;
  }

  console.log("Body Design Assumptions: ", req.body.scenario.designAssumptions)

  if (!req.body.scenario.designAssumptions.individualAllocation) {
    req.body.scenario.designAssumptions.individualAllocation = scenario.designAssumptions.individualAllocation
  }

  if (req.body.scenario.designAssumptions.collaborationAllocation === "Allocation Ratio") {
    req.body.scenario.designAssumptions.planningMethodology = "Standard";
  }

  scenario.designAssumptions = req.body.scenario.designAssumptions;

  // if (scenario.flow === "Headcount") {
  //   scenario.defaultSeating.defaultWorkstation = scenario.spaces.id(req.body.defaultWorkstation)
  //   scenario.defaultSeating.defaultOffice = scenario.spaces.id(req.body.defaultOffice)
  // }

  await scenario.save();

  if (scenario.flow === 'Area') {
    scenario = await Scenario.findById(scenarioId)

    let workstation = scenario.spaces.id(req.body.defaultWorkstation)
    let office = scenario.spaces.id(req.body.defaultOffice)

    scenario.defaultSeating.percentAssigned = req.body.scenario.defaultSeating.percentAssigned
    scenario.defaultSeating.dsr = req.body.scenario.defaultSeating.dsr
    scenario.defaultSeating.assignedPercentEnclosed = req.body.scenario.defaultSeating.assignedPercentEnclosed
    scenario.defaultSeating.sharedPercentEnclosed = req.body.scenario.defaultSeating.sharedPercentEnclosed
    scenario.defaultSeating.defaultWorkstation = workstation
    scenario.defaultSeating.defaultOffice = office
    
    // Target Area
    scenario.targetArea.area = req.body.scenario.targetArea.area

    await scenario.save();

    console.log("******************")
    console.log("New Settings saved")
    console.log("******************")

    if (scenario.designAssumptions.individualAllocation === 'Advanced') {
      const assignedCompositionSpaces = scenario.spaces.filter(s => (s.subcategory === 'Workstation' || s.subcategory === 'Office') && (s.individualComposition.assignedComposition > 0));
      let assignedComposition = 0;
  
      if (assignedCompositionSpaces.length > 0) {
        assignedCompositionSpaces.forEach(space => {
          // console.log("space: ", space.fullName)
          // console.log("Composition: ", space.individualComposition.assignedComposition)
          assignedComposition += Number(space.individualComposition.assignedComposition)
        })
      }
  
      const sharedCompositionSpaces = scenario.spaces.filter(s => (s.subcategory === 'Workstation' || s.subcategory === 'Office') && (s.individualComposition.sharedComposition > 0));
      let sharedComposition = 0;
      
      if (sharedCompositionSpaces.length > 0) {
        sharedCompositionSpaces.forEach(space => {
          // console.log("space: ", space.fullName)
          // console.log("Composition: ", space.individualComposition.assignedComposition)
          sharedComposition += Number(space.individualComposition.sharedComposition)
        })
      }
  
      if (scenario.defaultSeating.percentAssigned < 100) {
        if (assignedComposition !== 100) {
          return res.status(400).json({ success: false, message: 'Your seating assumptions are not valid, specifically your <strong>assigned composition</strong>. Please update in order to view the program.' });
        }
      
        if (sharedComposition !== 100) {
          return res.status(400).json({ success: false, message: 'Your seating assumptions are not valid, specifically your <strong>unassigned composition</strong>. Please update in order to view the program.' });
        }
      } else {
        if (assignedComposition !== 100) {
          return res.status(400).json({ success: false, message: 'Your seating assumptions are not valid, specifically your <strong>assigned composition</strong>. Please update in order to view the program.' });
        }
      }
    }
  }

  

  if (scenario.flow === "Area") {
    await area.calculateProgram(scenarioId);
    // scenario = await Scenario.findById(scenarioId)

    // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)
    // // console.log("COMBO MOMBO")
    // // console.log(comboMombo)

    // const { turnedOnSpaces, workstations, offices, meetingRooms, openCollab } = comboMombo;

    // scenario = await Scenario.findById(scenarioId)

    // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
    // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
    // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

    // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
    // scenario.summaryStats.offices.shared = offices.shared.totalQty;
    // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

    // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
    // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

    // scenario.summaryStats.openCollabs.settings = openCollab.qty
    // scenario.summaryStats.openCollabs.seats = openCollab.seats
    
    // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
    // await scenario.save();
  } else {
    scenario = await Scenario.findById(scenarioId).populate("departments");
    await departments.setupDepartmentSeats(scenario.departments, scenario);
    await scenario.save();
    await calculator.calcProgramFromSeats(scenarioId);
}

  console.log("************")
  console.log("************")
  console.log("************")
  console.log("************")
  console.log("************")
  console.log("************")

  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    // Return JSON response for AJAX request
    return res.json({ success: true, message: 'Scenario updated successfully' });
  } else {
    // Redirect for standard form submission
    res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`);
  }
}));

// Get Program Page for Headcount Route
app.get("/user/projects/:projectId/scenarios/:scenarioId/headcount/program", isLoggedIn, validateObjectIds, verifyUser, scenarioCheckout, catchAsync(async (req, res) => {
  console.log("Hit Headcount Program")
  const { projectId, scenarioId } = req.params;

  const project = await Project.findById(projectId);
  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect(`/user/projects`);
  }

  const scenario = await Scenario.findById(scenarioId).populate("departments");
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const user = await User.findById(req.user._id).populate("account")
  
  if (!user) {
    return res.json({ status: "error", message: "User not found" });
  }
  
  const account = await Company.findById(user.account._id)

  if (!account) {
    return res.json({ status: "error", message: "Account not found" });
  }

  if (scenario.flow === 'Headcount' && scenario.planningPopulation === 0) {
    req.flash('error', "You cannot view the space program until you have provided some headcount.");
    return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount`);
  }

  // If Advanced Individual Seating and Incomplete Info, Redirect
  if (scenario.designAssumptions.individualAllocation === 'Advanced') {
    const assignedCompositionSpaces = scenario.spaces.filter(s => (s.subcategory === 'Workstation' || s.subcategory === 'Office') && (s.individualComposition.assignedComposition > 0));
    let assignedComposition = 0;

    if (assignedCompositionSpaces.length > 0) {
      assignedCompositionSpaces.forEach(space => {
        console.log("space: ", space.fullName)
        console.log("Composition: ", space.individualComposition.assignedComposition)
        assignedComposition += Number(space.individualComposition.assignedComposition)
      })
    } else {
      console.log("No assigned composition spaces.")
    }

    const sharedCompositionSpaces = scenario.spaces.filter(s => (s.subcategory === 'Workstation' || s.subcategory === 'Office') && (s.individualComposition.sharedComposition > 0));
    let sharedComposition = 0;
    
    if (sharedCompositionSpaces.length > 0) {
      sharedCompositionSpaces.forEach(space => {
        console.log("space: ", space.fullName)
        console.log("Composition: ", space.individualComposition.assignedComposition)
        sharedComposition += Number(space.individualComposition.sharedComposition)
      })
    } else {
      console.log("No shared composition spaces")
    }

    console.log("Assigned Composition: ", assignedComposition)
    console.log("Shared Composition: ", sharedComposition)

    if (scenario.defaultSeating.percentAssigned < 100) {
      console.log("Not 100% assigned")
      if (scenario.defaultSeating.percentAssigned > 0) {
        console.log("Not 100% shared either")
        if (assignedComposition !== 100) {
          req.flash('error', "Your seating assumptions are not valid, specifically your assigned composition. Please update in order to view the program.");
          return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`);
        }
      }

      if (sharedComposition !== 100) {
        req.flash('error', "Your seating assumptions are not valid, specifically your unassigned composition. Please update in order to view the program.");
        return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`);
      }
    } else {
      console.log("100% assigned")
      if (assignedComposition !== 100) {
        req.flash('error', "Your seating assumptions are not valid, specifically your assigned composition. Please update in order to view the program.");
        return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`);
      }
    }
  }

  const { spaces } = scenario;

  const spacesWithQty = spaces.filter((space) => {
    return space.finalQty > 0 && space.onByDefault === true ;
  });

  const turnedOnSpaces = spaces.filter(space => {
    return space.onByDefault === true;
  })

  let missingCollaborationData = false;

  // Gather spaces that need specificDepartments array specified
  let needMoreInfo = false;
  let spacesThatNeedMoreInfo = [];

  // ATTRIBUTE STUFF
  let scenarioHasAttributes = false;
  let attributes = {};
 
  turnedOnSpaces.forEach(space => {
    // Checking for missing collaboration data
    if (space.category === "Collaboration" && scenario.designAssumptions.collaborationAllocation === "Target Collaboration Ratio") {
      if (!(space.composition && space.composition >= 0)) {
        missingCollaborationData = true
      }
    }
    
    // ATTRIBUTE STUFF
    // Adding in ATTRIBUTE logic
    if (space.attributes && space.attributes.length > 0) {
      if (!scenarioHasAttributes) {
        scenarioHasAttributes = true;
      }
      space.attributes.forEach(currentAttribute => {
        // Use an object map instead of a list for easier look-ups
        if (!attributes[currentAttribute.category]) {
          attributes[currentAttribute.category] = { totalCost: 0, map: {} };
        }
  
        const attributeKey = currentAttribute._id.toString();
        const existingAttribute = attributes[currentAttribute.category].map[attributeKey];
  
        if (existingAttribute) {
          // Update existing attribute
          existingAttribute.qty += currentAttribute.qty * space.finalQty; // Adjust qty based on space.finalQty
          existingAttribute.associatedSpaces.push({name: space.fullName, id: space._id, qty: currentAttribute.qty * space.finalQty});
        } else {
          // Create a new attribute entry
          attributes[currentAttribute.category].map[attributeKey] = {
            name: currentAttribute.name,
            qty: currentAttribute.qty * space.finalQty,
            price: currentAttribute.price,
            link: currentAttribute.link,
            notes: currentAttribute.notes,
            category: currentAttribute.category,
            id: attributeKey,
            associatedSpaces: [{name: space.fullName, id: space._id, qty: currentAttribute.qty * space.finalQty}]
          };
        }
      });
    }
   
    // Check for any spaces that are department-specific
    if (space.usePrimary && space.usePrimary === true) {
      if (space.primaryAllocation) {
        if (space.primaryAllocation.allocationUnit === "specific departments") {
          if (space.primaryAllocation.specificDepartments) {
            if (space.primaryAllocation.specificDepartments.length === 0) {
              needMoreInfo = true;
              const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
              spacesThatNeedMoreInfo.push(spaceObject);
            }
          } else {
            needMoreInfo = true;
            const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
            spacesThatNeedMoreInfo.push(spaceObject);
          }
        }
      }
    } else {
      if (space.alternativeAllocation) {
        if (space.alternativeAllocation.allocationUnit === "specific departments") {
          if (space.alternativeAllocation.specificDepartments) {
            if (space.alternativeAllocation.specificDepartments.length === 0) {
              needMoreInfo = true;
              const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
              spacesThatNeedMoreInfo.push(spaceObject);
            }
          } else {
            needMoreInfo = true;
            const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
            spacesThatNeedMoreInfo.push(spaceObject);
          }
        }
      }
    }
  })
 
  // Calculate Component Category Totals
  let totalAttributeCost = 0; // Initialize the total cost for all categories

  Object.keys(attributes).forEach(category => {
    const categoryAttributes = attributes[category].map;
    attributes[category].list = Object.values(categoryAttributes); // Convert map to list for easier processing

    attributes[category].totalCost = attributes[category].list.reduce((acc, attribute) => {
      const attributeCost = attribute.price * attribute.qty; // Calculate cost for this attribute
      return acc + attributeCost; // Accumulate the category's total cost
    }, 0);

    totalAttributeCost += attributes[category].totalCost; // Add this category's total cost to the overall total
  });

  // Calc Sharing Population
  const programHelper = programFunctions.organizeSpaces(spacesWithQty);
 
  // Department Summary
  // Using this to organize departments a bit when user uses multiple roles
  // for the same department name
  // let departmentsData = {};

  const departmentsData = departments.grabDepartmentProgramData(scenario.departments, scenario.designAssumptions.individualAllocation)

  let hasEscalations = false;
  let escalationsArray = [];
  turnedOnSpaces.forEach(space => {
    if (space.qty.escalations && space.qty.escalations !== 0) {
      hasEscalations = true;
      escalationsArray.push(space);
    }
  })

  // console.log("****************")
  // console.log("Category Totals:")
  // console.log(scenario.categoryTotals)

  // console.log("****************")
  // console.log("Workstations:")
  // console.log(scenario.workstations)
  // console.log("****************")
  // console.log("Offices:")
  // console.log(scenario.offices)

  // console.log("******")
  // console.log("Workpoints:")
  // console.log(scenario.workpoints)

  // Sort departments alphabetically by name, then by role
  const sortedDepartments = [...scenario.departments].sort((a, b) => {
    const nameCompare = a.name.localeCompare(b.name);
    if (nameCompare !== 0) return nameCompare;
    return (a.role || '').localeCompare(b.role || '');
  });

  res.render("user/scenario/headcount/program", {
    projectId,
    projectName: project.name,
    scenarioId,
    programHelper,
    departments: sortedDepartments,
    categoryTotals: scenario.categoryTotals,
    workstations: scenario.workstations,
    offices: scenario.offices,
    sharingPopulation: scenario.sharingPopulation,
    departmentsData,
    spacesThatNeedMoreInfo,
    needMoreInfo,
    scenarioHasAttributes,
    attributes,
    missingCollaborationData,
    categoryColors: scenario.categoryColors,
    totalAttributeCost,
    reportColor: account.reportColor ? account.reportColor : '',
    logo: account.logo ? account.logo : '',
    workpoints: scenario.workpoints,
    totalWorkpoints: scenario.totalWorkpoints,
    planningPopulation: scenario.planningPopulation,
    scenarioName: scenario.name,
    totalRentable: scenario.totalArea.rentable,
    totalUsable: scenario.totalArea.usable,
    summaryStats: scenario.summaryStats,
    totalArea: scenario.totalArea,
    shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
    shortUsableUnitOfMeasurement: project.shortUsableUnitOfMeasurement,
    shortNetUnitOfMeasurement: project.shortNetUnitOfMeasurement,
    designAssumptions: scenario.designAssumptions,
    financials: scenario.financials,
    currentRentable: project.currentRentable,
    currentNumFloors: project.currentNumFloors,
    currency: project.currency,
    chartHistory: user.chartHistory ? user.chartHistory : [],
    onePagerUnit: account.onePagerUnit,
    hasEscalations,
    escalationsArray,
  });
   
}));

// app.post("/user/projects/:projectId/testFit", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
//   console.log("Hit test fit post route")
//   const { projectId } = req.params;

//   const { testFit } = req.body;

//   const testFitOutput = await testFitController.createTestFitFromScenario(testFit.scenarioId, testFit.name)

//   console.log("Test Fit created:", testFitOutput)

//   res.redirect(`/user/projects/${projectId}/newDesign`)
// }));

app.post("/user/projects/:projectId/testFit", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit test fit post route");
  const { projectId } = req.params;
  const { testFit } = req.body;

  // Create the test fit data structure using your controller
  const testFitData = await testFitController.createTestFitFromScenario(testFit.scenarioId, testFit.name);

  // Create and save the new TestFit document
  const newTestFit = new TestFit(testFitData);
  await newTestFit.save();

  // Update the scenario to include this test fit reference
  await Scenario.findByIdAndUpdate(
    testFit.scenarioId,
    { $push: { testFits: newTestFit._id } },
    { new: true }
  );

  const project = await Project.findById(projectId);
  project.planningPhase = 'Test Fitting';

  await project.save();

  console.log("Test Fit created with ID:", newTestFit._id);

  // Redirect to the test fit tracker page
  res.redirect(`/user/projects/${projectId}/scenarios/${testFit.scenarioId}/testFits/${newTestFit._id}/tracker`);
}));

app.delete("/user/projects/:projectId/testFits/:testFitId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, testFitId } = req.params;

  await TestFit.findByIdAndDelete(testFitId);

  req.flash('success', "Test fit deleted successfully.");
  res.redirect(`/user/projects/${projectId}`);
}));

app.put("/user/projects/:projectId/testFits/:testFitId/updateTestFitName", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { testFitId } = req.params;
  const { newName } = req.body;

  const testFit = await TestFit.findById(testFitId);
  if (!testFit) {
    return res.status(404).json({ error: 'Test fit not found' });
  }
  testFit.name = newName;
  await testFit.save();
  res.json({ success: true, newName });
}));

app.get("/user/projects/:projectId/scenarios/:scenarioId/testFits/:testFitId/tracker", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit test fit tracker");
  
  const { projectId, scenarioId, testFitId } = req.params;

  const project = await Project.findById(projectId);
  if(!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  // Fetch the test fit document
  const testFit = await TestFit.findById(testFitId);
  
  if (!testFit) {
    return res.status(404).json({ error: 'Test fit not found' });
  }

  // Verify the test fit belongs to this scenario
  if (testFit.sourceScenario.toString() !== scenarioId) {
    return res.status(400).json({ error: 'Test fit does not belong to this scenario' });
  }

  // Organize other spaces for display (similar to the old programHelper)
  const organizeOtherSpaces = (otherSpaces) => {
    const organized = {};
    
    otherSpaces.forEach(space => {
      if (!organized[space.category]) {
        organized[space.category] = {
          categoryName: space.category,
          noSubcategory: [],
          subcategories: {}
        };
      }
      
      if (!space.subcategory || space.subcategory === '') {
        organized[space.category].noSubcategory.push(space);
      } else {
        if (!organized[space.category].subcategories[space.subcategory]) {
          organized[space.category].subcategories[space.subcategory] = [];
        }
        organized[space.category].subcategories[space.subcategory].push(space);
      }
    });
    
    return Object.values(organized);
  };

  const programHelper = organizeOtherSpaces(testFit.otherSpaces);

  res.render("user/scenario/testFitTracker", {
    projectId,
    scenarioId,
    testFitId,
    programHelper,
    flow: testFit.sourceSnapshot.flow,
    individualSpaces: testFit.individualSpaces,
    testFitName: testFit.name,
    metrics: testFit.metrics,
    totals: testFit.totals,
    unitOfMeasurement: project.unitOfMeasurement,
    shortGenericUnitOfMeasurement: project.shortGenericUnitOfMeasurement,
    shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
    shortUsableUnitOfMeasurement: project.shortUsableUnitOfMeasurement,
    shortNetUnitOfMeasurement: project.shortNetUnitOfMeasurement,
    favorited: testFit.favorited,
    notes: testFit.description ? testFit.description : '',
    designFactors: testFit.designFactors
  });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/testFits/:testFitId/notes", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { testFitId } = req.params;
  const { description } = req.body;
  
  // Validate description
  if (typeof description !== 'string') {
      throw new ExpressError('Description must be a string', 400);
  }
  
  // Trim and validate length (optional - adjust as needed)
  const trimmedDescription = description.trim();
  if (trimmedDescription.length > 5000) {
      throw new ExpressError('Description cannot exceed 5000 characters', 400);
  }
  
  // Find and update the test fit
  const testFit = await TestFit.findById(testFitId);
  
  if (!testFit) {
      throw new ExpressError('Test fit not found', 404);
  }
  
  // Update the description
  testFit.description = trimmedDescription;
  
  // Save the updated test fit
  await testFit.save();
  
  res.json({
      success: true,
      message: 'Notes saved successfully',
      description: trimmedDescription
  });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/testFits/:testFitId/toggleFinalProgram", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { testFitId, projectId } = req.params;

  // Find and update the test fit
  const testFit = await TestFit.findById(testFitId);
  
  if (!testFit) {
      throw new ExpressError('Test fit not found', 404);
  }

  const project = await Project.findById(projectId)
    .populate({
      path: 'scenarios',
      populate: {
        path: 'testFits',
        model: 'TestFit'
      }
    });
  
  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect("/user/projects");
  }

  const testFits = projects.getTestFits(project)

  for (let i = 0; i < testFits.length; i++) {
    const tf = testFits[i];
    if (tf.favorited && tf._id.toString() !== testFitId) {
      const testFitToUpdate = await TestFit.findById(tf._id);
      testFitToUpdate.favorited = false;
      await testFitToUpdate.save();
    } 
  }

  testFit.favorited = !testFit.favorited;

  if (testFit.favorited) {
    project.planningPhase = 'Finalized';
  } else {
    project.planningPhase = 'Test Fitting';
  }

  await project.save();
  await testFit.save();

  const message = testFit.favorited
    ? 'Test fit successfully set as final program.'
    : 'Test fit successfully removed as final program.';

  res.json({
      success: true,
      favorited: testFit.favorited,
      message: message
  });

}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/testFits/:testFitId/designFactors", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { testFitId } = req.params;
  const { openCirculation, enclosedCirculation, lossFactor } = req.body;

  // Validate input values
  if (typeof openCirculation !== 'number' || openCirculation < 1 || openCirculation > 60) {
    throw new ExpressError('Open circulation must be a number between 1 and 60', 400);
  }

  if (typeof enclosedCirculation !== 'number' || enclosedCirculation < 1 || enclosedCirculation > 60) {
    throw new ExpressError('Enclosed circulation must be a number between 1 and 60', 400);
  }

  if (typeof lossFactor !== 'number' || lossFactor < 0 || lossFactor > 60) {
    throw new ExpressError('Loss factor must be a number between 0 and 60', 400);
  }

  // Update design factors using the controller
  const updatedTestFit = await testFitController.updateDesignFactors(
    testFitId,
    { openCirculation, enclosedCirculation, lossFactor }
  );

  if (!updatedTestFit) {
    throw new ExpressError('Test fit not found', 404);
  }

  // Send success response with updated data
  res.json({
    success: true,
    message: 'Design factors updated and areas recalculated successfully',
    updatedDesignFactors: updatedTestFit.designFactors,
    updatedTotals: updatedTestFit.totals,
    updatedMetrics: updatedTestFit.metrics
  });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/testFits/:testFitId/adjustments", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId, testFitId } = req.params;
  const { individualAdjustments, otherAdjustments } = req.body;

  // Validate request body structure
  if (!individualAdjustments || !Array.isArray(individualAdjustments)) {
    throw new ExpressError('Invalid individual adjustments array', 400);
  }

  if (!otherAdjustments || !Array.isArray(otherAdjustments)) {
    throw new ExpressError('Invalid other adjustments array', 400);
  }

  // Validate individual adjustments structure
  for (let i = 0; i < individualAdjustments.length; i++) {
    const adjustment = individualAdjustments[i];
    if (!adjustment.departmentId || !adjustment.spaceId || !adjustment.spaceType || 
        !adjustment.assignmentType || typeof adjustment.adjustment !== "number" || 
        typeof adjustment.finalQty !== "number") {
      throw new ExpressError(`Invalid individual adjustment at index ${i}: missing required fields`, 400);
    }
    
    if (!['workstation', 'office'].includes(adjustment.spaceType)) {
      throw new ExpressError(`Invalid spaceType at index ${i}: must be 'workstation' or 'office'`, 400);
    }
    
    if (!['assigned', 'shared'].includes(adjustment.assignmentType)) {
      throw new ExpressError(`Invalid assignmentType at index ${i}: must be 'assigned' or 'shared'`, 400);
    }
    
    if (adjustment.finalQty < 0) {
      throw new ExpressError(`Invalid finalQty at index ${i}: cannot be negative`, 400);
    }
  }

  // Validate other adjustments structure
  for (let i = 0; i < otherAdjustments.length; i++) {
    const adjustment = otherAdjustments[i];
    if (!adjustment.spaceId || typeof adjustment.adjustment !== "number" || 
        typeof adjustment.finalQty !== "number") {
      throw new ExpressError(`Invalid other adjustment at index ${i}: missing required fields`, 400);
    }
    
    if (adjustment.finalQty < 0) {
      throw new ExpressError(`Invalid finalQty at index ${i}: cannot be negative`, 400);
    }
  }

  // Apply the adjustments using the testFit controller
  const updatedTestFit = await testFitController.applyTestFitAdjustments(
    testFitId, 
    individualAdjustments, 
    otherAdjustments
  );

  if (!updatedTestFit) {
    throw new ExpressError('Test fit not found', 404);
  }

  // Prepare response data
  const results = {
    individualSpaces: [],
    otherSpaces: []
  };

  // Process individual space results
  individualAdjustments.forEach(adj => {
    results.individualSpaces.push({
      departmentId: adj.departmentId,
      spaceId: adj.spaceId,
      spaceType: adj.spaceType,
      assignmentType: adj.assignmentType,
      adjustment: adj.adjustment,
      finalQty: adj.finalQty
    });
  });

  // Process other space results  
  otherAdjustments.forEach(adj => {
    results.otherSpaces.push({
      spaceId: adj.spaceId,
      adjustment: adj.adjustment,
      finalQty: adj.finalQty
    });
  });

  // Send success response
  res.json({
    success: true,
    message: 'Test fit adjustments applied successfully',
    results: results,
    totalIndividualSpacesUpdated: individualAdjustments.length,
    totalOtherSpacesUpdated: otherAdjustments.length,
    updatedTotals: updatedTestFit.totals,
    updatedMetrics: updatedTestFit.metrics
  });
}));

app.get("/user/projects/:projectId/testFits/:testFitId/retrieveTestFit", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit retrieve test fit route")
  const { projectId, testFitId } = req.params;

  const testFit = await TestFit.findById(testFitId);
  if (!testFit) {
    return res.status(404).json({ error: 'Test fit not found' });
  }

  const project = await Project.findById(projectId);
  if(!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  res.json({ success: true, testFit, shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement, shortUsableUnitOfMeasurement: project.shortUsableUnitOfMeasurement, shortNetUnitOfMeasurement: project.shortNetUnitOfMeasurement, projectId  });
}));

app.get("/user/projects/:projectId/scenarios/:scenarioId/getSeatInfo", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit get seats info")
  
  const { projectId, scenarioId } = req.params;

  const scenario = await Scenario.findById(scenarioId).populate("departments");

  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const seats = {
    assigned: {
      workstations: scenario.summaryStats.workstations.assigned,
      offices: scenario.summaryStats.offices.assigned,
      total: scenario.summaryStats.workstations.assigned + scenario.summaryStats.offices.assigned
    },
    shared: {
      workstations: scenario.summaryStats.workstations.shared,
      offices: scenario.summaryStats.offices.shared,
      total: scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared
    }, 
    totalIndividualSeats: scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all,
    totalCollabSeats: scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats 
  }

  res.json({ success: true, seats: seats });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/saveRentalRate", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit save rental rate server route")
  const { projectId, scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  console.log("Body: ", req.body)
  scenario.financials.rentalRate = req.body.rentalRate;

  await scenario.save()

  res.json({ success: true });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/saveLeaseTerm", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  scenario.financials.leaseTerm = req.body.leaseTerm;

  await scenario.save()

  res.json({ success: true });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/saveCostToBuild", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  scenario.financials.costToBuild = req.body.costToBuild;

  await scenario.save()

  res.json({ success: true });
}))

app.put("/user/projects/:projectId/scenarios/:scenarioId/saveCurrencySymbol", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;

  const project = await Project.findById(projectId);

  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect(`/user/projects/`);
  }

  project.currency = req.body.symbol;

  await project.save()

  res.json({ success: true });
}))

app.put("/user/projects/:projectId/scenarios/:scenarioId/saveTotalCost", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  scenario.financials.totalCost = req.body.totalCost;

  await scenario.save()

  res.json({ success: true });
}))

app.get("/user/projects/:projectId/scenarios/:scenarioId/area/program", isLoggedIn, validateObjectIds, verifyUser, scenarioCheckout, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;
  const project = await Project.findById(projectId);
  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect(`/user/projects`);
  }

  const scenario = await Scenario.findById(scenarioId);
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  if (scenario.designAssumptions.individualAllocation === 'Advanced') {
    const assignedCompositionSpaces = scenario.spaces.filter(s => (s.subcategory === 'Workstation' || s.subcategory === 'Office') && (s.individualComposition.assignedComposition > 0));
    let assignedComposition = 0;

    if (assignedCompositionSpaces.length > 0) {
      assignedCompositionSpaces.forEach(space => {
        console.log("space: ", space.fullName)
        console.log("Composition: ", space.individualComposition.assignedComposition)
        assignedComposition += Number(space.individualComposition.assignedComposition)
      })
    }

    const sharedCompositionSpaces = scenario.spaces.filter(s => (s.subcategory === 'Workstation' || s.subcategory === 'Office') && (s.individualComposition.sharedComposition > 0));
    let sharedComposition = 0;
    
    if (sharedCompositionSpaces.length > 0) {
      sharedCompositionSpaces.forEach(space => {
        console.log("space: ", space.fullName)
        console.log("Composition: ", space.individualComposition.assignedComposition)
        sharedComposition += Number(space.individualComposition.sharedComposition)
      })
    }

    // console.log("Assigned Composition: ", assignedComposition)
    // console.log("Shared Composition: ", sharedComposition)

    if (scenario.defaultSeating.percentAssigned < 100) {
      console.log("Not 100% assigned")
      if (scenario.defaultSeating.percentAssigned > 0) {
        console.log("Not 100% shared either")
        if (assignedComposition !== 100) {
          req.flash('error', "Your seating assumptions are not valid, specifically your assigned composition. Please update in order to view the program.");
          return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/area`);
        }
      }

      if (sharedComposition !== 100) {
        req.flash('error', "Your seating assumptions are not valid, specifically your unassigned composition. Please update in order to view the program.");
        return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/area`);
      }
    } else {
      console.log("100% assigned")
      if (assignedComposition !== 100) {
        req.flash('error', "Your seating assumptions are not valid, specifically your assigned composition. Please update in order to view the program.");
        return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/area`);
      }
    }
  }

  const user = await User.findById(req.user._id).populate("account")
  
  if (!user) {
    return res.json({ status: "error", message: "User not found" });
  }
  
  const account = await Company.findById(user.account._id)

  if (!account) {
    return res.json({ status: "error", message: "Account not found" });
  }

  console.log("Account:")
  console.log(account)


  console.log('Hit get program')
  
  const { spaces } = scenario;
  const turnedOffSpaces = spaces.filter(space => space.onByDefault === false)
  const turnedOnSpaces = spaces.filter(space => space.onByDefault === true)

  const programHelper = area.organizeSpaces(turnedOnSpaces);

  const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
  // console.log("Workstations: ")
  // console.log(workstations)

  // START Stuff for parsing workstation totals now that it's more complicated due to advanced assumptions
  const { combinedWorkstations, combinedOffices } = area.combineWorkstationsAndOffices(workstations, offices);

  console.log("Combined Workstations:")
  console.log(combinedWorkstations)

  console.log("********")

  console.log("Combined Offices:")
  console.log(combinedOffices)

  // END Stuff for parsing workstation totals now that it's more complicated due to advanced assumptions
  
  let missingCollaborationData = false;
  let needMoreInfo = false;
  let spacesThatNeedMoreInfo = [];

  // ATTRIBUTE STUFF
  let scenarioHasAttributes = false;
  let attributes = {};
 
  turnedOnSpaces.forEach(space => {
    // Checking for missing collaboration data
    if (space.category === "Collaboration" && scenario.designAssumptions.collaborationAllocation === "Target Collaboration Ratio") {
      if (!(space.composition && space.composition >= 0)) {
        missingCollaborationData = true
      }
    }
    
    // ATTRIBUTE STUFF
    // Adding in ATTRIBUTE logic
    if (space.attributes && space.attributes.length > 0) {
      if (!scenarioHasAttributes) {
        scenarioHasAttributes = true;
      }
      space.attributes.forEach(currentAttribute => {
        // Use an object map instead of a list for easier look-ups
        if (!attributes[currentAttribute.category]) {
          attributes[currentAttribute.category] = { totalCost: 0, map: {} };
        }
  
        const attributeKey = currentAttribute._id.toString();
        const existingAttribute = attributes[currentAttribute.category].map[attributeKey];
  
        if (existingAttribute) {
          // Update existing attribute
          existingAttribute.qty += currentAttribute.qty * space.finalQty; // Adjust qty based on space.finalQty
          existingAttribute.associatedSpaces.push({name: space.fullName, id: space._id, qty: currentAttribute.qty * space.finalQty});
        } else {
          // Create a new attribute entry
          attributes[currentAttribute.category].map[attributeKey] = {
            name: currentAttribute.name,
            qty: currentAttribute.qty * space.finalQty,
            price: currentAttribute.price,
            link: currentAttribute.link,
            notes: currentAttribute.notes,
            category: currentAttribute.category,
            id: attributeKey,
            associatedSpaces: [{name: space.fullName, id: space._id, qty: currentAttribute.qty * space.finalQty}]
          };
        }
      });
    }
   
    // Check for any spaces that are department-specific
    if (space.usePrimary && space.usePrimary === true) {
      if (space.primaryAllocation) {
        if (space.primaryAllocation.allocationUnit === "specific departments") {
          if (space.primaryAllocation.specificDepartments) {
            if (space.primaryAllocation.specificDepartments.length === 0) {
              needMoreInfo = true;
              const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
              spacesThatNeedMoreInfo.push(spaceObject);
            }
          } else {
            needMoreInfo = true;
            const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
            spacesThatNeedMoreInfo.push(spaceObject);
          }
        }
      }
    } else {
      if (space.alternativeAllocation) {
        if (space.alternativeAllocation.allocationUnit === "specific departments") {
          if (space.alternativeAllocation.specificDepartments) {
            if (space.alternativeAllocation.specificDepartments.length === 0) {
              needMoreInfo = true;
              const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
              spacesThatNeedMoreInfo.push(spaceObject);
            }
          } else {
            needMoreInfo = true;
            const spaceObject = {name: space.fullName, id: space._id, description: space.specialtySpaceDescription};
            spacesThatNeedMoreInfo.push(spaceObject);
          }
        }
      }
    }
  })
 
  // Calculate Component Category Totals
  let totalAttributeCost = 0; // Initialize the total cost for all categories

  Object.keys(attributes).forEach(category => {
    const categoryAttributes = attributes[category].map;
    attributes[category].list = Object.values(categoryAttributes); // Convert map to list for easier processing

    attributes[category].totalCost = attributes[category].list.reduce((acc, attribute) => {
      const attributeCost = attribute.price * attribute.qty; // Calculate cost for this attribute
      return acc + attributeCost; // Accumulate the category's total cost
    }, 0);

    totalAttributeCost += attributes[category].totalCost; // Add this category's total cost to the overall total
  });

  // Collab Objects
  const meetingRoomArray = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed')
  const openCollabArray = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open')

  const meetingRooms = {
    array: meetingRoomArray,
    seatTarget: Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio * scenario.designAssumptions.percentEnclosedCollaboration / 100),
    qty: scenario.summaryStats.meetingRooms.settings,
    seats: scenario.summaryStats.meetingRooms.seats
  }

  const openCollab = {
      array: openCollabArray,
      seatTarget: Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio) - Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio * scenario.designAssumptions.percentEnclosedCollaboration / 100),
      qty: scenario.summaryStats.openCollabs.settings,
      seats: scenario.summaryStats.openCollabs.seats
  }

  // Escalations Modal
  let hasEscalations = false;
  let escalationsArray = [];
  turnedOnSpaces.forEach(space => {
    if (space.qty.escalations && space.qty.escalations !== 0) {
      hasEscalations = true;
      escalationsArray.push(space);
    }
  })

  // console.log("Program Helper")
  // console.log(programHelper)

  res.render("user/scenario/area/program", {
    projectName: project.name,
    shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
    shortUsableUnitOfMeasurement: project.shortUsableUnitOfMeasurement,
    shortNetUnitOfMeasurement: project.shortNetUnitOfMeasurement,
    currency: project.currency ? project.currency : '$',
    currentRentable: project.currentRentable ? project.currentRentable : '',
    currentNumFloors: project.currentNumFloors ? project.currentNumFloors : '',
    numFloors: scenario.designAssumptions.numFloors, 
    projectId,
    scenarioName: scenario.name, 
    totalRentable: scenario.totalArea.rentable,
    totalUsable: scenario.totalArea.usable,
    totalNet: scenario.totalArea.net,
    openCirculation: scenario.designAssumptions.openCirculation,
    enclosedCirculation: scenario.designAssumptions.enclosedCirculation,
    lossFactor: scenario.designAssumptions.lossFactor,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    rentalRate: scenario.financials.rentalRate,
    leaseTerm: scenario.financials.leaseTerm,
    leaseCost: scenario.financials.leaseCost,
    costToBuild: scenario.financials.costToBuild,
    buildOutCost: scenario.financials.buildOutCost,
    dynamicHeadcount: scenario.dynamicHeadcount,
    dynamicArea: scenario.dynamicArea,
    scenarioId, 
    spaces, 
    turnedOnSpaces, 
    turnedOffSpaces, 
    workstations, 
    offices, 
    meetingRooms, 
    openCollab, 
    programHelper,
    categoryTotals: scenario.categoryTotals,
    scenarioHasAttributes,  
    attributes, 
    missingCollaborationData, 
    categoryColors: scenario.categoryColors, 
    totalAttributeCost, 
    combinedWorkstations, 
    combinedOffices,
    reportColor: account.reportColor ? account.reportColor : '',
    logo: account.logo ? account.logo : '',
    workpoints: scenario.workpoints,
    totalWorkpoints: scenario.totalWorkpoints,
    assignedSeats: workstations.assigned.totalQty + offices.assigned.totalQty,
    sharedSeats: workstations.shared.totalQty + offices.shared.totalQty,
    chartHistory: user.chartHistory ? user.chartHistory : [],
    onePagerUnit: account.onePagerUnit,
    hasEscalations,
    escalationsArray,  
  });
}));

// Seat Allocation for Headcount Route BY DEPARTMENT
app.get("/user/projects/:projectId/scenarios/:scenarioId/headcount/seatsByGroup", isLoggedIn, validateObjectIds, verifyUser, scenarioCheckout, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;
  
  const project = await Project.findById(projectId);
  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect(`/user/projects`);
  }

  const scenario = await Scenario.findById(scenarioId).populate("departments");
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const { spaces, departments } = scenario;

  const workstations = spaces.filter(space => space.category === "Individual" && space.subcategory === "Workstation")
  const offices = spaces.filter(space => space.category === "Individual" && space.subcategory === "Office")

  res.render("user/scenario/headcount/seatsByGroup", {
    project,
    projectId,
    scenarioId,
    scenario,
    spaces,
    departments,
    workstations,
    offices
  });
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/updateCategoryColor", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  try {
    const { scenarioId } = req.params;
    const { category, color } = req.body;

    const scenario = await Scenario.findById(scenarioId);

    if (!scenario) {
      return res.status(404).json({ success: false, message: "Scenario not found" });
    }

    // Initialize categoryColors if it doesn't exist
    if (!Array.isArray(scenario.categoryColors)) {
      scenario.categoryColors = [];
    }

    console.log("Category Colors Pre Update")
    console.log(scenario.categoryColors)

    // Add or update the current category and color
    const colorCategoryIndex = scenario.categoryColors.findIndex(c => c.category === category);

    if (colorCategoryIndex > -1) {
      scenario.categoryColors[colorCategoryIndex].color = color;
    } else {
      scenario.categoryColors.push({ category, color });
    }

    // Clean up duplicate entries, keeping only the latest for each category
    const uniqueCategoryColors = scenario.categoryColors.reduce((acc, current) => {
      const existingIndex = acc.findIndex(item => item.category === current.category);
      if (existingIndex > -1) {
        acc[existingIndex] = current; // Overwrite with the latest color
      } else {
        acc.push(current);
      }
      return acc;
    }, []);

    // Update scenario.categoryColors with the cleaned-up array
    scenario.categoryColors = uniqueCategoryColors;

    // Save the updated scenario
    await scenario.save();

    res.json({ success: true, message: "Category color updated", categoryColors: scenario.categoryColors });
  } catch (error) {
    console.error("Error updating category color:", error);
    res.status(500).json({ success: false, message: "Error updating category color" });
  }
}));

// For async filling the table form jumping between useDefautl
// New GET route to fetch details of a single department
app.get("/user/projects/:projectId/scenarios/:scenarioId/departments/:departmentId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, departmentId } = req.params;
  const scenario = await Scenario.findById(scenarioId).populate({
    path: 'departments',
    match: { _id: departmentId }
  });

  const department = scenario.departments[0];
  if (!department) {
    return res.status(404).json({ message: "Department not found" });
  }

  res.json(department);
}));

app.get("/api/scenarios/:scenarioId/departments/:departmentId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, departmentId } = req.params;

  const scenario = await Scenario.findById(scenarioId).populate("departments");
  const department = scenario.departments.find(dept => dept._id.toString() === departmentId)
  
  const {
    dsr,
    percentAssigned,
    assignedPercentEnclosed,
    sharedPercentEnclosed,
    defaultWorkstation,
    defaultOffice,
    useDefault
  } = department.individualWorkSeating;

  res.json({
    dsr: dsr,
    percentAssigned: percentAssigned,
    assignedPercentEnclosed: assignedPercentEnclosed,
    sharedPercentEnclosed: sharedPercentEnclosed,
    defaultWorkstation: defaultWorkstation,
    defaultOffice: defaultOffice,
    useDefault: useDefault
  })
}));

// Update departments for seat allocation
app.put("/user/projects/:projectId/scenarios/:scenarioId/departments/:departmentId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("***********")
  console.log("HIT UPDATE DEPARTMENT ROUTE")
  const { scenarioId, departmentId } = req.params;
  let { fieldName, fieldValue } = req.body;

  let scenario = await Scenario.findById(scenarioId).populate("departments");
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  const defaultSeating = scenario.defaultSeating;

  const {
    dsr,
    percentAssigned,
    assignedPercentEnclosed,
    sharedPercentEnclosed,
    defaultWorkstation,
    defaultOffice,
  } = defaultSeating;


  const department = scenario.departments.find(dept => dept._id.toString() === departmentId);
  if (!department) {
    return res.status(404).send("Department not found");
  }

  if (fieldName === "defaultWorkstation") {
    const defaultWorkstation = scenario.spaces.id(fieldValue);
    if (!defaultWorkstation) {
      return res.status(404).send("Default workstation not found.");
    }
    department.individualWorkSeating.defaultWorkstation = defaultWorkstation;
  }

  if (fieldName === "defaultOffice") {
    const defaultOffice = scenario.spaces.id(fieldValue);
    if (!defaultOffice) {
      return res.status(404).send("Default office not found.");
    }
    department.individualWorkSeating.defaultOffice = defaultOffice;
  }

  if (fieldName === "planningHeadcount") {
    department.plusMinus = fieldValue - department.currentHeadcount
    department.growth.typeOfGrowth = "Manual"
    department.growth.growthRate = fieldValue - department.currentHeadcount
  }

  if (fieldName === "individualWorkSeating[useDefault]") {
    if (fieldValue === "on") {
      fieldValue = true;
      department.individualWorkSeating.dsr = dsr;
      department.individualWorkSeating.percentAssigned = percentAssigned;
      (department.individualWorkSeating.assignedPercentEnclosed = assignedPercentEnclosed),
      (department.individualWorkSeating.sharedPercentEnclosed = sharedPercentEnclosed),
      (department.individualWorkSeating.defaultWorkstation = defaultWorkstation),
      (department.individualWorkSeating.defaultOffice = defaultOffice);
    } else {
      fieldValue = false;
    }
  }

  // Convert fieldValue to a number if it's not one of the specific string fields
  let value = (fieldName !== 'defaultWorkstation' && fieldName !== 'defaultOffice' && fieldName !== 'individualWorkSeating[useDefault]') 
              ? Number(fieldValue) 
              : fieldValue;

  // Check if fieldName contains a nested field
  if (fieldName.includes('[')) {
    const fieldParts = fieldName.replace(/\]/g, '').split('[');
    if (fieldParts.length == 2) {
      department[fieldParts[0]][fieldParts[1]] = value;
    }
  } else if (fieldName !== 'defaultWorkstation' && fieldName !== 'defaultOffice') {
    department[fieldName] = value;
  }

  console.log(fieldName)
  console.log(fieldValue)

  if (fieldName !== "individualWorkSeating[useDefault]" && fieldName !== "planningHeadcount") {
    console.log("NOT USE DEFAULT")
    department.individualWorkSeating.useDefault = false;
  }
  
  await department.save();
  await scenario.save();
  
  await calculator.calcProgramFromSeats(scenarioId);

  // scenario = await Scenario.findById(scenarioId).populate("departments");
  res.json({ success: true });

}));

app.get("/api/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, spaceId } = req.params;
  const scenario = await Scenario.findById(scenarioId);
  const space = scenario.spaces.id(spaceId);
  const { category } = space

  const categorySpaces = scenario.spaces.filter(space => {
    return space.category === category && space.onByDefault === true;
  })

  let categoryTotal = 0
  categorySpaces.forEach(space => {
    categoryTotal += space.rentableArea;
  })

  res.json({
    space: space,
    categoryTotal: categoryTotal
  }); // This will return the space object in JSON format
}));

// AREA
app.get("/user/projects/:projectId/scenarios/:scenarioId/area", isLoggedIn, validateObjectIds, verifyUser, scenarioCheckout, catchAsync(async (req, res) => {
  // console.log("*****************")
  // console.log("*****************")
  // console.log("*****************")
  // console.log("*****************")
  // console.log("HIT GET REQUEST - AREA ASSUMPTIONS")
  // console.log("*****************")
  const { projectId, scenarioId } = req.params;
  
  const project = await Project.findById(projectId);
  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect(`/user/projects`);
  }

  const scenario = await Scenario.findById(scenarioId);
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }
  
  const { spaces } = scenario;

  const turnedOffSpaces = spaces.filter(space => space.onByDefault === false)
  const turnedOnSpaces = spaces.filter(space => space.onByDefault === true)

  const uniqueCategories = Array.from(new Set(spaces.map(space => space.category)));

  const categoriesWithAllOff = uniqueCategories.filter(category => 
  spaces
      .filter(space => space.category === category)
      .every(space => space.onByDefault === false)
  );

  const meetingRoomArray = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed')
  const openCollabArray = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open')

  const meetingRooms = {
    array: meetingRoomArray,
    seatTarget: Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio * scenario.designAssumptions.percentEnclosedCollaboration / 100),
    qty: scenario.summaryStats.meetingRooms.settings,
    seats: scenario.summaryStats.meetingRooms.seats
  }

  const openCollab = {
      array: openCollabArray,
      seatTarget: Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio) - Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio * scenario.designAssumptions.percentEnclosedCollaboration / 100),
      qty: scenario.summaryStats.openCollabs.settings,
      seats: scenario.summaryStats.openCollabs.seats
  }

  let usingSpecialtyAllocation = false
  let specialtyAllocationSpaces = []

  // Check that there are no spaces with specific departments turned on
  turnedOnSpaces.forEach(space => {
    if (space.usePrimary) {
      if (space.primaryAllocation) {
        if (space.primaryAllocation.allocationUnit === "specific departments") {
          usingSpecialtyAllocation = true;
          specialtyAllocationSpaces.push(space)
        }
      }
    } else {
      if (space.alternativeAllocation) {
        if (space.alternativeAllocation.allocationUnit === "specific departments") {
          usingSpecialtyAllocation = true;
          specialtyAllocationSpaces.push(space)
        }
      }
    }
  })

  const programHelper = area.organizeSpaces(turnedOnSpaces);

  // Grab Workpoint Info
  const workpointCategories = []

  let hasWorkpoints = true
  
  if (!scenario.workpoints) {
    scenario.workpoints = new Map();
    hasWorkpoints = false
  }

  if (hasWorkpoints) {
    scenario.spaces.forEach(space => {
      let efficiency = 100;
      let workpointCoverageIndex = 20;
      let useCoverage = true;
      if (space.onByDefault && space.seats) {
        if (space.seats > 0) {
          if (!workpointCategories.some(category => category.name === space.category)) {
            console.log("Category not yet in categories array")
            if (scenario.workpoints.has(space.category)) {
              efficiency = scenario.workpoints.get(space.category).efficiency 
              workpointCoverageIndex = scenario.workpoints.get(space.category).workpointCoverageIndex,
              useCoverage = scenario.workpoints.get(space.category).useCoverage 
            }
  
            if (space.allocationMethod === "Advanced") {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
            } else {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
            }
          } else {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
            } else {
              workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
            }
          }
        } 
      }
    })
  } else {
    scenario.spaces.forEach(space => {
      let efficiency = 100;
      let workpointCoverageIndex = 20;
      let useCoverage = true;
      if (space.onByDefault && space.seats) {
        if (space.seats > 0) {
          if (!workpointCategories.some(category => category.name === space.category)) {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
            } else {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
            }
          } else {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
            } else {
              workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
            }
          }
        }
      }
    })
  }


  // console.log("Workpoint Categories:")
  // console.log(workpointCategories)

  // console.log("Category Order:")
  // console.log(scenario.categoryOrder)

  res.render("user/scenario/area/assumptions", {
    projectName: project.name, 
    unitOfMeasurement: project.unitOfMeasurement,
    shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
    projectId, 
    scenarioName: scenario.name,
    areaPerFloor: scenario.designAssumptions.unitOfMeasurement === "Square Feet" ? 25000 : 2300,
    numFloors: scenario.designAssumptions.numFloors,
    dynamicArea: scenario.dynamicArea,
    targetArea: scenario.targetArea.area,
    dynamicHeadcount: scenario.dynamicHeadcount,
    individualAllocation: scenario.designAssumptions.individualAllocation,
    defaultWorkstationId: scenario.defaultSeating.defaultWorkstation._id.toString(),
    defaultOfficeId: scenario.defaultSeating.defaultOffice._id.toString(),
    percentAssigned: scenario.defaultSeating.percentAssigned,
    dsr: scenario.defaultSeating.dsr,
    assignedPercentEnclosed: scenario.defaultSeating.assignedPercentEnclosed,
    sharedPercentEnclosed: scenario.defaultSeating.sharedPercentEnclosed,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    percentEnclosedCollaboration: scenario.designAssumptions.percentEnclosedCollaboration,
    targetCollaborationRatio: scenario.designAssumptions.targetCollaborationRatio ? scenario.designAssumptions.targetCollaborationRatio : .8,
    openCirculation: scenario.designAssumptions.openCirculation,
    enclosedCirculation: scenario.designAssumptions.enclosedCirculation,
    lossFactor: scenario.designAssumptions.lossFactor,
    categoryTotals: scenario.categoryTotals, 
    categoryColors: scenario.categoryColors, 
    categoryOrder: scenario.categoryOrder, 
    scenarioId,
    spaces,
    turnedOffSpaces,
    totalIndividualSeats: scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all,
    assignedIndividualSeats: scenario.summaryStats.workstations.assigned + scenario.summaryStats.offices.assigned,
    sharedIndividualSeats: scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared,
    totalCollabSeats: scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats,
    meetingRooms, 
    openCollab,
    categoriesWithAllOff, 
    usingSpecialtyAllocation, 
    specialtyAllocationSpaces, 
    programHelper,
    workpointCategories,
    percentAssigned: scenario.defaultSeating.percentAssigned,
    planningMethodology: scenario.designAssumptions.planningMethodology,
    planningShowUpRate: scenario.designAssumptions.planningShowUpRate
  });
}));

// 2.9.24 AJAX GET FOR AREA ASSUMPTIONS
app.get("/api/user/projects/:projectId/scenarios/:scenarioId/area", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;

  const project = await Project.findById(projectId);
  if(!project) {
    return res.status(404).json({ error: "Cannot find that scenario" });
  }

  const scenario = await Scenario.findById(scenarioId);
  if(!scenario) {
    return res.status(404).json({ error: "Cannot find that scenario" });
  }

  const turnedOnSpaces = scenario.spaces.filter(space => space.onByDefault === true);

  // Collab Objects
  const meetingRoomArray = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed')
  const openCollabArray = turnedOnSpaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open')

  const meetingRooms = {
    array: meetingRoomArray,
    seatTarget: Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio * scenario.designAssumptions.percentEnclosedCollaboration / 100),
    qty: scenario.summaryStats.meetingRooms.settings,
    seats: scenario.summaryStats.meetingRooms.seats
  }

  const openCollab = {
      array: openCollabArray,
      seatTarget: Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio) - Math.round((scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * scenario.designAssumptions.targetCollaborationRatio * scenario.designAssumptions.percentEnclosedCollaboration / 100),
      qty: scenario.summaryStats.openCollabs.settings,
      seats: scenario.summaryStats.openCollabs.seats
  }

  // Construct a JSON response with just the needed data
  res.json({
    dynamicArea: scenario.dynamicArea,
    dynamicHeadcount: scenario.dynamicHeadcount,
    totalSeats: scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all,
    sharedSeats: scenario.summaryStats.workstations.shared + scenario.summaryStats.offices.shared,
    unitOfMeasurement: project.unitOfMeasurement,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    meetingRooms: meetingRooms,
    openCollab: openCollab,
    spaces: scenario.spaces
  });
}));

// AJAX GET FOR HEADCOUNT
app.get("/api/user/projects/:projectId/scenarios/:scenarioId/headcount", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit AJAX GET FOR HEadcount")  
  
  const { projectId, scenarioId } = req.params;
    
  const scenario = await Scenario.findById(scenarioId).populate("departments");
  
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const { spaces } = scenario;

  // await spaceFunctions.getInitialQty(spaces, scenario);
  
  let spacesWithQty;
  if (scenario.designAssumptions.collaborationAllocation === "Target Collaboration Ratio") {
    spacesWithQty = spaces.filter((space) => {
      return (space.category === "Collaboration" && space.onByDefault === true);
    });
  } else {
    spacesWithQty = spaces.filter((space) => {
      return space.finalQty > 0;
    });
  }

  const meetingRooms = spacesWithQty.filter(space => {
    return space.category === "Collaboration" && space.openEnclosed === "Enclosed"
  })

  const openCollab = spacesWithQty.filter(space => {
    return space.category === "Collaboration" && space.openEnclosed === "Open"
  })

  const spacesNoQty = spaces.filter((space) => {
    return space.onByDefault === false;
  })

  console.log("End get headcount program info")

  res.json({
    spacesWithQty: spacesWithQty,
    spacesNoQty,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    meetingRooms: meetingRooms,
    meetingRoomTarget: scenario.collaborationInfo.meetingRooms.targeting,
    openCollab: openCollab,
    openCollabTarget: scenario.collaborationInfo.openCollaboration.targeting,
    categoryTotals: scenario.categoryTotals,
    meetingRoomSeatsTarget: scenario.collaborationInfo.meetingRooms.targeting,
    openCollabSeatsTarget: scenario.collaborationInfo.openCollaboration.targeting
    // spaces: scenario.spaces
  });
}));

// Ajax get for collaboration category only (for when switching between allocation ratio and target collaboration ratio)
app.get("/api/user/projects/:projectId/scenarios/:scenarioId/retrieveCollab", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit retrieve collab")
  const { scenarioId, projectId } = req.params;
    
  const scenario = await Scenario.findById(scenarioId).populate("departments");
  
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const categorySpaces = scenario.spaces.filter(space => {
    return space.category === 'Collaboration' && space.onByDefault === true
  })

  let categoryTotal = 0;
  let output = {};
  categorySpaces.forEach(space => {
    categoryTotal += space.rentableArea
    if (!space.subcategory) {
      if (!output.noSubcategory) {
        output.noSubcategory = []
      }
      output.noSubcategory.push(space)
    } else {
      if (!output[space.subcategory]) {
        output[space.subcategory] = []
      }
      output[space.subcategory].push(space)
    }
  })

  const numMeetingRoomsOn =  scenario.spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Enclosed" && space.onByDefault === true).length
  const numOpenCollabsOn =  scenario.spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Open" && space.onByDefault === true).length

  res.json({
    category: "Collaboration",
    spacesInCategory: categorySpaces.length,
    spaces: output,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    numMeetingRoomsOn: numMeetingRoomsOn,
    numOpenCollabsOn: numOpenCollabsOn,
    categoryTotal: categoryTotal,
    meetingRoomSeatsTarget: scenario.collaborationInfo.meetingRooms.targeting,
    openCollabSeatsTarget: scenario.collaborationInfo.openCollaboration.targeting
  })
  
}));

// Ajax GET Category Spaces
app.get("/api/user/projects/:projectId/scenarios/:scenarioId/categorySpaces/:spaceId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit get category spaces")
  const { scenarioId, spaceId } = req.params;
    
  const scenario = await Scenario.findById(scenarioId).populate("departments");
  
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const space = scenario.spaces.id(spaceId);
  const subcategory = space.subcategory ? space.subcategory : 'noSubcategory'
  const { category } = space

  const categorySpaces = scenario.spaces.filter(space => {
    return space.category === category && space.onByDefault === true
  })

  const turnedOffSpaces = scenario.spaces.filter(space => {
    return space.category === category && space.onByDefault === false
  })

  let categoryTotal = 0;
  let output = {};
  categorySpaces.forEach(space => {
    categoryTotal += space.rentableArea
    if (!space.subcategory) {
      if (!output.noSubcategory) {
        output.noSubcategory = []
      }
      output.noSubcategory.push(space)
    } else {
      if (!output[space.subcategory]) {
        output[space.subcategory] = []
      }
      output[space.subcategory].push(space)
    }
  })

  const numMeetingRoomsOn =  scenario.spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Enclosed" && space.onByDefault === true).length
  const numOpenCollabsOn =  scenario.spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Open" && space.onByDefault === true).length

  res.json({
    category: category,
    subcategory: subcategory,
    spacesInCategory: categorySpaces.length,
    space: space,
    spaces: output,
    turnedOffSpaces: turnedOffSpaces,
    allOff: categoryTotal === 0,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    numMeetingRoomsOn: numMeetingRoomsOn,
    numOpenCollabsOn: numOpenCollabsOn,
    categoryTotal: categoryTotal
  })
  
}))

app.get("/api/user/projects/:projectId/scenarios/:scenarioId/categorySpacesSpecial/:spaceId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, spaceId, projectId } = req.params;
    
  const scenario = await Scenario.findById(scenarioId).populate("departments");
  
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const space = scenario.spaces.id(spaceId);
  
  const categorySpaces = scenario.spaces.filter(s => {
    return s.category === space.category && s.onByDefault === true
  })

  // console.log("**************")
  // console.log("**************")
  // console.log("**************")
  // console.log("**************")
  // console.log("**************")
  // console.log("**************")
  // console.log("**************")
  // console.log("Category Spaces:")
  // console.log(categorySpaces)

  // await spaceFunctions.getInitialQty(categorySpaces, scenario)
  // await programFunctions.calcAreas(scenario.spaces, scenario, scenario.departments)

  // console.log("Done with async functions")

  let categoryTotal = 0;
  let output = {};
  categorySpaces.forEach(space => {
    categoryTotal += space.rentableArea
    if (!space.subcategory) {
      if (!output.noSubcategory) {
        output.noSubcategory = []
      }
      output.noSubcategory.push(space)
    } else {
      if (!output[space.subcategory]) {
        output[space.subcategory] = []
      }
      output[space.subcategory].push(space)
    }
  })

  console.log("Category Total: ", categoryTotal)

  const numMeetingRoomsOn =  scenario.spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Enclosed" && space.onByDefault === true).length
  const numOpenCollabsOn =  scenario.spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Open" && space.onByDefault === true).length

  res.json({
    category: space.category,
    spacesInCategory: categorySpaces.length,
    space: space,
    spaces: output,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    numMeetingRoomsOn: numMeetingRoomsOn,
    numOpenCollabsOn: numOpenCollabsOn,
    categoryTotal: categoryTotal
  })
  
}));

// ASSUMPTIONS
app.get("/user/assumptions/default/:unit", isLoggedIn, isActive, validateObjectIds, catchAsync(async (req, res) => {
  // console.log("Hit default assumptions")
  const { unit } = req.params;
  const userId = req.user._id; 

  let unitOfMeasurement;

  if (unit === "squareFeet") {
    unitOfMeasurement = 'Square Feet';
  } else if (unit === "squareMeters") {
    unitOfMeasurement = 'Square Meters';
  }

  // New stuff

  const user = await User.findById(userId).populate("account")
  // Get account via account id and populate scenarios WITHIN assumptions project
  const account = await Company.findById(user.account._id).populate({
                                                            path: 'assumptions',
                                                            populate: {
                                                              path: 'scenarios'
                                                            }
                                                          });
  // Package assumptions (scenarios) in allAssumptions 
  const allAssumptions = account.assumptions.scenarios
 
  const presets = allAssumptions.filter(assumption => assumption.master === false && assumption.designAssumptions.unitOfMeasurement === unitOfMeasurement)
  const masterScenario = allAssumptions.find(assumption => assumption.master === true && assumption.designAssumptions.unitOfMeasurement === unitOfMeasurement)

  // End new Stuff

  if (!masterScenario) {
    throw new Error('No default scenario found for the given unit of measurement.');
  }

  const scenarioId = masterScenario._id;
  const highlightSpace = req.query.highlightSpace;

  const spaces = masterScenario.spaces;

  // Attribute Stuff
  let scenarioHasAttributes = masterScenario.attributes && masterScenario.attributes.length > 0;
  let attributes = {};

  // Create Attributes Object
  if (masterScenario.attributes && masterScenario.attributes.length > 0) {
    masterScenario.attributes.forEach(currentAttribute => {
      // console.log("Current Attribute: ", currentAttribute)
      if (! Object.keys(attributes).includes(currentAttribute.category)) {
        attributes[currentAttribute.category] = [];
      } 
      attributes[currentAttribute.category].push(currentAttribute);
      attributes[currentAttribute.category][attributes[currentAttribute.category].length - 1].associatedSpaces = []
    })
  }

  const turnedOnSpaces = spaces.filter((space) => {
    return (space.onByDefault === true);
  });

  const turnedOffSpaces = spaces.filter((space) => {
    return (space.onByDefault === false);
  });

  const meetingRooms = spaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed' && space.onByDefault === true);
  const openCollab = spaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open' && space.onByDefault === true);

  const numWorkstationsOn = spaces.filter(space => space.category === "Individual" && space.subcategory === "Workstation" && space.onByDefault === true).length
  const numOfficesOn =  spaces.filter(space => space.category === "Individual" && space.subcategory === "Office" && space.onByDefault === true).length
  const numMeetingRoomsOn =  spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Enclosed" && space.onByDefault === true).length
  const numOpenCollabsOn =  spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Open" && space.onByDefault === true).length

  const programHelper = programFunctions.organizeSpaces(spaces);

  // Grab Workpoint Info
  const workpointCategories = []

  let hasWorkpoints = true
  
  if (!masterScenario.workpoints) {
    masterScenario.workpoints = new Map();
    hasWorkpoints = false
  }

  if (hasWorkpoints) {
    masterScenario.spaces.forEach(space => {
      let efficiency = 100;
      let workpointCoverageIndex = 20;
      let useCoverage = true;
      if (space.onByDefault && space.seats) {
        if (space.seats > 0) {
          if (!workpointCategories.some(category => category.name === space.category)) {
            console.log("Category not yet in categories array")
            if (masterScenario.workpoints.has(space.category)) {
              efficiency = masterScenario.workpoints.get(space.category).efficiency 
              workpointCoverageIndex = masterScenario.workpoints.get(space.category).workpointCoverageIndex,
              useCoverage = masterScenario.workpoints.get(space.category).useCoverage 
            }
  
            if (space.allocationMethod === "Advanced") {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
            } else {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
            }
          } else {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
            } else {
              workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
            }
          }
        } 
      }
    })
  } else {
    masterScenario.spaces.forEach(space => {
      let efficiency = 100;
      let workpointCoverageIndex = 20;
      let useCoverage = true;
      if (space.onByDefault && space.seats) {
        if (space.seats > 0) {
          if (!workpointCategories.some(category => category.name === space.category)) {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
            } else {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
            }
          } else {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
            } else {
              workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
            }
          }
        }
      }
    })
  }

  // Calculate totals for open collaboration spaces
  let missingOpenCollabData = false;
  let openCollabCompositionTotal = 0;

  for(let i = 0; i < openCollab.length; i++) {
    if (!(openCollab[i].composition && openCollab[i].composition >= 0)) {
      missingOpenCollabData = true;
    } else {
      const c = openCollab[i].composition;
      openCollabCompositionTotal += c;
    }
  }

  // Calculate totals for meeting rooms
  let missingMeetingRoomData = false;
  let meetingRoomCompositionTotal = 0;

  for(let i = 0; i < meetingRooms.length; i++) {
    if (!(meetingRooms[i].composition && meetingRooms[i].composition >= 0)) {
      missingMeetingRoomData = true;
    } else {
      const c = meetingRooms[i].composition;
      meetingRoomCompositionTotal += c;
    }
  }

  // console.log("categories")
  // console.log(workpoingCategories)


  // console.log("Category Order: ")
  // console.log(masterScenario.categoryOrder)

  // console.log("programHelper:")
  // console.log(programHelper)

  // console.log(masterScenario.categoryOrder)

  // const isAdminAccessingInterviewPreset = false;

  // Render the assumptions EJS template and pass the spaces, project, and scenario to it
  res.render("user/assumptions", {
    spaces,
    project: account.assumptions,
    scenario: masterScenario,
    highlightSpace,
    presets,
    projectId: account.assumptions._id,
    scenarioId,
    meetingRooms,
    openCollab,
    numWorkstationsOn,
    numOfficesOn,
    numMeetingRoomsOn,
    numOpenCollabsOn,
    programHelper,
    turnedOnSpaces,
    turnedOffSpaces,
    scenarioHasAttributes,
    attributes,
    categoryColors: masterScenario.categoryColors,
    categoryOrder: masterScenario.categoryOrder,
    isDefault: true,
    openCirculation: masterScenario.designAssumptions.openCirculation, 
    enclosedCirculation: masterScenario.designAssumptions.enclosedCirculation, 
    lossFactor: masterScenario.designAssumptions.lossFactor,
    dsr: masterScenario.defaultSeating.dsr,
    percentAssigned: masterScenario.defaultSeating.percentAssigned,
    targetCollaborationRatio: masterScenario.designAssumptions.targetCollaborationRatio,
    percentEnclosedCollaboration: masterScenario.designAssumptions.percentEnclosedCollaboration,
    workpointCategories,
    planningMethodology: masterScenario.designAssumptions.planningMethodology,
    planningShowUpRate: masterScenario.designAssumptions.planningShowUpRate,
    collaborationAllocation: masterScenario.designAssumptions.collaborationAllocation,
    missingMeetingRoomData,
    meetingRoomCompositionTotal,
    missingOpenCollabData,
    openCollabCompositionTotal,
    isAdminAccessingInterviewPreset: false
  });
}));

app.put("/user/scenarios/:scenarioId/updateCategoryOrder", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit update category order")
  const {scenarioId} = req.params;
  const { newOrder } = req.body;

  console.log("hit update category order")
  
  const scenario = await Scenario.findById(scenarioId); // Ensure you have a way to identify the correct scenario.
  
  if (!scenario) {
      return res.status(404).send({ message: 'Scenario not found' });
  }

  console.log("New Order")
  console.log(newOrder)

  scenario.categoryOrder = newOrder; // Adjust this line based on how your model defines category order.
  
  // Category Order Stuff - Make sure the spaces array is ordered with latest order
  if (!(scenario.categoryOrder && scenario.categoryOrder.length > 0)) {
    scenario.categoryOrder = []
    // If there isn't a defined order, initialize the categoryOrder in the order of how spaces appear in spaces array
    let categories = [];
    let counter = 0;
    scenario.spaces.forEach(s => {
      if (!categories.includes(s.category)) {
        categories.push(s.category);
        scenario.categoryOrder.push({category: s.category, order: counter});
        counter += 1;
      }
    })
    await scenario.save();
  } else {
    // console.log("We have categoryOrder object:")
  }

  // Step 1: Create a category to order mapping
  const categoryOrderMap = scenario.categoryOrder.reduce((acc, curr) => {
    acc[curr.category] = curr.order;
    return acc;
  }, {});

  // Step 2: Sort the spaces based on the category order
  const orderedSpaces = scenario.spaces.sort((a, b) => {
    const categoryA = a.category.replace(/\s+/g, '-'); 
    const categoryB = b.category.replace(/\s+/g, '-'); 
    // Retrieve the order for each category from the mapping
    const orderA = categoryOrderMap[categoryA];
    const orderB = categoryOrderMap[categoryB];

    // Compare the order numbers
    return orderA - orderB;
  });

  scenario.spaces = orderedSpaces;
    
  await scenario.save();

  res.json({success: true})
}));

// ASSUMPTIONS
app.get("/user/assumptions/:scenarioId/ajax", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
    const highlightSpace = req.query.highlightSpace;
    const { scenarioId } = req.params;
    // Fetch the default project
    const scenario = await Scenario.findById(scenarioId)
    const userId = req.user._id;
    
    // Fetch the default project
    const defaultProject = await Project.findOne({ master: true, users: userId }).populate("scenarios");
    const projectId = defaultProject._id;

    if (!defaultProject) {
      return res.status(404).send("No default project found.");
    }

    // Return the necessary data as JSON
    res.json({
      spaces: scenario.spaces,
      project: defaultProject,
      scenario: scenario
      
      // Add any other data needed for the client-side update
    });
}));

// Save Assumptions Presets NOT SPACES... that's seperate
app.put("/user/updateAssumptions/:scenarioId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if(!req.body.defaultWorkstation) throw new ExpressError('Invalid default workstation', 400);    
  if(!req.body.defaultOffice) throw new ExpressError('Invalid default office', 400);    
  if(!req.body.scenario) throw new ExpressError('Invalid scenario', 400);      
  
  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId)
  const unitOfMeasurement = scenario.designAssumptions.unitOfMeasurement;

  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    console.log("ASYNC PUT ASYNC ASYNC")
  }

  console.log("Scenario Body:")
  console.log(req.body.scenario)
  
  // Extract and structure the data from req.body into the expected format
  const {
    defaultWorkstation,
    defaultOffice
  } = req.body;

  
  if (!req.body.scenario.designAssumptions) {
    req.body.scenario.designAssumptions = {};
  }

  if (req.body.scenario.designAssumptions.collaborationAllocation === "Allocation Ratio") {
    req.body.scenario.designAssumptions.planningMethodology = "Standard"
  } else {
    req.body.scenario.designAssumptions.planningMethodology = scenario.designAssumptions.planningMethodology
  }

  req.body.scenario.designAssumptions.unitOfMeasurement = scenario.designAssumptions.unitOfMeasurement;
  
  // Ensure numFloors is set
  if (req.body.scenario.designAssumptions.numFloors === undefined) {
    req.body.scenario.designAssumptions.numFloors = 1;
  }

  // Update the properties of the space
  Object.assign(scenario, req.body.scenario);

  // Set default workstation and office
  if (defaultWorkstation) {
    const defaultWorkstationObj = scenario.spaces.id(defaultWorkstation);
    if (!defaultWorkstationObj) {
      return res.status(404).send("Default workstation not found.");
    }
    scenario.defaultSeating.defaultWorkstation = defaultWorkstationObj;
  }

  if (defaultOffice) {
    const defaultOfficeObj = scenario.spaces.id(defaultOffice);
    if (!defaultOfficeObj) {
      return res.status(404).send("Default office not found.");
    }
    scenario.defaultSeating.defaultOffice = defaultOfficeObj;
  }

  await scenario.save();

  // Check if the request is an AJAX request
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    // Sending a JSON response for AJAX request
    res.json({ success: true, message: 'Assumptions updated successfully.' });
  } else {
    console.log("NOT ASYNC REDIRECT TO DEFAULT ASSUMPTIONS")
    // Redirecting for a regular form submission
    if (unitOfMeasurement === 'Square Feet') {
      return res.redirect(
        `/user/assumptions/default/squareFeet`
      );
    }
    if (project.unitOfMeasurement === 'Square Meters') {
      return res.redirect(
        `/user/assumptions/default/squareMeters`
      );
    }
  }
}));

app.put("/user/updateAssumptions/planningMethodology/:scenarioId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("******************************");
  console.log("Hit planning methodology put");
  console.log("******************************");

  try {
      const { scenarioId } = req.params;

      let scenario = await Scenario.findById(scenarioId);
      if (!scenario) {
          return res.status(404).json({ success: false, message: "Scenario not found." });
      }

      console.log("Scenario Body:", req.body);

      const { methodology } = req.body;

      // Ensure methodology is provided and valid
      if (!methodology || typeof methodology !== "string" || !["Advanced", "Standard"].includes(methodology)) {
          return res.status(400).json({ success: false, message: "Invalid or missing methodology value." });
      }

      scenario.designAssumptions.planningMethodology = methodology;

      if (methodology === "Advanced") {
        scenario.designAssumptions.collaborationAllocation = "Target Collaboration Ratio";
        if (req.body.sharingRatioSharingPop) {
          scenario.defaultSeating.dsr = req.body.sharingRatioSharingPop;
        }

        if (req.body.collaborationRatio) {
          scenario.designAssumptions.targetCollaborationRatio = req.body.collaborationRatio;
        }
      }

      await scenario.save();

      // Recalculate Scenario
      const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

      if (!isAssumptionPreset) {
        if (scenario.flow === "Area") {
          await area.calculateProgram(scenarioId);

          // scenario = await Scenario.findById(scenarioId)

          // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

          // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

          // scenario = await Scenario.findById(scenarioId)

          // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
          // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
          // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

          // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
          // scenario.summaryStats.offices.shared = offices.shared.totalQty;
          // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

          // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
          // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

          // scenario.summaryStats.openCollabs.settings = openCollab.qty
          // scenario.summaryStats.openCollabs.seats = openCollab.seats
          
          // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
          // await scenario.save();
        } else {
          await calculator.calcProgramFromSeats(scenarioId);
        }
      } else {
        console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
      }

      res.json({ success: true, message: "Assumptions updated successfully." });

  } catch (error) {
      console.error("Error updating assumptions:", error);
      res.status(500).json({ success: false, message: "Error updating assumptions." });
  }
}));


// Update individual seating compositions
app.put("/user/updateAssumptions/:scenarioId/advancedIndividualSeating", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  try {
    const { scenarioId } = req.params;
    const { data } = req.body;

    // console.log("Data:")
    // console.log(data)

    // Ensure we fetch the scenario first
    let scenario = await Scenario.findById(scenarioId).populate("departments");;
    if (!scenario) {
      return res.status(404).send('Scenario not found');
    }

    // Process each data entry and update the appropriate space
    for (let item of data) {
      // Find the index of the space to be updated
      const space = scenario.spaces.id(item.spaceId)
      // console.log("Space: ", space.fullName)
      // const index = scenario.spaces.findIndex(space => space._id.toString() === item.spaceId);
      if (space) { // Ensure that the space was found
        if (item.type === 'assignedComposition') {
          space.individualComposition.assignedComposition = item.value ? item.value : 0;
        } else if (item.type === 'sharedComposition') {
          space.individualComposition.sharedComposition = item.value ? item.value : 0;
        }
      }
    }

    scenario.markModified("spaces")
    scenario.save();

    const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

    if (!isAssumptionPreset) {
      if (scenario.flow === "Area") {
        await area.calculateProgram(scenarioId);
        // scenario = await Scenario.findById(scenarioId)
  
        // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)
  
        // const { workstations, offices, meetingRooms, openCollab } = comboMombo;
  
        // scenario = await Scenario.findById(scenarioId)
  
        // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
        // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
        // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);
  
        // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
        // scenario.summaryStats.offices.shared = offices.shared.totalQty;
        // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);
  
        // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
        // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats
  
        // scenario.summaryStats.openCollabs.settings = openCollab.qty
        // scenario.summaryStats.openCollabs.seats = openCollab.seats
        
        // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
        // await scenario.save();
      } else {
        scenario = await Scenario.findById(scenarioId).populate("departments");
        await departments.setupDepartmentSeats(scenario.departments, scenario);
        await scenario.save();
        await calculator.calcProgramFromSeats(scenarioId);
      }
    } else {
      console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
    }
    

    // Save the updated scenario
    await scenario.save();
    res.status(200).json({ message: 'Updated successfully' });
  } catch (error) {
    console.error('Error updating seating allocations:', error);
    res.status(500).json({ message: 'Error updating assumptions' });
  }
}));

app.put("/user/assumptions/presets/:scenarioId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if(!req.body.scenario) throw new ExpressError('Invalid scenario', 400);    
  if(!req.body.defaultWorkstation) throw new ExpressError('Invalid default workstation', 400);    
  if(!req.body.defaultOffice) throw new ExpressError('Invalid default office', 400);   
  
  const userId = req.user._id;
  
  const defaultProject = await Project.findOne({ name: "Default", users: userId }).populate("scenarios");

  if (!defaultProject) {
    return res.status(404).send("No default project found.");
  }

  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId)

  if (!scenario) {
    return res.status(404).send("No scenario found.");
  }

  // Ensure numFloors is set
  if (!req.body.scenario.designAssumptions) {
    console.log("NO DESIGN ASSUMPTIONS")
    req.body.scenario.designAssumptions = {};
  }
  req.body.scenario.designAssumptions.unitOfMeasurement = scenario.designAssumptions.unitOfMeasurement
  if (req.body.scenario.designAssumptions.numFloors === undefined) {
    req.body.scenario.designAssumptions.numFloors = 1;
  }

  // Update the properties of the space
  Object.assign(scenario, req.body.scenario);

  // Set default workstation and office
  if (req.body.defaultWorkstation) {
    const defaultWorkstation = scenario.spaces.id(req.body.defaultWorkstation);
    if (!defaultWorkstation) {
      return res.status(404).send("Default workstation not found.");
    }
    scenario.defaultSeating.defaultWorkstation = defaultWorkstation;
  }

  if (req.body.defaultOffice) {
    const defaultOffice = scenario.spaces.id(req.body.defaultOffice);
    if (!defaultOffice) {
      return res.status(404).send("Default office not found.");
    }
    scenario.defaultSeating.defaultOffice = defaultOffice;
  }

  // For updating composition of meeting rooms, if using target collab ratio
    // Assuming 'space' is your object
  if (scenario.designAssumptions.collaborationAllocation === 'Target Collaboration Ratio') {
    if(!req.body.spaces) throw new ExpressError('Invalid spaces', 400);  
    const { spaces } = req.body;
        
    for (let spaceId in spaces) {
      if (spaces.hasOwnProperty(spaceId)) {
        const space = scenario.spaces.id(spaceId);
        if (!space) {
            return res.status(404).send("Space not found");
        }

        // Initialize alternativeAllocation if it doesn't exist in the space object
        if (!space.alternativeAllocation) {
            space.alternativeAllocation = {};
            // Optionally set default values for space's alternativeAllocation
        }

        let allocation = spaces[spaceId].alternativeAllocation;
        if (allocation && allocation.x) {
            let xValue = allocation.x;
            space.alternativeAllocation.x = xValue;
            space.alternativeAllocation.allocationType = "Composition";
            space.usePrimary = false; // Set usePrimary to false
            console.log(`Space ID: ${spaceId}, X Value: ${xValue}`);
        } else {
            console.log(`Space ID: ${spaceId} does not have a valid 'x' allocation.`);
        }
      }
    }
  }

  
  

  await scenario.save();

  // Check if the request is an AJAX request
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    // Sending a JSON response for AJAX request
    res.json({ success: true, message: 'Assumptions updated successfully.' });
  } else {
    // Redirecting for a regular form submission
    res.redirect(`/user/assumptions/presets/${scenarioId}`)
  }

}));

// PRESETS
// app.post("/user/assumptions/copy-project", isLoggedIn, catchAsync(async (req, res) => {
//   const userId = req.user._id;

//   // Get user and populate account with assumptions project and scenarios
//   const user = await User.findById(userId).populate("account");
  
//   const account = await Company.findById(user.account._id).populate({
//     path: 'assumptions',
//     populate: {
//       path: 'scenarios'
//     }
//   });

//   // Check if assumptions project exists
//   if (!account.assumptions) {
//     return res.status(404).json({ 
//       success: false, 
//       message: "No assumptions project found for this account" 
//     });
//   }

//   const accountAssumptions = account.assumptions;

//   try {
//     // Find the master scenarios for Square Feet and Square Meters
//     const masterScenarioSF = accountAssumptions.scenarios.find(scenario => 
//       scenario.master === true && scenario.designAssumptions.unitOfMeasurement === "Square Feet"
//     );
    
//     const masterScenarioSM = accountAssumptions.scenarios.find(scenario => 
//       scenario.master === true && scenario.designAssumptions.unitOfMeasurement === "Square Meters"
//     );

//     if (!masterScenarioSF || !masterScenarioSM) {
//       return res.status(404).json({
//         success: false,
//         message: "Master scenarios for Square Feet and/or Square Meters not found"
//       });
//     }

//     // Create copies of both master scenarios
//     const copiedScenarios = [];
//     const masterScenarios = [masterScenarioSF, masterScenarioSM];
    
//     for (const masterScenario of masterScenarios) {
//       // Create new scenario using the same pattern as your working route
//       const newScenario = new Scenario();
      
//       newScenario.name = masterScenario.name;
//       newScenario.spaces = masterScenario.spaces;
//       newScenario.designAssumptions = masterScenario.designAssumptions;
//       newScenario.defaultSeating = masterScenario.defaultSeating;
//       newScenario.flow = masterScenario.flow;
//       newScenario.description = masterScenario.description;
//       newScenario.attributes = masterScenario.attributes;
//       newScenario.categoryColors = masterScenario.categoryColors;
//       newScenario.categoryOrder = masterScenario.categoryOrder;
//       newScenario.workpoints = masterScenario.workpoints;
//       newScenario.master = masterScenario.master;
      
//       // Copy any other properties that might exist
//       if (masterScenario.category) newScenario.category = masterScenario.category;
//       // Temporarily skip policySurvey to debug validation issue
//       // if (masterScenario.policySurvey) newScenario.policySurvey = masterScenario.policySurvey;


//       await newScenario.save();
//       copiedScenarios.push(newScenario._id);
//     }

//     // Create a copy of the assumptions project
//     const newProject = new Project(); // Adjust model name as needed
    
//     // Copy project properties manually (avoiding validation issues)
//     newProject.name = accountAssumptions.name;
//     newProject.description = accountAssumptions.description;
//     newProject.scenarios = copiedScenarios;
//     newProject.isInterviewPreset = true; // Set the key flag
//     newProject.datePlanning = new Date(); // Set to current date
    
//     // Copy any other project properties that exist
//     if (accountAssumptions.settings) newProject.settings = accountAssumptions.settings;
//     if (accountAssumptions.metadata) newProject.metadata = accountAssumptions.metadata;

//     await newProject.save();

//     // Note: The original assumptions project and scenarios remain completely untouched
//     // This new project exists independently and can be retrieved later using isInterviewPreset: true
    
//     res.json({
//       success: true,
//       message: "Assumptions project copied successfully",
//       projectId: newProject._id,
//       scenariosCopied: copiedScenarios.length
//     });

//   } catch (error) {
//     console.error("Error copying assumptions project:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to copy assumptions project",
//       error: error.message
//     });
//   }
// }));

// Preset Hub
app.get("/user/assumptions/presets", isLoggedIn, isActive, catchAsync(async (req, res) => {
  const { page = 1 } = req.query; // Default to page 1
  const limit = 20; // Presets per page
  const userId = req.user._id;

  // console.log("hit presets");

  const user = await User.findById(userId).populate("account");

  const account = await Company.findById(user.account._id).populate({
      path: 'assumptions',
      populate: {
        path: 'scenarios'
      }
  });

  const allPresets = account.assumptions.scenarios;
  const sfPresets = allPresets.filter(preset => preset.designAssumptions.unitOfMeasurement === 'Square Feet' && preset.master !== true);
  const smPresets = allPresets.filter(preset => preset.designAssumptions.unitOfMeasurement === 'Square Meters' && preset.master !== true);

  const defaults = allPresets.filter(preset => preset.master === true)

  // Pagination logic
  const totalPresets = allPresets.length;
  const totalPages = Math.ceil(totalPresets / limit);
  const paginatedPresets = allPresets.slice((page - 1) * limit, page * limit);

  let presetCategories = [];
  let noCategory = 0;
  allPresets.forEach(p => {
      if (p.category && p.category.length > 0) {
          if (!presetCategories.includes(p.category)) {
              presetCategories.push(p.category);
          }
      } else {
          if (noCategory === 0) {
              presetCategories.push("No Category");
          }
          noCategory += 1;
      }
  });



  res.render("user/presets/index", {
      presets: paginatedPresets,
      defaults,
      presetCategories,
      currentPage: parseInt(page),
      totalPages,
      projectId: account.assumptions._id,
      isInterviewPresets: false,
      sfPresets,
      smPresets
  });
}));

// Grab Presets API
app.get("/user/assumptions/grabPresets", isLoggedIn, catchAsync(async (req, res) => {
  const userId = req.user._id;

  // console.log("hit presets");

  const user = await User.findById(userId).populate("account");

  const account = await Company.findById(user.account._id).populate({
      path: 'assumptions',
      populate: {
        path: 'scenarios'
      }
  });

  const allPresets = account.assumptions.scenarios;

  const sfPresets = allPresets.filter(preset => preset.designAssumptions.unitOfMeasurement === 'Square Feet');
  const smPresets = allPresets.filter(preset => preset.designAssumptions.unitOfMeasurement === 'Square Meters');

  res.json({ sfPresets, smPresets });
}));

// Search Preset API
app.get("/api/user/assumptions/presets/search", isLoggedIn, catchAsync(async (req, res) => {
  const { q } = req.query; // Search query
  const userId = req.user._id;

  if (!q || q.trim().length === 0) {
    return res.json([]);
  }

  const user = await User.findById(userId).populate("account");
  const account = await Company.findById(user.account._id).populate({
    path: 'assumptions',
    populate: {
      path: 'scenarios'
    }
  });

  const allPresets = account.assumptions.scenarios;
  
  // Filter presets based on search query (case-insensitive)
  const searchTerm = q.toLowerCase().trim();
  const filteredPresets = allPresets.filter(preset => 
    preset.name.toLowerCase().includes(searchTerm) ||
    (preset.category && preset.category.toLowerCase().includes(searchTerm))
  );

  // Map to the format needed for frontend
  const searchResults = filteredPresets.map(preset => ({
    _id: preset._id,
    name: preset.name,
    category: preset.category || null,
    unitOfMeasurement: preset.designAssumptions?.unitOfMeasurement || 'Square Feet'
  }));

  res.json(searchResults);
}));

// Search Preset by Specific Unit of Measurement
app.get("/api/user/assumptions/presets/search/:unit", isLoggedIn, catchAsync(async (req, res) => {
  console.log("Hit search presets by unit of measurement")
  const { q } = req.query; // Search query
  const userId = req.user._id;

  if (!q || q.trim().length === 0) {
    return res.json([]);
  }

  if (!req.params.unit || !['squareFeet', 'squareMeters'].includes(req.params.unit)) {
    return res.status(400).json({ error: 'Invalid unit of measurement' });
  }

  // Convert unit parameter to a readable format
  const unitOfMeasurement = req.params.unit === 'squareFeet' ? 'Square Feet' : 'Square Meters';

  const user = await User.findById(userId).populate("account");
  const account = await Company.findById(user.account._id).populate({
    path: 'assumptions',
    populate: {
      path: 'scenarios'
    }
  });

  const allPresets = account.assumptions.scenarios;
  
  // Filter presets based on search query (case-insensitive)
  const searchTerm = q.toLowerCase().trim();
  const filteredPresets = allPresets.filter(preset => 
    preset.designAssumptions.unitOfMeasurement === unitOfMeasurement 
    && 
    (preset.name.toLowerCase().includes(searchTerm) || 
    (preset.category?.toLowerCase().includes(searchTerm) || false))
  );

  // Map to the format needed for frontend
  const searchResults = filteredPresets.map(preset => ({
    _id: preset._id,
    name: preset.name,
    category: preset.category || null
  }));

  res.json(searchResults);
}))

app.get("/user/assumptions/presets/new", isLoggedIn, catchAsync(async (req, res) => {
  const user = await User.findById(req.user._id).populate("account");

  const account = await Company.findById(user.account._id).populate({
      path: 'assumptions',
      populate: {
          path: 'scenarios'
      }
  });

  const allPresets = account.assumptions.scenarios;

  const sfPresets = allPresets.filter(preset => preset.designAssumptions.unitOfMeasurement === 'Square Feet')
  const defaultSF = sfPresets.find(preset => preset.master === true)._id
  let restOfSFPresets = {};
  sfPresets.filter(preset => preset.master === false).forEach(p => {
    if (p.category && p.category.length > 0) {
      restOfSFPresets[p._id] = `${p.name} (${p.category})`;
    } else {
      restOfSFPresets[p._id] = p.name; // No category
    }
  })
  
  const smPresets = allPresets.filter(preset => preset.designAssumptions.unitOfMeasurement === 'Square Meters')
  const defaultSM = smPresets.find(preset => preset.master === true)._id
  let restOfSMPresets = {};
  smPresets.filter(preset => preset.master === false).forEach(p => {
    if (p.category && p.category.length > 0) {
      restOfSMPresets[p._id] = `${p.name} (${p.category})`;
    } else {
      restOfSMPresets[p._id] = p.name; // No category
    }
  })
  
  // Grab preset categories for list
  let presetCategories = [];
  let noCategory = 0;
  allPresets.forEach(p => {
      if (p.category && p.category.length > 0) {
          if (!presetCategories.includes(p.category)) {
              presetCategories.push(p.category);
          }
      } else {
          if (noCategory === 0) {
              presetCategories.push("No Category");
          }
          noCategory += 1;
      }
  });

  res.render("user/presets/new", {
    defaultSF,
    restOfSFPresets,
    defaultSM,
    restOfSMPresets,
    presetCategories
  });
}));

app.post("/user/assumptions/presets/newCustomPreset", isLoggedIn, catchAsync(async (req, res) => {
  console.log("Hit new custom preset")
  console.log(req.body)

  const userId = req.user._id; 

  const user = await User.findById(userId).populate("account")
  // Get account via account id and populate scenarios WITHIN assumptions project
  const account = await Company.findById(user.account._id).populate({
                                                            path: 'assumptions',
                                                            populate: {
                                                              path: 'scenarios'
                                                            }
                                                          });

  const accountAssumptions = account.assumptions

  if (!accountAssumptions) {
    req.flash('error', `Couldn't find account assumptions.`)
    res.redirect(`/user/assumptions/presets`);
  }

  const referenceScenario = accountAssumptions.scenarios.find(scenario => scenario._id.toString() === req.body.assumptions);

  if (!referenceScenario) {
    req.flash('error', `Couldn't find reference scenario.`)
    res.redirect(`/user/assumptions/presets`);
  }

  // Scenario
  const newScenario = new Scenario();

  const spaceLibraryMethod = req.body.spaceLibraryOption.includes("upload") ? "upload" : "copy";

  let spaces = [];

  if (spaceLibraryMethod === "copy") {
    spaces = referenceScenario.spaces;
  } else {
    // Handle uploaded spaces with proper size objects
    if (req.body.spaces && Array.isArray(req.body.spaces)) {
      for (const space of req.body.spaces) {
        console.log("Space: ", space)
        // Convert fixed to boolean - it comes as a string 'true'/'false' from form
        const isFixed = space.size.fixed === 'true' || space.size.fixed === true;
        
        console.log("Is Fixed: ", isFixed)

        // Create the base size object
        const sizeObj = {
          fixed: isFixed,
          unitOfMeasurement: req.body.unitOfMeasurement
        };
        
        // For fixed size spaces
        if (isFixed === true) {
          // Only add size if it has a valid value
          const sizeValue = parseFloat(space.size.size);
          if (!isNaN(sizeValue)) {
            sizeObj.size = sizeValue;
          }

          sizeObj.variableSize = {
            x: '',
            y: '',
            allocationUnit: 'individual seats'
          }
        } else {
        // For variable size spaces
          // Only add min/max if they have valid values
          const minValue = parseFloat(space.size.min);
          if (!isNaN(minValue) && minValue > 0) {
            sizeObj.min = minValue;
          }
          
          const maxValue = parseFloat(space.size.max);
          if (!isNaN(maxValue) && maxValue > 0) {
            sizeObj.max = maxValue;
          }
          
          // Add variable size allocation info
          sizeObj.variableSize = {
            x: parseFloat(space.size.variableSize.x) || 1,
            y: parseFloat(space.size.variableSize.y) || 1,
            allocationUnit: space.size.variableSize.allocationUnit || 'building'
          };
        }
        
        // Add dimensions only if they have valid values
        const dimensionL = parseFloat(space.size.dimensionL);
        if (!isNaN(dimensionL) && dimensionL > 0) {
          sizeObj.dimensionL = dimensionL;
        }
        
        const dimensionW = parseFloat(space.size.dimensionW);
        if (!isNaN(dimensionW) && dimensionW > 0) {
          sizeObj.dimensionW = dimensionW;
        }
        
        // Check if the space is in the "Individual" category
        const isIndividualCategory = space.category.toLowerCase() === "individual";
        
        // Create space object
        const spaceObject = {
          name: space.name,
          category: space.category,
          subcategory: space.subcategory || "",
          openEnclosed: space.openEnclosed || "Open",
          onByDefault: space.onByDefault !== false,
          seats: space.seats || '',
          composition: parseFloat(space.composition) || 0,
          
          // Use our properly constructed size object
          size: sizeObj,
          
          // Create primary allocation object based on category
          primaryAllocation: isIndividualCategory 
            ? {
                // For Individual spaces, use minimal default allocation
                x: 1,
                y: 1,
                allocationUnit: "individual seats",
                round: "Nearest"
              }
            : {
                // For non-Individual spaces, use values from the form
                x: parseFloat(space.primaryAllocation.x) || 1,
                y: parseFloat(space.primaryAllocation.y) || 1,
                allocationUnit: space.primaryAllocation.allocationUnit || 'building',
                round: space.primaryAllocation.round || "Nearest"
              },

          alternativeAllocation: {
            x: '',
            y: '',
            allocationUnit: 'individual seats',
            round: 'Nearest'
          }
        };
        
        const newSpace = new Space(spaceObject);
        spaces.push(newSpace);
      }
    }
  }

  let defaultSeating = referenceScenario.defaultSeating;
  let designAssumptions = referenceScenario.designAssumptions;

  if (spaceLibraryMethod === "upload") {
    const defaultWorkstation = spaces.find(space => space.category === "Individual" && space.subcategory === "Workstation");
    const defaultOffice = spaces.find(space => space.category === "Individual" && space.subcategory === "Office");

    defaultSeating.defaultWorkstation = defaultWorkstation;
    defaultSeating.defaultOffice = defaultOffice;

  }

  designAssumptions.collaborationAllocation = "Allocation Ratio";
  designAssumptions.planningMethodology = "Standard";
  designAssumptions.individualAllocation = "Standard";

  // const defaultSpaces = await scenarios.grabDefaultSpaces(unitOfMeasurement, userId);
  // const defaultAssumptions = await scenarios.grabDefaultAssumptions(unitOfMeasurement, userId);
  // const defaultSeating = await scenarios.grabDefaultSeating(unitOfMeasurement, userId);
  // const attributes = await scenarios.grabAttributes(unitOfMeasurement, userId);
  // const categoryColors = await scenarios.grabColors(unitOfMeasurement, userId);
  // const categoryOrder = await scenarios.grabCategoryOrder(unitOfMeasurement, userId);

  newScenario.name = req.body.name;
  newScenario.spaces = spaces;
  newScenario.designAssumptions = referenceScenario.designAssumptions;
  newScenario.designAssumptions.unitOfMeasurement = req.body.unitOfMeasurement;
  newScenario.defaultSeating = defaultSeating;
  newScenario.flow = "Headcount";
  newScenario.description = req.body.description;
  newScenario.attributes = referenceScenario.attributes;
  newScenario.categoryColors = referenceScenario.categoryColors;
  newScenario.categoryOrder = referenceScenario.categoryOrder;
  
  // May need to be updated
  newScenario.workpoints = referenceScenario.workpoints;


  await newScenario.save();
  await calculator.exportCalculateWorkpoints(newScenario._id);
  accountAssumptions.scenarios.push(newScenario);
  await accountAssumptions.save();

  req.flash('success', `${newScenario.name} successfully created.`)
  res.redirect(`/user/assumptions/presets/${newScenario._id}`);

  // req.flash('success', `New custom preset successfully created.`)
  // res.redirect(`/user/assumptions/presets`);
}))


// Details - Preset Page
app.get("/user/assumptions/presets/:scenarioId", isLoggedIn, isActive, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const highlightSpace = req.query.highlightSpace
  const { scenarioId } = req.params;

  // Validate ObjectId format before querying
  if (!mongoose.Types.ObjectId.isValid(scenarioId)) {
    req.flash('error', "Invalid scenario ID format");
    return res.redirect('/user/presets');
  }

  const scenario = await Scenario.findById(scenarioId).populate("departments");
  if(!scenario) {
    req.flash('error', "Cannot find that preset");
    return res.redirect(`/user/presets`);
  }

  let isDefault = false;
  if (scenario.master === true) {
    isDefault = true;
  } 

  // Step 2: Find the Default Project that references this master Scenario
  const project = await Project.findOne({
    scenarios: scenario._id,
  }).populate("scenarios");
  if (!project) {
    console.error("No default project found for the master scenario.");
    return res.status(404).send("No default project found for the master scenario.");
  }

  const unitOfMeasurement = project.unitOfMeasurement
  
  const presets = project.scenarios.filter(scenario => scenario.master === false && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);

  const projectId = project._id;

  // Category Order Stuff
  // if (!(scenario.categoryOrder && scenario.categoryOrder.length > 0)) {
  //   console.log("No categoryOrder array. Make it now")
  //   scenario.categoryOrder = []
  //   // If there isn't a defined order, initialize the categoryOrder in the order of how spaces appear in spaces array
  //   let categories = [];
  //   let counter = 0;
  //   scenario.spaces.forEach(s => {
  //     if (!categories.includes(s.category)) {
  //       categories.push(s.category);
  //       scenario.categoryOrder.push({category: s.category, order: counter});
  //       counter += 1;
  //     }
  //   })
  //   await scenario.save();
  // } else {
  //   console.log("We have categoryOrder object:")
  // }

  // console.log("Category Order:")
  // console.log(scenario.categoryOrder)

  // // Step 1: Create a category to order mapping
  // const categoryOrderMap = scenario.categoryOrder.reduce((acc, curr) => {
  //   acc[curr.category] = curr.order;
  //   return acc;
  // }, {});

  // console.log("After reduce:")
  // console.log(scenario.categoryOrder)

  // // Step 2: Sort the spaces based on the category order
  // const orderedSpaces = scenario.spaces.sort((a, b) => {
  //   // Retrieve the order for each category from the mapping
  //   const orderA = categoryOrderMap[a.category];
  //   const orderB = categoryOrderMap[b.category];

  //   // Compare the order numbers
  //   return orderA - orderB;
  // });

  // // console.log("orderedSpaces:")
  // // const preview = orderedSpaces.slice(0,5);
  // // console.log(preview)

  // scenario.spaces = orderedSpaces;
  
  // await scenario.save();

  const spaces = scenario.spaces;

  // Attribute Stuff
  let scenarioHasAttributes = scenario.attributes && scenario.attributes.length > 0;
  let attributes = {};

  // Create Attributes Object
  if (scenario.attributes && scenario.attributes.length > 0) {
    scenario.attributes.forEach(currentAttribute => {
      // console.log("Current Attribute: ", currentAttribute)
      if (! Object.keys(attributes).includes(currentAttribute.category)) {
        attributes[currentAttribute.category] = [];
      } 
      attributes[currentAttribute.category].push(currentAttribute);
      attributes[currentAttribute.category][attributes[currentAttribute.category].length - 1].associatedSpaces = []
    })
  }

  // console.log("Attributes", attributes)
  // End Attribute Stuff

  const turnedOnSpaces = spaces.filter((space) => {
    return (space.onByDefault === true);
  });

  const turnedOffSpaces = spaces.filter((space) => {
    return (space.onByDefault === false);
  });

  const meetingRooms = spaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Enclosed' && space.onByDefault === true);
  const openCollab = spaces.filter(space => space.category === 'Collaboration' && space.openEnclosed === 'Open' && space.onByDefault === true);

  const targetCollaborationRatio = scenario.designAssumptions.targetCollaborationRatio;
  const percentEnclosedCollaboration = scenario.designAssumptions.percentEnclosedCollaboration;

  const numWorkstationsOn = spaces.filter(space => space.category === "Individual" && space.subcategory === "Workstation" && space.onByDefault === true).length
  const numOfficesOn =  spaces.filter(space => space.category === "Individual" && space.subcategory === "Office" && space.onByDefault === true).length
  const numMeetingRoomsOn =  spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Enclosed" && space.onByDefault === true).length
  const numOpenCollabsOn =  spaces.filter(space => space.category === "Collaboration" && space.openEnclosed === "Open" && space.onByDefault === true).length

  // if (!(scenario.categoryOrder && scenario.categoryOrder.length > 0)) {
  //   console.log("No categoryOrder array. Make it now")
  //   scenario.categoryOrder = []
  //   // If there isn't a defined order, initialize the categoryOrder in the order of how spaces appear in spaces array
  //   let categories = [];
  //   let counter = 0;
  //   spaces.forEach(s => {
  //     if (!categories.includes(s.category)) {
  //       categories.push(s.category);
  //       scenario.categoryOrder.push({category: s.category, order: counter});
  //       counter += 1;
  //     }
  //   })

  //   await scenario.save();
  // } 

  // if (scenario.workpoints) {
  //   console.log("Workpoints:")
  //   console.log(scenario.workpoints)
  // }

  const workpointCategories = []

  let hasWorkpoints = true
  
  if (!scenario.workpoints) {
    console.log("Scenaario Doesn't have workpoints")
    scenario.workpoints = new Map();
    hasWorkpoints = false
  }

  if (hasWorkpoints) {
    scenario.spaces.forEach(space => {
      let efficiency = 100;
      let workpointCoverageIndex = 20;
      let useCoverage = true;
      if (space.onByDefault && space.seats) {
        if (space.seats > 0) {
          if (!workpointCategories.some(category => category.name === space.category)) {
            console.log("Category not yet in categories array")
            if (scenario.workpoints.has(space.category)) {
              efficiency = scenario.workpoints.get(space.category).efficiency 
              workpointCoverageIndex = scenario.workpoints.get(space.category).workpointCoverageIndex,
              useCoverage = scenario.workpoints.get(space.category).useCoverage 
            }
  
            if (space.allocationMethod === "Advanced") {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
            } else {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
            }
          } else {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
            } else {
              workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
            }
          }
        } 
      }
    })
  } else {
    scenario.spaces.forEach(space => {
      let efficiency = 100;
      let workpointCoverageIndex = 20;
      let useCoverage = true;
      if (space.onByDefault && space.seats) {
        if (space.seats > 0) {
          if (!workpointCategories.some(category => category.name === space.category)) {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [space], standardSpaces: [] })
            } else {
              workpointCategories.push({ name: space.category, efficiency, workpointCoverageIndex, useCoverage, advancedSpaces: [], standardSpaces: [space] })
            }
          } else {
            if (space.allocationMethod === "Advanced") {
              workpointCategories.find(cat => cat.name === space.category).advancedSpaces.push(space);
            } else {
              workpointCategories.find(cat => cat.name === space.category).standardSpaces.push(space);
            }
          }
        }
      }
    })
  }


  // Calculate totals for open collaboration spaces
  let missingOpenCollabData = false;
  let openCollabCompositionTotal = 0;

  for(let i = 0; i < openCollab.length; i++) {
    if (!(openCollab[i].composition && openCollab[i].composition >= 0)) {
      missingOpenCollabData = true;
    } else {
      const c = openCollab[i].composition;
      openCollabCompositionTotal += c;
    }
  }

  // Calculate totals for meeting rooms
  let missingMeetingRoomData = false;
  let meetingRoomCompositionTotal = 0;

  for(let i = 0; i < meetingRooms.length; i++) {
    if (!(meetingRooms[i].composition && meetingRooms[i].composition >= 0)) {
      missingMeetingRoomData = true;
    } else {
      const c = meetingRooms[i].composition;
      meetingRoomCompositionTotal += c;
    }
  }

  const programHelper = programFunctions.organizeSpaces(spaces);

  const isAdminAccessingInterviewPreset = req.user.admin === true && project.isInterviewPreset === true;

  res.render("user/assumptions", {
    targetCollaborationRatio,
    percentEnclosedCollaboration,
    scenarioId,
    scenario,
    project,
    projectId,
    scenarioId,
    spaces,
    highlightSpace,
    meetingRooms,
    openCollab,
    numWorkstationsOn,
    numOfficesOn,
    numMeetingRoomsOn,
    numOpenCollabsOn,
    programHelper,
    turnedOnSpaces,
    turnedOffSpaces,
    scenarioHasAttributes,
    attributes,
    categoryColors: scenario.categoryColors, 
    categoryOrder: scenario.categoryOrder,
    isDefault,
    presets,
    unitOfMeasurement, 
    openCirculation: scenario.designAssumptions.openCirculation, 
    enclosedCirculation: scenario.designAssumptions.enclosedCirculation, 
    lossFactor: scenario.designAssumptions.lossFactor,
    dsr: scenario.defaultSeating.dsr,
    percentAssigned: scenario.defaultSeating.percentAssigned,
    workpointCategories,
    planningMethodology: scenario.designAssumptions.planningMethodology,
    planningShowUpRate: scenario.designAssumptions.planningShowUpRate,
    collaborationAllocation: scenario.designAssumptions.collaborationAllocation,
    missingMeetingRoomData,
    meetingRoomCompositionTotal,
    missingOpenCollabData,
    openCollabCompositionTotal,
    isAdminAccessingInterviewPreset
  });

}));

// Create New Preset
app.post("/user/assumptions/presets/new", isLoggedIn, catchAsync(async (req, res) => {
  if(!req.body.unitOfMeasurement) throw new ExpressError('Invalid unit of measurement', 400);   
  if(!req.body.presetName) throw new ExpressError('Invalid preset name', 400);  
  const userId = req.user._id; 

  console.log("Body: ", req.body)

  const unitOfMeasurement = req.body.unitOfMeasurement;

  const user = await User.findById(userId).populate("account")
  // Get account via account id and populate scenarios WITHIN assumptions project
  const account = await Company.findById(user.account._id).populate({
                                                            path: 'assumptions',
                                                            populate: {
                                                              path: 'scenarios'
                                                            }
                                                          });
  // Package assumptions (scenarios) in allAssumptions 
  const accountAssumptions = account.assumptions

  if (!accountAssumptions) {
    return res.status(404).send("Account assumptions nct not found for the current user/company.");
  }

  const assumptions = req.body.assumptions;

  let masterScenario;

  if (assumptions === "default") {
    // Find the master scenario related to the unit of measurement within the user's master project
    masterScenario = accountAssumptions.scenarios.find(scenario => scenario.master === true && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);
  } else {
    masterScenario = await Scenario.findById(assumptions);
  }


  // const defaultProject = await Project.findOne({
  //   master: true,
  //   users: userId // Adjusted to match projects where the user is in the 'users' array
  // }).populate({
  //   path: 'scenarios',
  //   populate: { path: 'spaces' } // Assuming you want to populate spaces of each scenario, adjust as necessary
  // });

 


  if (!masterScenario) {
    throw new Error('Scenario to copy not found');
  }

  // Scenario
  const newScenario = new Scenario();
    

  // const defaultSpaces = await scenarios.grabDefaultSpaces(unitOfMeasurement, userId);
  // const defaultAssumptions = await scenarios.grabDefaultAssumptions(unitOfMeasurement, userId);
  // const defaultSeating = await scenarios.grabDefaultSeating(unitOfMeasurement, userId);
  // const attributes = await scenarios.grabAttributes(unitOfMeasurement, userId);
  // const categoryColors = await scenarios.grabColors(unitOfMeasurement, userId);
  // const categoryOrder = await scenarios.grabCategoryOrder(unitOfMeasurement, userId);

  newScenario.name = req.body.presetName;
  newScenario.spaces = masterScenario.spaces;
  newScenario.designAssumptions = masterScenario.designAssumptions;
  newScenario.designAssumptions.unitOfMeasurement = unitOfMeasurement;
  newScenario.defaultSeating = masterScenario.defaultSeating;
  newScenario.flow = "Headcount";
  newScenario.description = "Description Here";
  newScenario.attributes = masterScenario.attributes;
  newScenario.categoryColors = masterScenario.categoryColors;
  newScenario.categoryOrder = masterScenario.categoryOrder;
  newScenario.workpoints = masterScenario.workpoints;


  accountAssumptions.scenarios.push(newScenario);

  await newScenario.save();
  await accountAssumptions.save();
  req.flash('success', `${newScenario.name} successfully created.`)
  res.redirect(`/user/assumptions/presets/${newScenario._id}`);

}));

app.put("/user/assumptions/:scenarioId/updateName", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);

  const { presetName } = req.body;

  scenario.name = presetName;

  await scenario.save();

  // Sending a JSON response for AJAX request
   res.json({ success: true, message: 'Name updated successfully.' });
}))

app.put("/user/assumptions/presets/:scenarioId/updatePresetCategory", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);

  const { presetCategory } = req.body;

  scenario.category = presetCategory;

  await scenario.save();

  // Sending a JSON response for AJAX request
   res.json({ success: true });
}))

app.put("/user/projects/:projectId/updateProjectCategory", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  try {
    const { projectId } = req.params;
    const { projectCategory } = req.body;
    
    // Find the project and check if it exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    
    // Update the category
    project.category = projectCategory;
    await project.save();
    
    // Send success response
    return res.json({ success: true });
  } catch (error) {
    console.error("Error updating project category:", error);
    return res.status(500).json({ success: false, message: "Failed to update project category" });
  }
}));

app.put("/user/assumptions/presets/:newDefault/setDefault", isLoggedIn, catchAsync(async (req, res) => {
  const { newDefault } = req.params;
  const userId = req.user._id; 

  // Assuming newDefault is an ID, you need to first fetch the Scenario to get its designAssumptions
  const newDefaultScenario = await Scenario.findById(newDefault);
  if (!newDefaultScenario) {
    return res.status(404).send('New default scenario not found');
  }

  // Extracting unitOfMeasurement from newDefaultScenario's designAssumptions
  const { unitOfMeasurement } = newDefaultScenario.designAssumptions;

  const user = await User.findById(userId).populate("account")
  // Get account via account id and populate scenarios WITHIN assumptions project
  const account = await Company.findById(user.account._id).populate({
                                                            path: 'assumptions',
                                                            populate: {
                                                              path: 'scenarios'
                                                            }
                                                          });
  // Package assumptions (scenarios) in allAssumptions 
  const accountAssumptions = account.assumptions
  // Find the old default scenario
  // const defaultProject = await Project.findOne({
  //   master: true,
  //   users: userId // Adjusted to match projects where the user is in the 'users' array
  // }).populate({
  //   path: 'scenarios',
  //   populate: { path: 'spaces' } // Assuming you want to populate spaces of each scenario, adjust as necessary
  // });

  if (!accountAssumptions) {
    return res.status(404).send("Master project not found for the current user.");
  }

  // Find the master scenario related to the unit of measurement within the user's master project
  const oldDefault = accountAssumptions.scenarios.find(scenario => scenario.master === true && scenario.designAssumptions.unitOfMeasurement === unitOfMeasurement);

  if (!oldDefault) {
    throw new Error('No default scenario found for the given unit of measurement.');
  }

  if (oldDefault) {
    oldDefault.master = false;
    await oldDefault.save();

    newDefaultScenario.master = true;
    await newDefaultScenario.save();
  }

  res.redirect("/user/assumptions/presets");
}));

app.delete("/user/assumptions/presets/:scenarioId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
      req.flash('error', `Scenario not found.`);
      return res.redirect("/user/assumptions/presets");
  }

  if (scenario.master === true) {
      req.flash('error', `You cannot delete the current default preset. Set another preset as default and then delete this preset.`);
      return res.redirect("/user/assumptions/presets");
  }


  const user = await User.findById(req.user._id).populate("account");
  const account = await Company.findById(user.account._id).populate({
      path: 'assumptions',
      populate: {
          path: 'scenarios'
      }
  });

  if (!account || !account.assumptions) {
      req.flash('error', `Account or assumptions not found.`);
      return res.redirect("/user/assumptions/presets");
  }

  // Remove the scenario from account.assumptions.scenarios
  await account.assumptions.updateOne(
      { $pull: { scenarios: scenarioId } }
  );

  await Scenario.findByIdAndDelete(scenarioId);
  req.flash('success', `${scenario.name} successfully deleted.`);
  res.redirect("/user/assumptions/presets");
}));

// Add Space to Assumptions / Scenario || Create New Space
app.post("/user/projects/:projectId/scenarios/:scenarioId/spaces", isLoggedIn, validateObjectIds, verifyUser, validateSpace, catchAsync(async (req, res) => {
    const { projectId, scenarioId } = req.params;
    let scenario = await Scenario.findById(scenarioId);
    const project = await Project.findById(projectId);

    // console.log("Hit space post route. body: ")
    // console.log(req.body)

    // console.log("Variable Size: ", req.body.space.size.variableSize)
    
    // Check if the min and max size values are valid
    if (req.body.space.size.min && req.body.space.size.max) {
      if (req.body.space.size.min > 0 && req.body.space.size.max > 0) {
        if (req.body.space.size.min > req.body.space.size.max) {
          req.body.space.size.max = (req.body.space.size.min + 1);
        }
      }
    }

    if(!req.body.space) throw new ExpressError('Invalid space', 400);   

    if (req.body.space.category === "Collaboration" && !req.body.space.composition) {
      console.log("No composition provided")
      req.body.space.composition = 20
    }

    if(req.body.attribute && req.body.attribute[0].name.length>0) {
      const {attribute} = req.body
      req.body.space.attributes = [];
      
      attribute.forEach(a => {
        req.body.space.attributes.push(a)
      })
    }

    req.body.space.size.unitOfMeasurement = scenario.designAssumptions.unitOfMeasurement
    const newSpace = new Space(req.body.space);
    const spaceId = newSpace._id;
    
    if (req.body.attributes) {
      newSpace.attributes = []
      req.body.attributes.forEach(attributeId => {
        const attribute = scenario.attributes.id(attributeId)
        newSpace.attributes.push(attribute)
      })
    }

    if (req.body.attributes) {
      newSpace.attributes = []

      // Iterate through each ID provided in req.body.attributes
      req.body.attributes.forEach(attributeId => {
        // Assuming scenario.attributes.id() is a method to find an attribute by its ID
        let attribute = scenario.attributes.id(attributeId);
    
        // Check if quantity for this attribute is provided
        let quantity = req.body.attributeQuantities[attributeId] || 1;
        // console.log("Qty: ", quantity)
    
        // If attribute is found and quantity is provided, set the quantity and push to space.attributes
        if (attribute && quantity) {
          attribute.qty = quantity;
          newSpace.attributes.push(attribute);
        }
      });
    }

    scenario.spaces.push(newSpace);
    await scenario.save();
    await calculator.updateCategoryOrder(scenarioId);
    
    if (project.master) {
      await calculator.exportCalculateWorkpoints(scenarioId);

      if (scenario.master === true) {
        if (scenario.designAssumptions.unitOfMeasurement === 'Square Feet') {
          return res.redirect(
            `/user/assumptions/default/squareFeet?highlightSpace=${spaceId}`
          );
        }
        if (scenario.designAssumptions.unitOfMeasurement === 'Square Meters') {
          return res.redirect(
            `/user/assumptions/default/squareMeters?highlightSpace=${spaceId}`
          );
        }
      }
      return res.redirect(`/user/assumptions/presets/${scenarioId}?highlightSpace=${spaceId}`);
    }

    scenario = await Scenario.findById(scenarioId);

    if (scenario.flow === "Headcount") {
      await calculator.calcProgramFromSeats(scenarioId);

      return res.redirect(
        `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions?highlightSpace=${spaceId}`
      );
    } else {
      await area.calculateProgram(scenarioId);
      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)
      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty

      // await scenario.save();

      return res.redirect(
        `/user/projects/${projectId}/scenarios/${scenarioId}/area#spaceLibrary`
      );
    }

}));

// Delete Space from Assumptions
app.delete("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(spaceFunctions.deleteSpace));

// Search Space Box
app.get("/searchSpaces/:scenarioId", isLoggedIn, verifyUser, catchAsync(async (req, res) => {
    const { term } = req.query;
    const regex = new RegExp(term, "i"); // 'i' makes it case insensitive
    const { scenarioId } = req.params;

    // Find the scenario
    const scenario = await Scenario.findById(scenarioId);

    // If no master scenario found, respond accordingly
    if (!scenario) {
      return res.json([]); // or you can send a message or error code
    }

    // Filter spaces in the master scenario based on the search term
    const matchingSpaces = scenario.spaces.filter((space) =>
      regex.test(space.name)
    );

    res.json(matchingSpaces);
}));

// Search Project Box
app.get("/searchProjects", isLoggedIn, catchAsync(async (req, res) => {
  // console.log("Search Projects Hit")
  const { term } = req.query;
  // console.log("Search Term: ", term)
  const regex = new RegExp(term, "i"); // 'i' makes it case insensitive
  
  const id = res.locals.currentUser._id;
  const user = await User.findById(id).populate("projects");
  
  let showProjects;

  if (user.owner === true) { 
    const account = await Company.findById(user.account._id).populate("projects");
    showProjects = account.projects.filter(project => project.master === false);
  } else {
    showProjects = user.projects.filter(project => project.master === false);
  }
  
  // console.log("Num Projects: ", showProjects.length)

  // Filter projects based on name OR category matching the search term
  const matchingProjects = showProjects.filter((project) =>
    regex.test(project.name) || (project.category && regex.test(project.category))
  );

  // Sort projects by createdAt date (newest first)
  // Assuming your project model has a createdAt field
  matchingProjects.sort((a, b) => {
    // Use the appropriate date field (createdAt, updatedAt, etc.)
    return new Date(b.dateCreated) - new Date(a.dateCreated);
  });

  // console.log("Matching Projects: ", matchingProjects.length)
  // console.log(matchingProjects)  

  res.json(matchingProjects);
}));

// GET Specific Space Details
app.get("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId, spaceId } = req.params;
  let program;
  if (req.query.program) {
    program = req.query.program;
  }

  const project = await Project.findById(projectId);
  if(!project) {
    req.flash('error', "Cannot find that project");
    return res.redirect(`/user/projects`);
  }

  const scenario = await Scenario.findById(scenarioId).populate("departments");
  if(!scenario) {
    req.flash('error', "Cannot find that scenario");
    return res.redirect(`/user/projects/${projectId}`);
  }

  const scenarioHasDepartments = scenario.departments.length > 0 ? true : false;

  const spaces = scenario.spaces;

  const categoryMap = {};
  spaces.forEach(space => {
    if (!categoryMap[space.category]) {
      categoryMap[space.category] = new Set();
    }
    if (space.subcategory) {
      categoryMap[space.category].add(space.subcategory);
    }
  });

  for (const category in categoryMap) {
    categoryMap[category] = Array.from(categoryMap[category]);
  }

  // console.log(categoryMap)
  
  // Search for the space within the scenario's spaces array
  const space = scenario.spaces.id(spaceId);

  if(!space) {
    req.flash('error', "Cannot find that space");
    return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}`)
  }

  let numWorkstationsOn;
  let numOfficesOn;

  numWorkstationsOn = spaces.filter(space => space.category === "Individual" && space.subcategory === "Workstation" && space.onByDefault === true).length
  numOfficesOn =  spaces.filter(space => space.category === "Individual" && space.subcategory === "Office" && space.onByDefault === true).length
  const protect = (space.category === "Individual" && ((space.subcategory === "Workstation" && space.onByDefault === true && numWorkstationsOn === 1 ) || (space.subcategory === "Office" && space.onByDefault === true && numOfficesOn === 1)))

  let spaceHasDepartments = false
  let departmentsForSpace = []
  if (space.usePrimary === true) {
    // console.log("SPECIFIC DEPARTMENT LENGTH: ", space.primaryAllocation.specificDepartments.length)
    if (space.primaryAllocation.specificDepartments && space.primaryAllocation.specificDepartments.length > 0) {
      
      space.primaryAllocation.specificDepartments.forEach(department => {
        console.log(department)
        if (department !== undefined) {
          spaceHasDepartments = true;
          const foundDepartment = scenario.departments.find(dep => dep._id.toString() === department)
          departmentsForSpace.push(foundDepartment);
        }
      })
    }
  } else {
    // console.log("SPECIFIC DEPARTMENT LENGTH: ", space.alternativeAllocation.specificDepartments.length)
    if (space.alternativeAllocation.specificDepartments && space.alternativeAllocation.specificDepartments.length > 0) {
      space.alternativeAllocation.specificDepartments.forEach(department => {
        if (department !== undefined) {
          spaceHasDepartments = true
          const foundDepartment = scenario.departments.find(dep => dep._id.toString() === department)
          departmentsForSpace.push(foundDepartment);
        }
      })
    }
  }

  let linkedAttributes = []
  let unlinkedAttributes = []
  
  scenario.attributes.forEach(scenarioAttribute => {
    // console.log("Scenario attribute: ", scenarioAttribute.name, " id: ", scenarioAttribute._id)
    if (space.attributes && space.attributes.length > 0) {
      // console.log("space has attributes")
      let foundMatch = false;
      space.attributes.forEach(thisSpaceAttribute => {
        // console.log("Currently looking at this attribute in space: ", thisSpaceAttribute.name, " id: ", thisSpaceAttribute._id)
        if (thisSpaceAttribute._id.toString() === scenarioAttribute._id.toString()) {
          // console.log("Match")
          linkedAttributes.push(thisSpaceAttribute);
          foundMatch = true;
        } 
      })

      if (foundMatch === false) {
        unlinkedAttributes.push(scenarioAttribute);  
      }
    } else {
      unlinkedAttributes.push(scenarioAttribute);
    }
  })

  const usesAdvancedPlanningMethod = scenario.designAssumptions.planningMethodology === "Advanced"
  let categoryUsesCoverage = false;
  if (scenario.workpoints) {
    if (scenario.workpoints.get(space.category)) {
      categoryUsesCoverage = scenario.workpoints.get(space.category).useCoverage
    }
  }

  let categoriesUsingWorkpointCoverage = [];
  if (scenario.workpoints) {
    scenario.workpoints.forEach((value, key) => {
      if (value.useCoverage) {
        categoriesUsingWorkpointCoverage.push(key);
      }
    });
  }

  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId); 

  // console.log("Needs advanced inputs:")
  // console.log(usesAdvancedPlanningMethod && categoryUsesCoverage && space.category !== 'Individual' && space.category !== 'Collaboration')

  // Render the page
  res.render("user/spaces/details", {
    projectId,
    space,
    scenario,
    scenarioId,
    spaceId,
    project,
    spaces,
    categoryMap,
    scenarioHasDepartments,
    spaceHasDepartments,
    departmentsForSpace,
    protect,
    program,
    linkedAttributes,
    unlinkedAttributes,
    needsAdvancedInputs: usesAdvancedPlanningMethod && categoryUsesCoverage && space.category !== 'Individual' && space.category !== 'Collaboration',
    categoriesUsingWorkpointCoverage,
    planningMethodology: scenario.designAssumptions.planningMethodology,
    isAssumptionPreset
  });

}));

// POST: Add a new attribute to a SPACE SPACE SPACE
app.post("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/newAttribute", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {  
  
  const { projectId, scenarioId, spaceId } = req.params;

  // Find the scenario by ID
  const scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  // Find the space within the scenario's spaces array
  const space = scenario.spaces.id(spaceId);
  if (!space) {
    return res.status(404).send("Space not found");
  }

   // Push the attribute to the attributes array and capture the added attribute's id
  const addedAttribute = space.attributes.push(req.body); // push returns the added element's _id in Mongoose
  const newAttributeId = space.attributes[addedAttribute - 1]._id; // Getting the newly added attribute's _id

  await scenario.save();

  res.json({ status: "success",  attributeId: newAttributeId })
}));

// New Attribute Page
app.get("/user/projects/:projectId/scenarios/:scenarioId/components/new", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;

  const project = await Project.findById(projectId)
  const scenario = await Scenario.findById(scenarioId)

  const { attributes } = scenario;
  let attributeCategories = []

  if (attributes) {
    attributes.forEach(a => {
      
      if (!attributeCategories.includes(a.category)) {
        attributeCategories.push(a.category);
      }
    })
  }

  // console.log("Attribute Categories: ", attributeCategories)

  res.render("user/attributes/new", { projectId, scenarioId, project, scenario, spaces: scenario.spaces, attributeCategories })
}))

// POST: Add a new attribute to a SCENARIO SCENARIO SCENARIO
app.post("/user/projects/:projectId/scenarios/:scenarioId/components", isLoggedIn, validateObjectIds, verifyUser, validateAttribute, catchAsync(async (req, res) => {
  console.log("Hit post route for attributes for assumptions");
  const { scenarioId, projectId } = req.params;

  // Find the scenario by ID
  const scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
      return res.status(404).send("Scenario not found");
  }

  const project = await Project.findById(projectId);

  // Check if the project exists
  if (!project) {
      return res.status(404).send("Project not found");
  }

  const newAttribute = new Attribute(req.body.attribute);

  scenario.attributes.push(newAttribute);

  const associatedSpacesInput = req.body.associatedSpaces || [];
  const associatedSpaceIds = new Set(associatedSpacesInput.includes('none') ? [] : associatedSpacesInput.map(id => id.toString()));

  // Iterate over each space to update its attributes
  scenario.spaces.forEach(space => {
      if (associatedSpaceIds.has(space._id.toString())) {
          let componentWithQty = newAttribute;
          componentWithQty.qty = req.body.attributeQuantities[space._id];
          space.attributes.push(componentWithQty);
      }
  });

  await scenario.save();

  if (project.master) {
      if (scenario.master === true) {
          if (scenario.designAssumptions.unitOfMeasurement === 'Square Feet') {
              return res.redirect(`/user/assumptions/default/squareFeet#attributes`);
          }
          if (scenario.designAssumptions.unitOfMeasurement === 'Square Meters') {
              return res.redirect(`/user/assumptions/default/squareMeters#attributes`);
          }
      }
      return res.redirect(`/user/assumptions/presets/${scenarioId}#attributes`);
  } else {
      if (scenario.flow === "Headcount") {
          return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`);
      } else {
          return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/area`);
      }
  }
}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/components/:componentId", isLoggedIn, validateObjectIds, verifyUser, validateAttribute, catchAsync(async (req, res) => {
  console.log("Hit put route for attributes for assumptions");
  console.log("Body: ", req.body)
  const { scenarioId, projectId, componentId } = req.params;

  // Find the scenario by ID and populate spaces
  const scenario = await Scenario.findById(scenarioId).populate('spaces');

  // Check if the scenario exists
  if (!scenario) {
      return res.status(404).send("Scenario not found");
  }

  const project = await Project.findById(projectId);

  // Check if the project exists
  if (!project) {
      return res.status(404).send("Project not found");
  }

  const component = scenario.attributes.id(componentId);

  // Check if the component exists
  if (!component) {
      return res.status(404).send("Component not found");
  }

  // Update the component with new data
  Object.assign(component, req.body.attribute);

  // Handle the case where no spaces are associated or the field is missing
  const associatedSpacesInput = req.body.associatedSpaces || [];
  const associatedSpaceIds = new Set(associatedSpacesInput.includes('none') ? [] : associatedSpacesInput.map(id => id.toString()));
  console.log("Associated space ids: ", associatedSpaceIds);

  // Iterate over each space to update its attributes
  scenario.spaces.forEach(space => {
      const existingIndex = space.attributes.findIndex(attr => attr._id.equals(componentId));

      if (associatedSpaceIds.has(space._id.toString())) {
          // If the space should have the component and it's not already associated, add it
          if (existingIndex === -1) {
              let componentWithQty = component;
              componentWithQty.qty = req.body.attributeQuantities[space._id];
              space.attributes.push(componentWithQty);
          } else {
              let existingComponent = space.attributes.find(att => att._id.toString() === componentId);
              existingComponent.qty = req.body.attributeQuantities[space._id];
          }
      } else {
          // If the space should not have the component but it's currently associated, remove it
          if (existingIndex !== -1) {
              space.attributes.splice(existingIndex, 1);
          }
      }
  });

  // Save the scenario document to persist changes
  await scenario.save();

  // Redirect based on project and scenario conditions
  if (project.master) {
      if (scenario.master === true) {
          const unitOfMeasurement = scenario.designAssumptions.unitOfMeasurement;
          if (unitOfMeasurement === 'Square Feet') {
              return res.redirect(`/user/assumptions/default/squareFeet#attributes`);
          }
          if (unitOfMeasurement === 'Square Meters') {
              return res.redirect(`/user/assumptions/default/squareMeters#attributes`);
          }
      }
      return res.redirect(`/user/assumptions/presets/${scenarioId}#attributes`);
  }
  if (scenario.flow === "Headcount") {
      return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`);
  } else {
      return res.redirect(`/user/projects/${projectId}/scenarios/${scenarioId}/area`);
  }
}));

// Component Edit Page
app.get("/user/projects/:projectId/scenarios/:scenarioId/components/:componentId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId, componentId } = req.params;

  const project = await Project.findById(projectId)
  const scenario = await Scenario.findById(scenarioId)

  const component = scenario.attributes.id(componentId);
  // console.log("Opening edit page for: ", component.name)
  // console.log("ID: ", component._id)

  const { attributes } = scenario;
  let attributeCategories = []

  if (attributes) {
    attributes.forEach(a => {
      
      if (!attributeCategories.includes(a.category)) {
        attributeCategories.push(a.category);
      }
    })
  }

  let linkedSpaces = [];
  
  scenario.spaces.forEach(space => {
    // console.log(space.name)
    if (space.attributes && space.attributes.length > 0) {
      space.attributes.forEach(spaceAttribute => {
        // console.log(spaceAttribute.name, ", ", spaceAttribute._id)

        if (spaceAttribute._id.toString() === component._id.toString()) {
          console.log(spaceAttribute)
          linkedSpaces.push(space);
        } 
      })
    }
  })

  // console.log("Linked Spaces")
  // console.log(linkedSpaces)

  // console.log("Attribute Categories: ", attributeCategories)

  res.render("user/attributes/details", { projectId, scenarioId, componentId, project, scenario, component, spaces: scenario.spaces, attributeCategories, linkedSpaces })
}));

// AJAX Component Get for Details Modal
app.get("/user/projects/:projectId/scenarios/:scenarioId/attributes/:attributeId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId, attributeId } = req.params;
  const scenario = await Scenario.findById(scenarioId);
  if (!scenario) {
      return res.status(404).json({ message: "Scenario not found" });
  }
  const attribute = scenario.attributes.find(attr => attr._id.equals(attributeId));
  if (!attribute) {
      return res.status(404).json({ message: "Attribute not found" });
  }
  const linkedSpaces = scenario.spaces.filter(space => space.attributes.some(attr => attr.equals(attributeId)));
  res.json({ ...attribute.toObject(), linkedSpaces });
}));

// Get Attribute Info From SCENARIO SCENARIO SCENARIO
app.get("/api/scenarios/:scenarioId/attributes/:attributeId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, attributeId } = req.params;

  // Find the scenario by ID
  const scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  const attribute = scenario.attributes.id(attributeId);
  if (!attribute) {
    return res.status(404).send("Attribute not found")
  }

  res.json({
    name: attribute.name,
    category: attribute.category,
    price: attribute.price,
    link: attribute.link,
    notes: attribute.notes
  })

}));

// Get Attribute Info From SPACE SPACE SPACE
app.get("/api/scenarios/:scenarioId/spaces/:spaceId/attributes/:attributeId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId, spaceId, attributeId } = req.params;

  // Find the scenario by ID
  const scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  // Find the space within the scenario's spaces array
  const space = scenario.spaces.id(spaceId);
  if (!space) {
    return res.status(404).send("Space not found");
  }

  const attribute = space.attributes.id(attributeId);
  if (!attribute) {
    return res.status(404).send("Attribute not found")
  }

  res.json({
    name: attribute.name,
    category: attribute.category,
    qty: attribute.qty,
    price: attribute.price,
    link: attribute.link,
    notes: attribute.notes
  })

}));

// DELETE: Remove attribute from a space
app.put("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/attributes/:attributeId/delete", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {  
  console.log("Hit delete attribute route")
  
  const { scenarioId, spaceId, attributeId } = req.params;
  
  // Find the scenario by ID
  const scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  // Find the space within the scenario's spaces array
  const space = scenario.spaces.id(spaceId);
  if (!space) {
    return res.status(404).send("Space not found");
  }

  const attribute = space.attributes.id(attributeId);
  if (!attribute) {
    return res.status(404).send("Attribute not found")
  }

  // Find the index of the attribute to be removed
  const attributeIndex = space.attributes.findIndex(attr => attr._id.toString() === attributeId);

  // Check if the attribute exists
  if (attributeIndex === -1) {
    return res.status(404).send("Attribute not found");
  }

  // Remove the attribute from the array
  space.attributes.splice(attributeIndex, 1);

  await scenario.save();

  res.json({ status: "success" })
}));

// DELETE: Remove attribute from a scenario
app.delete("/user/scenarios/:scenarioId/components/:attributeId", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {  
  console.log("Hit delete attribute route");
  
  const { scenarioId, attributeId } = req.params;
  
  // Find the scenario by ID
  const scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  // Find the attribute in the scenario's attributes array
  const attribute = scenario.attributes.id(attributeId);

  // Check if the attribute exists
  if (!attribute) {
    return res.status(404).send("Attribute not found");
  }


  // Remove the attribute from the scenario's attributes array
  scenario.attributes = scenario.attributes.filter(attr => !attr._id.equals(attributeId));

  // Iterate over each space and remove the attribute from its attributes array
  scenario.spaces.forEach(space => {
    space.attributes = space.attributes.filter(attr => !attr._id.equals(attributeId));
  });

  // Save the scenario to persist changes
  await scenario.save();

  res.json({ status: "success" });
}));

// PUT: Modify an existing attribute within a space
app.put("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/attributes/:attributeId", isLoggedIn, validateObjectIds, verifyUser, validateAttribute, catchAsync(async (req, res) => {  
  const { scenarioId, spaceId, attributeId } = req.params;
  
  // Find the scenario by ID
  const scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  // Find the space within the scenario's spaces array
  const space = scenario.spaces.id(spaceId);
  if (!space) {
    return res.status(404).send("Space not found");
  }

  const attribute = space.attributes.id(attributeId);
  if (!attribute) {
    return res.status(404).send("Attribute not found")
  }
  
  Object.assign(attribute, req.body);

  console.log("Updating space");
  // Save the scenario document
  await scenario.save();
  res.json({ status: "success" })
}));

// Update a specific space
app.put("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId", isLoggedIn, validateObjectIds, verifyUser, validateSpace, catchAsync(async (req, res) => {
  // console.log("Hit space put")
  // console.log(req.body)
  
  if(!req.body.space) throw new ExpressError('Invalid space', 400);

  if (req.body.space.category === "Collaboration" && !req.body.space.composition) {
    console.log("No composition provided")
    req.body.space.composition = 20
  }

  const { projectId, scenarioId, spaceId } = req.params;

  let program;
  if (req.query.program) {
    program = req.query.program;
  }

  // Find the scenario by ID
  let scenario = await Scenario.findById(scenarioId);
  const project = await Project.findById(projectId);
  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  // Find the space within the scenario's spaces array
  const space = scenario.spaces.id(spaceId);
  if (!space) {
    return res.status(404).send("Space not found");
  }

  // Check if the min and max size values are valid
  if (req.body.space.size.min && req.body.space.size.max) {
    if (req.body.space.size.min > 0 && req.body.space.size.max > 0) {
      if (req.body.space.size.min > req.body.space.size.max) {
        req.body.space.size.max = (req.body.space.size.min + 1);
      }
    }
  }

  if (req.body.space.onByDefault === 'false') {
    space.qty.initialQty = 0;
    space.qty.escalations = 0;
  }

  if (space.usePrimary === true && space.primaryAllocation.specificDepartments) {
    req.body.space.primaryAllocation.specificDepartments = space.primaryAllocation.specificDepartments
  }

  if (space.usePrimary === false && space.alternativeAllocation.specificDepartments) {
    req.body.space.alternativeAllocation.specificDepartments = space.alternativeAllocation.specificDepartments
  }

  req.body.space.size.unitOfMeasurement = scenario.designAssumptions.unitOfMeasurement
  // Update the properties of the space
  Object.assign(space, req.body.space);

  if (req.body.attributes) {
    // Clear space.attributes as a blank array
    space.attributes = [];
  
    // Iterate through each ID provided in req.body.attributes
    req.body.attributes.forEach(attributeId => {
      // Assuming scenario.attributes.id() is a method to find an attribute by its ID
      let attribute = scenario.attributes.id(attributeId);
  
      // Check if quantity for this attribute is provided
      let quantity = req.body.attributeQuantities[attributeId] || 1;
      console.log("Qty: ", quantity)
  
      // If attribute is found and quantity is provided, set the quantity and push to space.attributes
      if (attribute && quantity) {
        attribute.qty = quantity;
        space.attributes.push(attribute);
      }
    });
  } else {
    space.attributes = [];
  }
  
  await scenario.save();
  await calculator.updateCategoryOrder(scenarioId);

  // Check to see if these are an assumption preset or a scenario, if scenario calc program
  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);    

      // scenario = await Scenario.findById(scenarioId)

      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario = await Scenario.findById(scenarioId)

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      await calculator.calcProgramFromSeats(scenarioId);
    }
  } else {
    await calculator.exportCalculateWorkpoints(scenarioId);
    console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE EXCEPT FOR WORKPOINTS")
  }
  
  if (project.master) {
    if (scenario.master === true) {
      if (scenario.designAssumptions.unitOfMeasurement === 'Square Feet') {
        return res.redirect(
          `/user/assumptions/default/squareFeet?highlightSpace=${spaceId}`
        );
      }
      if (scenario.designAssumptions.unitOfMeasurement === 'Square Meters') {
        return res.redirect(
          `/user/assumptions/default/squareMeters?highlightSpace=${spaceId}`
        );
      }
    }
    return res.redirect(`/user/assumptions/presets/${scenarioId}?highlightSpace=${spaceId}`);
  }
  
  if (scenario.flow === "Headcount") {
    if (program === 'headcount') {
      return res.redirect(
        `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`
      );
    } else {
      return res.redirect(
        `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions?highlightSpace=${spaceId}`
      );
    }
    
  } else {
    if (program === 'area') {
      return res.redirect(
        `/user/projects/${projectId}/scenarios/${scenarioId}/area/program`
      );
    } else {
      return res.redirect(
        `/user/projects/${projectId}/scenarios/${scenarioId}/area#spaceLibrary`
      );
    }
  }
}));

// Escalations to Program
app.put("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/escalations", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if(!req.body.delta) throw new ExpressError('Invalid escalation delta', 400);     
  const { scenarioId, spaceId } = req.params;
  const { delta } = req.body; // expecting a 'delta' in the body which is either 1 or -1
  console.log("DELTA: ", delta);

  // Find the scenario by ID
  let scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    console.log("Scenario not found")
    return res.status(400).send("Scenario not found");
  }

  // Find the space within the scenario's spaces array
  const space = scenario.spaces.id(spaceId);
  if (!space) {
    console.log("Space not found")
    return res.status(400).send("Space not found");
  }

  if (typeof delta !== "number") {
    console.log("delta is messed up")
    return res.status(400).send("Invalid delta value");
  }

  if (delta < 0) {
    if ((space.qty.initialQty + space.qty.escalations + delta) < 1) {
      console.log("This makes the final qty less than 1...can't do that. ")
      return res.status(400).send("Invalid escalation amount");
    }
  }

  // Update the escalations for the space
  // Make sure escalations field exists and is a number
  space.qty.escalations = (space.qty.escalations || 0) + delta;

  scenario.markModified("spaces");

  await scenario.save();

  console.log("Made it to the flow funnel")

  if (scenario.flow === "Area") {
    await area.calculateProgram(scenarioId);
    // scenario = await Scenario.findById(scenarioId)

    // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

    // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

    // scenario = await Scenario.findById(scenarioId)

    // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
    // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
    // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

    // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
    // scenario.summaryStats.offices.shared = offices.shared.totalQty;
    // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

    // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
    // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

    // scenario.summaryStats.openCollabs.settings = openCollab.qty
    // scenario.summaryStats.openCollabs.seats = openCollab.seats
    
    // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
    // await scenario.save();
  } else {
    await calculator.calcProgramFromSeats(scenarioId);
  }

  console.log("Made it to the end of escalations")
  
  // Send back the updated space information
  res.json({
    success: true,
    spaceId: spaceId,
    escalations: space.escalations,
    finalQty: space.initialQty + space.escalations,
  });

}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/spaces/escalations/bulk", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if(!req.body.escalations || !Array.isArray(req.body.escalations)) {
    throw new ExpressError('Invalid escalations array', 400);
  }
  
  const { scenarioId } = req.params;
  const { escalations } = req.body;
  
  console.log("BULK ESCALATIONS: ", escalations);

  // Validate the escalations array structure
  for (let i = 0; i < escalations.length; i++) {
    const escalation = escalations[i];
    if (!escalation.spaceId || typeof escalation.delta !== "number") {
      return res.status(400).send(`Invalid escalation at index ${i}: missing spaceId or invalid delta`);
    }
  }

  // Find the scenario by ID
  let scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    console.log("Scenario not found");
    return res.status(400).send("Scenario not found");
  }

  // Track results and validate all spaces exist first
  const results = [];
  const spacesToUpdate = [];

  // First pass: validate all spaces exist and deltas are valid
  for (const escalation of escalations) {
    const { spaceId, delta } = escalation;
    
    // Find the space within the scenario's spaces array
    const space = scenario.spaces.id(spaceId);
    if (!space) {
      console.log(`Space ${spaceId} not found`);
      return res.status(400).send(`Space ${spaceId} not found`);
    }

    // Validate delta would not make final quantity less than 1
    if (delta < 0) {
      if ((space.qty.initialQty + space.qty.escalations + delta) < 1) {
        console.log(`Delta for space ${spaceId} would make final qty less than 1`);
        return res.status(400).send(`Invalid escalation amount for space ${spaceId}`);
      }
    }

    spacesToUpdate.push({ space, delta, spaceId });
  }

  // Second pass: apply all updates
  for (const { space, delta, spaceId } of spacesToUpdate) {
    // Update the escalations for the space
    space.qty.escalations = (space.qty.escalations || 0) + delta;
    
    results.push({
      spaceId: spaceId,
      escalations: space.qty.escalations,
      finalQty: space.qty.initialQty + space.qty.escalations,
    });
  }

  // Mark the spaces array as modified
  scenario.markModified("spaces");
  await scenario.save();

  console.log("Made it to the flow funnel");

  // Run the appropriate calculation based on flow type
  if (scenario.flow === "Area") {
    await area.calculateProgram(scenarioId);
  } else {
    await calculator.calcProgramFromSeats(scenarioId);
  }

  console.log("Made it to the end of bulk escalations");
  
  // Send back the updated space information
  res.json({
    success: true,
    results: results,
    totalSpacesUpdated: results.length
  });

}));

app.put("/user/projects/:projectId/scenarios/:scenarioId/collaborationAllocation", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {  
  console.log("HIT COLLAB COMP ROUTE")
  console.log(req.body.data)
  const { projectId, scenarioId } = req.params;
      
  // Find the scenario by ID
  let scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  const { data } = req.body

  data.forEach(s => {
    const spaceId = s.spaceId
    const composition = s.composition
    
    const space = scenario.spaces.id(spaceId)

    space.composition = composition
  })

  scenario.markModified("spaces")
  await scenario.save();

  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);
      // scenario = await Scenario.findById(scenarioId)

      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario = await Scenario.findById(scenarioId)

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      await calculator.calcProgramFromSeats(scenarioId);
    }
  } else {
    console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
  }

  // Send back the updated space information
  res.json({
    success: true,
    projectId: projectId,
    scenarioId: scenarioId
  });

}));

// Update Collaboration Composition for a space
app.put("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/collaborationAllocation", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if(!req.body.composition) throw new ExpressError('Invalid composition', 400);   
  console.log("HIT COLLAB COMP ROUTE")
  console.log(req.body)
  const { projectId, scenarioId, spaceId } = req.params;
      
  // Find the scenario by ID
  let scenario = await Scenario.findById(scenarioId);

  // Check if the scenario exists
  if (!scenario) {
    return res.status(404).send("Scenario not found");
  }

  // Find the space within the scenario's spaces array
  const space = scenario.spaces.id(spaceId);
  if (!space) {
    return res.status(404).send("Space not found");
  }

  if (!space.composition) {
    space.composition = 0
  }

  space.composition = req.body.composition;
  
  // Save the updated scenario
  await scenario.save();

  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);
      // scenario = await Scenario.findById(scenarioId)

      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario = await Scenario.findById(scenarioId)

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      await calculator.calcProgramFromSeats(scenarioId);
    }
  } else {
    console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
  }

  // Send back the updated space information
  res.json({
    success: true,
    projectId: projectId,
    scenarioId: scenarioId,
    spaceId: spaceId,
  });

}));

// Toggle On-by-Default
app.put("/user/projects/:projectId/scenarios/:scenarioId/spaces/:spaceId/toggleOnByDefault", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  
  if (req.body.onByDefault === undefined) {
    throw new ExpressError('Invalid on-by-default', 400);
  }

  const { projectId, scenarioId, spaceId } = req.params;
  const { onByDefault } = req.body;

  console.log(
    `Received request with projectId: ${projectId}, scenarioId: ${scenarioId}, spaceId: ${spaceId}, onByDefault: ${onByDefault}`
  );

  // Find the master scenario
  let scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Master scenario not found" });
  }

  // Find the space within the scenario
  const space = scenario.spaces.id(spaceId);
  if (space) {
    space.onByDefault = onByDefault;
    await scenario.save();

    // Check to see if these are an assumption preset or a scenario, if scenario calc program
    const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

    if (!isAssumptionPreset) {
      if (scenario.flow === "Area") {
        await area.calculateProgram(scenarioId);
        // scenario = await Scenario.findById(scenarioId)

        // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

        // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

        // scenario = await Scenario.findById(scenarioId)

        // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
        // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
        // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

        // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
        // scenario.summaryStats.offices.shared = offices.shared.totalQty;
        // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

        // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
        // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

        // scenario.summaryStats.openCollabs.settings = openCollab.qty
        // scenario.summaryStats.openCollabs.seats = openCollab.seats
        
        // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
        // await scenario.save();
      } else {
        await calculator.calcProgramFromSeats(scenarioId);
      }
    } else {
      console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
    }

    res.json({ status: "success" });
  } else {
    res.json({ status: "error", message: "Space not found within the scenario" });
  }

}));

app.get("/user/scenarios/:scenarioId/occupancyPlanner", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  let hasPolicySurvey;
  if (scenario.policySurvey.policy) {
    hasPolicySurvey = true
  } else {
    hasPolicySurvey = false
  }

  const project = await Project.findOne({ scenarios: scenarioId });
  
  if (!project) {
    req.flash('error', 'Project not found.');
    return res.redirect('/user/projects');
  }
  
  res.render("user/occupancyPlanner/survey.ejs", {hasPolicySurvey, scenarioId, currentSelectedPolicy: scenario.policySurvey.policy ? scenario.policySurvey.policy : '', isMasterProject: project.master === true, flow: scenario.flow, projectId: project._id });
}))

app.put("/user/scenarios/:scenarioId/occupancyPlanner/fullyAssigned", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  
  // Find the master scenario
  let scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  scenario.defaultSeating.dsr = 1;
  scenario.defaultSeating.percentAssigned = 100

  await scenario.save();

  // Check to see if these are an assumption preset or a scenario, if scenario calc program
  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);
      // scenario = await Scenario.findById(scenarioId)

      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario = await Scenario.findById(scenarioId)

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      scenario = await Scenario.findById(scenarioId).populate("departments");
      await departments.setupDepartmentSeats(scenario.departments, scenario);
      await scenario.save();
      await calculator.calcProgramFromSeats(scenarioId);
    }
  } else {
    console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
  }

  const project = await Project.findOne({ scenarios: scenarioId });
  
  if (!project) {
    req.flash('error', 'Project not found.');
    return res.redirect('/user/projects');
  }

  if (project.master === true) {
    return res.redirect(`/user/assumptions/presets/${scenarioId}`)
  }

  if (scenario.flow === 'Headcount') {
    return res.redirect(`/user/projects/${project._id}/scenarios/${scenarioId}/headcount/seats`)
  } else {
    return res.redirect(`/user/projects/${project._id}/scenarios/${scenarioId}/area`)
  }
}))

app.put("/user/scenarios/:scenarioId/occupancyPlanner", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { shorthand } = req.body;
  const { scenarioId } = req.params;

  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  scenario.policySurvey.policy = shorthand;

  console.log("shorthand")
  console.log(shorthand)

  if (shorthand === "specificDaysAndMinDays" || shorthand === "specificDaysOnly") {
    if (scenario.policySurvey.inputs.shifts.length === 0) {
      console.log("Need to create first shift")
      const shift = {
        portion: 100,
        mon: false,
        tues: false,
        wed: false,
        thur: false,
        fri: false
      }

      scenario.policySurvey.inputs.shifts.push(shift) 
    } else {
      console.log("First shift already exists")
    }
  }

  await scenario.save();
  
  res.json({ status: "success" });
}))

app.get("/user/scenarios/:scenarioId/occupancyPlanner/retrieveCalculationMethods", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;

  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  let viableMethods;
  if (scenario.policySurvey.policy) {
    const { policy } = scenario.policySurvey

    console.log("Policy: ", policy)
    
    
    if (policy === "fullTimeInOffice") {
      viableMethods = {
        recommended: [
          {
            shortName: '100% Assigned',
            sharing: 'None',
            description: 'Traditional office planning with no seat sharing (1:1 Sharing Ratio)',
            needsMoreData: false,
            pros: [
              "Less likely to ever run out of seats",
                "Simplicity", 
                "Perceived value some attribute to having their own seat"
            ],  
            cons: [
              "Not space efficient, expensive", 
              "Less internal mobility in the office"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/fullyAssigned?_method=PUT`
          },
          {
            shortName: 'Beta Distribution Model',
            sharing: 'Low to Moderate',
            description: 'Even with a fully in-office policy, few organizations approach 100% in-office attendance on average. As a result, there can be room for a low amount of desk sharing for some or all of the employee population.',
            needsMoreData: true,
            dataRequirements: 'While exact data is not required, employee show-up rate data to the office is invaluable.',
            pros: ["More space efficient", "Promotes activity-based working"],  
            cons: [
              "Possibility of running out of seats",
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/fullTimeInOffice/betaDistribution` 
          },
          {
            shortName: 'Peak Occupancy Planning',
            sharing: 'Low to Aggressive',
            description: 'Plan seating requirements around empirical or expected attendance peaks in the office',
            needsMoreData: true,
            dataRequirements: 'Existing office peak attendance data is recommended, either overall or broken out by day of the week.',
            pros: ["Might be more representative of the days you really need to plan for"],  
            cons: [
              "Not a reliable calculation method if the policy is new and lacks data", 
              "Historical peak attendance data may not be indicative of future attendance data",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days", 
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/peakAttendance`
          } 
        ],

        notRecommended: []
      }
    }

    if (policy === "fullEmployeeChoice") {
      viableMethods = {
        recommended: [
          {
            shortName: 'Peak Occupancy Planning',
            sharing: 'Low to Aggressive',
            description: 'Plan seating requirements around empirical or expected attendance peaks in the office',
            needsMoreData: true,
            dataRequirements: 'Existing office peak attendance data is recommended, either overall or broken out by day of the week.',
            pros: ["Might be more representative of the days you really need to plan for"],  
            cons: [
              "Not a reliable calculation method if the policy is new and lacks data", 
              "Historical peak attendance data may not be indicative of future attendance data",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days", 
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/peakAttendance`
          }, 
          {
            shortName: 'Employee Segmentation by WFH Preference',
            sharing: 'Low to Aggressive',
            description: 'Perhaps the best way to arrive at seating requirements retroactively through survey data or benchmark data, estimate expected attendance peaks by overall work-from-home preferences and day of the week preferences.',
            needsMoreData: true,
            dataRequirements: 'While exact data is not required, employee preference data is preferred over using benchmark data.',
            pros: ["Safer approach if the policy is new", "Data can be gathered retroactively", "More benchmark data available"],  
            cons: [
              "Self-reported employee preference data can be unreliable",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days",
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/fullEmployeeChoice/employeeSegmentation`
          }
        ],

        notRecommended: [
          {
            shortName: '100% Assigned',
            sharing: 'None',
            description: 'Traditional office planning with no seat sharing (1:1 Sharing Ratio)',
            needsMoreData: false,
            pros: [
              "Less likely to ever run out of seats",
              "Perceived value some attribute to having their own seat"
            ],  
            cons: [
              "Not space efficient, expensive",
              "Less internal mobility in the office"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/fullyAssigned?_method=PUT`
          }
        ]
      }
    }

    if (policy === "specificDaysOnly") {
      viableMethods = {
        recommended: [
          {
            shortName: 'Anchor Days + Employee Segmentation by WFH Preference',
            sharing: 'Low to Aggressive',
            description: 'Perhaps the best way to arrive at seating requirements retroactively through survey data or benchmark data, estimate expected attendance peaks by overall work-from-home preferences and day of the week preferences.',
            needsMoreData: true,
            dataRequirements: 'While exact data is not required, employee preference data is preferred over using benchmark data.',
            pros: [
              "Safer approach if the policy is new", 
              "Data can be gathered retroactively", 
              "More benchmark data available"
            ],  
            cons: [
              "Self-reported employee preference data can be unreliable",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days",
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/specificDaysOnly/employeeSegmentation`
          },
          {
            shortName: 'Peak Occupancy Planning',
            sharing: 'Low to Aggressive',
            description: 'Plan seating requirements around empirical or expected attendance peaks in the office',
            needsMoreData: true,
            dataRequirements: 'Existing office peak attendance data is recommended, either overall or broken out by day of the week.',
            pros: ["Might be more representative of the days you really need to plan for"],  
            cons: [
              "Not a reliable calculation method if the policy is new and lacks data", 
              "Historical peak attendance data may not be indicative of future attendance data",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days", 
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/peakAttendance`
          }
          
        ],

        notRecommended: [
          {
            shortName: '100% Assigned',
            sharing: 'None',
            description: 'Traditional office planning with no seat sharing (1:1 Sharing Ratio)',
            needsMoreData: false,
            pros: ["Less likely to ever run out of seats", "Perceived value some attribute to having their own seat"],  
            cons: ["Not space efficient, expensive", "Less internal mobility in the office"],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/fullyAssigned?_method=PUT`
          }
        ]
      }
    }

    if (policy === "minDays") {
      viableMethods = {
        recommended: [
          {
            shortName: 'Employee Segmentation by WFH Preference',
            sharing: 'Low to Aggressive',
            description: 'Perhaps the best way to arrive at seating requirements retroactively through survey data or benchmark data',
            needsMoreData: true,
            dataRequirements: 'While exact data is not required, employee preference data .',
            pros: [
              "Safer approach if the policy is new", 
              "Data can be gathered retroactively", 
              "More benchmark data available"
            ],  
            cons: [
              "Self-reported employee preference data can be unreliable",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days", 
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/minDays/employeeSegmentation`
          },
          {
            shortName: 'Peak Occupancy Planning',
            sharing: 'Low to Aggressive',
            description: 'Plan seating requirements around empirical or expected attendance peaks in the office',
            needsMoreData: true,
            dataRequirements: 'Existing office peak attendance data is recommended, either overall or broken out by day of the week.',
            pros: ["Might be more representative of the days you really need to plan for"],  
            cons: [
              "Not a reliable calculation method if the policy is new and lacks data", 
              "Historical peak attendance data may not be indicative of future attendance data",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days", 
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/peakAttendance`
          }
          
        ],

        notRecommended: [
          {
            shortName: '100% Assigned',
            sharing: 'None',
            description: 'Traditional office planning with no seat sharing (1:1 Sharing Ratio)',
            needsMoreData: false,
            pros: [
              "Less likely to ever run out of seats",
              "Perceived value some attribute to having their own seat"
            ],  
            cons: [
              "Not space efficient, expensive",
              "Less internal mobility in the office"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/fullyAssigned?_method=PUT`
          }
        ]
      }
    }

    if (policy === "specificDaysAndMinDays") {
      viableMethods = {
        recommended: [
          {
            shortName: 'Anchor Days + Employee Segmentation by WFH Preference',
            sharing: 'Low to Aggressive',
            description: 'Perhaps the best way to arrive at seating requirements retroactively through survey data or benchmark data, estimate expected attendance peaks by overall work-from-home preferences and day of the week preferences.',
            needsMoreData: true,
            dataRequirements: 'While exact data is not required, employee preference data is preferred over using benchmark data.',
            pros: [
              "Safer approach if the policy is new", 
              "Data can be gathered retroactively", 
              "More benchmark data available"
            ],  
            cons: [
              "Self-reported employee preference data can be unreliable",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days",
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/specDaysMinDays/employeeSegmentation`
          },
          {
            shortName: 'Peak Occupancy Planning',
            sharing: 'Low to Aggressive',
            description: 'Plan seating requirements around empirical or expected attendance peaks in the office',
            needsMoreData: true,
            dataRequirements: 'Existing office peak attendance data is recommended, either overall or broken out by day of the week.',
            pros: ["Might be more representative of the days you really need to plan for"],  
            cons: [
              "Not a reliable calculation method if the policy is new and lacks data", 
              "Historical peak attendance data may not be indicative of future attendance data",
              "Possibility of running out of seats",
              "Potential for too many seats on non-peak days", 
              "Change management if switching to unassigned seating"
            ],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/peakAttendance`
          }
          
        ],

        notRecommended: [
          {
            shortName: '100% Assigned',
            sharing: 'None',
            description: 'Traditional office planning with no seat sharing (1:1 Sharing Ratio)',
            needsMoreData: false,
            pros: ["Less likely to ever run out of seats", "Perceived value some attribute to having their own seat"],  
            cons: ["Not space efficient, expensive", "Less internal mobility in the office"],
            url: `/user/scenarios/${scenarioId}/occupancyPlanner/fullyAssigned?_method=PUT`
          }
        ]
      }
    }

  }

  res.json({viableMethods})
}));

// Calculation Pages


////////////////////// 
// Beta Distribution
//////////////////////

//// Beta Distribution
app.get("/user/scenarios/:scenarioId/occupancyPlanner/fullTimeInOffice/betaDistribution", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }
  
  res.render("user/occupancyPlanner/betaDistribution.ejs", { scenarioId, currentSelectedPolicy: scenario.policySurvey.policy ? scenario.policySurvey.policy : '', policySurvey: scenario.policySurvey, planningMethodology: scenario.designAssumptions.planningMethodology });
}))

//// Save Beta Distribution Inputs
app.put("/user/scenarios/:scenarioId/occupancyPlanner/fullTimeInOffice/betaDistribution/save", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  const { avgShowUp, sdShowUp, riskThreshold } = req.body;

  scenario.policySurvey.inputs.avgShowUp = avgShowUp
  scenario.policySurvey.inputs.sdShowUp = sdShowUp
  scenario.policySurvey.inputs.riskThreshold = riskThreshold

  await scenario.save();
  
  res.json({ status: "success" });
})) 

//// Calculate Beta Distribution
app.post("/user/scenarios/:scenarioId/occupancyPlanner/fullTimeInOffice/betaDistribution/calculate", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  
  console.log("Body: ", req.body);

  let { avgShowUp, sdShowUp, riskThreshold } = req.body;

  // Input Validation
  if (avgShowUp <= 0 || avgShowUp >= 100) {
    return res.status(400).json({ error: 'Average show-up rate must be between 0 and 100.' });
  }
  if (sdShowUp <= 0 || sdShowUp >= 100) {
    return res.status(400).json({ error: 'Standard deviation must be between 0 and 100.' });
  }
  if (riskThreshold <= 0 || riskThreshold >= 100) {
    return res.status(400).json({ error: 'Risk threshold must be between 0 and 100.' });
  }
  

  // Convert percentages to decimals
  avgShowUp = avgShowUp / 100;
  sdShowUp = sdShowUp / 100;
  riskThreshold = riskThreshold / 100;

  const variance = Math.pow(sdShowUp, 2);
  const temp = (avgShowUp * (1 - avgShowUp) / variance) - 1;

  const alpha = avgShowUp * temp;
  const beta = (1 - avgShowUp) * temp;

  // Check if alpha and beta are positive
  if (alpha <= 0 || beta <= 0) {
    return res.status(400).json({ error: 'Invalid alpha or beta parameters calculated.' });
  }

  // Calculate the planning show-up rate
  const planningShowUp = jStat.beta.inv(riskThreshold, alpha, beta);

  // Check if planningShowUp is a valid number
  if (isNaN(planningShowUp) || planningShowUp <= 0 || planningShowUp >= 1) {
    return res.status(400).json({ error: 'Invalid planning show-up rate calculated.' });
  }

  const sharingRatio = 1 / planningShowUp;

  // console.log("Sharing Ratio: ", sharingRatio)

  // Convert planningShowUp back to percentage for output
  const planningShowUpPercentage = planningShowUp * 100;

  // console.log("Planning Show Up: ",planningShowUpPercentage)

  res.json({ planningShowUp: Math.round(planningShowUpPercentage), sharingRatio: sharingRatio.toFixed(2), alpha, beta });
}));

////////////////////// 
// Peak Attendance
//////////////////////
app.get("/user/scenarios/:scenarioId/occupancyPlanner/peakAttendance", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  // if (!scenario.policySurvey.inputs.dotwPeak.mon.include) {
  //   console.log("dotwPeak info missing")
  //   scenario.policySurvey.inputs.dotwPeak.mon = {include: true, value: 60}
  //   scenario.policySurvey.inputs.dotwPeak.tues = {include: true, value: 60}
  //   scenario.policySurvey.inputs.dotwPeak.wed = {include: true, value: 60}
  //   scenario.policySurvey.inputs.dotwPeak.thur = {include: true, value: 60}
  //   scenario.policySurvey.inputs.dotwPeak.fri = {include: true, value: 60}
  // }

  // await scenario.save();

  // console.log("******************************")
  // console.log("******************************")
  // console.log("******************************")
  // console.log("Policy Survey Inputs On Render: ", scenario.policySurvey.inputs)
  
  res.render("user/occupancyPlanner/peakAttendance.ejs", { scenarioId, policySurvey: scenario.policySurvey, planningMethodology: scenario.designAssumptions.planningMethodology });
}))

app.put("/user/scenarios/:scenarioId/occupancyPlanner/peakAttendance/save", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("*******************************")
  console.log("Hit save peak attendance inputs")
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  console.log("Body: ", req.body)

  if (!req.body.currentMethod && !req.body.packagedData) {
    return res.json({ status: "error", message: "Missing required inputs" });
  }

  const { packagedData, currentMethod } = req.body

  // console.log("Unpacked packaged data: ", packagedData)
  // console.log("Current Method: ", currentMethod)

  if (currentMethod === 'dotwPeak') {
    console.log("Current method is dotwPeak")
    scenario.policySurvey.inputs.dotwPeak.mon = packagedData['mon']
    scenario.policySurvey.inputs.dotwPeak.tues = packagedData['tues']
    scenario.policySurvey.inputs.dotwPeak.wed = packagedData['wed']
    scenario.policySurvey.inputs.dotwPeak.thur = packagedData['thur']
    scenario.policySurvey.inputs.dotwPeak.fri = packagedData['fri']
  } else {
    scenario.policySurvey.inputs.rawPeak = packagedData['overallPeak']
  }

  console.log("Scenario.policySurvey.inputs: ", scenario.policySurvey.inputs)

  await scenario.save();

  res.json({status: "success"})
}))

////////////////////// 
// Specific Days Only
//////////////////////
app.get("/user/scenarios/:scenarioId/occupancyPlanner/specificDaysOnly/employeeSegmentation", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("********************************")
  console.log("HIT GET EMPLOYEE SEGMENTATION")
  console.log("********************************")
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  let shifts;
  if (scenario.policySurvey.inputs.shifts && scenario.policySurvey.inputs.shifts.length > 0) {
    // console.log("Shifts exist")
    shifts = scenario.policySurvey.inputs.shifts
  } else {
    // console.log("No shifts currently...creating one")
    const firstShift = new Shift({
      portion: 100, 
      mon: true, 
      tues: true, 
      wed: true, 
      thur: true, 
      fri: true
    })

    scenario.policySurvey.inputs.shifts.push(firstShift)
    await scenario.save();
  }

  console.log("Has Shift: ", scenario.policySurvey.hasShift)

  const { zeroDays, oneDay, twoDays, threeDays, fourDays, fiveDays } = scenario.policySurvey.inputs.wfhPreference

  const weightedAverageDays = (0 * zeroDays / 100 + 1 * oneDay / 100 + 2 * twoDays / 100 + 3 * threeDays / 100 + 4 * fourDays / 100 + 5 * fiveDays / 100).toFixed(2)
  
  res.render("user/occupancyPlanner/empSeg_specDays.ejs", { scenarioId, policySurvey: scenario.policySurvey, weightedAverageDays, planningMethodology: scenario.designAssumptions.planningMethodology });
}))

// Save Assumptions, Return Sharing Ratio
app.put("/user/scenarios/:scenarioId/occupancyPlanner/specificDaysOnly/employeeSegmentation/save", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("********************************")
  console.log("HIT SAVE EMPLOYEE SEGMENTATION")
  console.log("********************************")
  
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  if (!req.body.data) {
    return res.json({ status: "error", message: "Required body not found" });
  }

  // console.log("************")
  // console.log("************")
  // console.log("************")
  // console.log("Body:")
  // console.log(req.body.data)
  // console.log("************")
  // console.log("************")
  // console.log("************")
  const { wfhPreference, shifts } = req.body.data
  const hasShift = req.body.data.hasShift === true
  const compliance = Number(req.body.data.compliance)

  console.log("Compliance: ", compliance)

  console.log("hasShift from req.body: ", hasShift)
  console.log("hasShift Variable Type: ", typeof hasShift)

  scenario.policySurvey.hasShift = hasShift;
  scenario.policySurvey.inputs.wfhPreference = wfhPreference;
  scenario.policySurvey.inputs.shifts = shifts
  scenario.policySurvey.inputs.compliance = compliance

  await scenario.save();

  // Calculate occupancy data using controller
  const outputData = occupancyPlanner.calculateOccupancyData_employeeSegmentationSpecificDaysOnly(wfhPreference, shifts, hasShift, compliance);

  res.json({ outputData });
}))

////////////////////// 
// Min Days Only
//////////////////////
app.get("/user/scenarios/:scenarioId/occupancyPlanner/minDays/employeeSegmentation", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("********************************")
  console.log("Hit GET: Min Days")
  console.log("********************************")
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  const { zeroDays, oneDay, twoDays, threeDays, fourDays, fiveDays } = scenario.policySurvey.inputs.wfhPreference

  const weightedAverageDays = (0 * zeroDays / 100 + 1 * oneDay / 100 + 2 * twoDays / 100 + 3 * threeDays / 100 + 4 * fourDays / 100 + 5 * fiveDays / 100).toFixed(2)
  
  res.render("user/occupancyPlanner/empSeg_minDays.ejs", { scenarioId, policySurvey: scenario.policySurvey, weightedAverageDays, planningMethodology: scenario.designAssumptions.planningMethodology });
}))

// Save Assumptions, Return Sharing Ratio
app.put("/user/scenarios/:scenarioId/occupancyPlanner/minDays/employeeSegmentation/save", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("********************************")
  console.log("Hit SAVE Min Days Employee Segmentation")
  console.log("********************************")
  
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  if (!req.body.data) {
    return res.json({ status: "error", message: "Required body not found" });
  }

  const { wfhPreference } = req.body.data
  const compliance = Number(req.body.data.compliance)

  console.log("Compliance: ", compliance)
  const minDays = Number(req.body.data.minDays)
  console.log("Min Days: ", minDays)

  scenario.policySurvey.inputs.wfhPreference = wfhPreference;
  scenario.policySurvey.inputs.compliance = compliance
  scenario.policySurvey.inputs.minDays = minDays

  await scenario.save();

  const outputData = occupancyPlanner.calculateOccupancyData_employeeSegmentationMinDays(
    wfhPreference, compliance, minDays
  );

  res.json({outputData})
}))

////////////////////// 
// Min Days PLUS Spec Days
//////////////////////
app.get("/user/scenarios/:scenarioId/occupancyPlanner/specDaysMinDays/employeeSegmentation", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("********************************")
  console.log("Hit GET: Min Days")
  console.log("********************************")
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  const { zeroDays, oneDay, twoDays, threeDays, fourDays, fiveDays } = scenario.policySurvey.inputs.wfhPreference

  const weightedAverageDays = (0 * zeroDays / 100 + 1 * oneDay / 100 + 2 * twoDays / 100 + 3 * threeDays / 100 + 4 * fourDays / 100 + 5 * fiveDays / 100).toFixed(2)

  let maxSpecifiedDays = 0
  for (let i = 0; i < scenario.policySurvey.inputs.shifts.length; i++) {
    const subtotal = scenario.policySurvey.inputs.shifts[i]['mon'] + scenario.policySurvey.inputs.shifts[i]['tues'] + scenario.policySurvey.inputs.shifts[i]['wed'] + scenario.policySurvey.inputs.shifts[i]['thur'] + scenario.policySurvey.inputs.shifts[i]['fri']
    if (subtotal > maxSpecifiedDays) {
      maxSpecifiedDays = subtotal
    }
  }

  console.log("Policy Survey:")
  console.log(scenario.policySurvey)
  
  res.render("user/occupancyPlanner/empSeg_specDaysMinDays.ejs", { scenarioId, policySurvey: scenario.policySurvey, weightedAverageDays, maxSpecifiedDays, planningMethodology: scenario.designAssumptions.planningMethodology });
}))


// Save Assumptions, Return Sharing Ratio
app.put("/user/scenarios/:scenarioId/occupancyPlanner/specificDaysMinDays/employeeSegmentation/save", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("********************************")
  console.log("HIT SAVE EMPLOYEE SEGMENTATION")
  console.log("********************************")
  
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  if (!req.body.data) {
    return res.json({ status: "error", message: "Required body not found" });
  }

  const { wfhPreference, shifts } = req.body.data
  const hasShift = req.body.data.hasShift === true
  const compliance = Number(req.body.data.compliance)
  const minDays = Number(req.body.data.minDays)

  scenario.policySurvey.hasShift = hasShift;
  scenario.policySurvey.inputs.wfhPreference = wfhPreference;
  scenario.policySurvey.inputs.shifts = shifts;
  scenario.policySurvey.inputs.compliance = compliance;
  scenario.policySurvey.inputs.minDays = minDays;

  await scenario.save();

  // Grab the respective probabilities for non-required edge/middle days
  // NOTE: 6 Day Options are by WFH days, NOT in-office days
  // [numMiddleDays][numEdgeDays]

  // In your route handler:
  const outputData = occupancyPlanner.calculateOccupancyData_employeeSegmentationSpecificDaysMinDays(
    wfhPreference, shifts, hasShift, compliance, minDays
  );

  // console.log("Hit save assumptions for specific day policy")
  // console.log("Body: ", req.body)

  res.json({outputData})
}))

////////////////////// 
// Full Employee Choice
//////////////////////
app.get("/user/scenarios/:scenarioId/occupancyPlanner/fullEmployeeChoice/employeeSegmentation", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("********************************")
  console.log("Hit GET: Employee Choice")
  console.log("********************************")
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  const { zeroDays, oneDay, twoDays, threeDays, fourDays, fiveDays } = scenario.policySurvey.inputs.wfhPreference

  const weightedAverageDays = (0 * zeroDays / 100 + 1 * oneDay / 100 + 2 * twoDays / 100 + 3 * threeDays / 100 + 4 * fourDays / 100 + 5 * fiveDays / 100).toFixed(2)

  res.render("user/occupancyPlanner/empSeg_empChoice.ejs", { scenarioId, policySurvey: scenario.policySurvey, weightedAverageDays, planningMethodology: scenario.designAssumptions.planningMethodology });
}))

app.put("/user/scenarios/:scenarioId/occupancyPlanner/fullEmployeeChoice/employeeSegmentation/save", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("********************************")
  console.log("HIT SAVE EMPLOYEE CHOICE")
  console.log("********************************")
  
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  if (!req.body.data) {
    return res.json({ status: "error", message: "Required body not found" });
  }

  const { wfhPreference } = req.body.data
  scenario.policySurvey.inputs.wfhPreference = wfhPreference;
  await scenario.save();

  // Grab the respective probabilities for non-required edge/middle days
  // NOTE: 6 Day Options are by WFH days, NOT in-office days
  // [numMiddleDays][numEdgeDays]

  // In your route handler:
  const outputData = occupancyPlanner.calculateOccupancyData_employeeSegmentationFullEmployeeChoice(wfhPreference);

  // console.log("Hit save assumptions for specific day policy")
  // console.log("Body: ", req.body)

  res.json({outputData})
}))


// Save Policy Variation
app.put("/user/scenarios/:scenarioId/occupancyPlanner/savePolicyVariation", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  if (!req.body.policyVariation) {
    return res.json({ status: "error", message: "Missing policy variation" });
  }

  scenario.policySurvey.policyVariation = req.body.policyVariation

  await scenario.save();

  res.json({status: "success"})
}))

//// Save sharing ratio to scenario object
app.put("/user/scenarios/:scenarioId/occupancyPlanner/saveSharingRatio", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  
  // Find the master scenario
  let scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  console.log("Body: ", req.body);
  const {sharingRatio} = req.body;

  scenario.defaultSeating.dsr = sharingRatio;

  await scenario.save();

  // Check to see if these are an assumption preset or a scenario, if scenario calc program
  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);
      // scenario = await Scenario.findById(scenarioId)

      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario = await Scenario.findById(scenarioId)

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      scenario = await Scenario.findById(scenarioId).populate("departments");
      await departments.setupDepartmentSeats(scenario.departments, scenario);
      await scenario.save();
      await calculator.calcProgramFromSeats(scenarioId);
    }
  } else {
    console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
  }

  const project = await Project.findOne({ scenarios: scenarioId });
  
  if (!project) {
    req.flash('error', 'Project not found.');
    return res.redirect('/user/projects');
  }

  // if (project.master === true) {
  //   res.redirect(`/user/assumptions/presets/${scenarioId}`)
  // } else {
  //   if (scenario.flow === "Headcount") {
  //     res.redirect(`user/projects/${project._id}/scenarios/${scenarioId}/headcount/seats`)
  //   } else {
  //     res.redirect(`user/projects/${project._id}/scenarios/${scenarioId}/area/assumptions`)
  //   } 

  // }

  console.log("Project found: ", project)

  // Part 2 Redirect to either preset page or assumption page
  res.json({ status: "success", projectId: project._id, isMasterProject: project.master === true, flow: scenario.flow });
}));

//// Save planning show-up to scenario object
//// Save sharing ratio to scenario object
app.put("/user/scenarios/:scenarioId/occupancyPlanner/savePlanningShowUp", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  
  // Find the master scenario
  let scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  console.log("Body: ", req.body);
  const {planningShowUp} = req.body;

  scenario.designAssumptions.planningShowUpRate = planningShowUp;



  if (scenario.workpoints.get("Individual").useCoverage === true) {
    const dsr = Math.max(1,Math.round(1 / (((scenario.workpoints.get("Individual").workpointCoverageIndex / 100) / (scenario.workpoints.get("Individual").efficiency / 100)) * (Number(planningShowUp) / 100)) * 100) / 100);
    scenario.defaultSeating.dsr = dsr

    console.log("DSR: ", dsr)
  } else {
    console.log("Not using coverage for individual")
  }

  await scenario.save();

  // Check to see if these are an assumption preset or a scenario, if scenario calc program
  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);
      
      // scenario = await Scenario.findById(scenarioId)

      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario = await Scenario.findById(scenarioId)

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      scenario = await Scenario.findById(scenarioId).populate("departments");
      await departments.setupDepartmentSeats(scenario.departments, scenario);
      await scenario.save();
      await calculator.calcProgramFromSeats(scenarioId);
    }
  } else {
    console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
  }

  const project = await Project.findOne({ scenarios: scenarioId });

  // console.log("Project found: ", project)

  console.log("Project ID: ", project ? project._id.toString() : "No project found")
  
  if (!project) {
    req.flash('error', 'Project not found.');
    return res.redirect('/user/projects');
  }

  // if (project.master === true) {
  //   res.redirect(`/user/assumptions/presets/${scenarioId}`)
  // } else {
  //   if (scenario.flow === "Headcount") {
  //     res.redirect(`user/projects/${project._id}/scenarios/${scenarioId}/headcount/seats`)
  //   } else {
  //     res.redirect(`user/projects/${project._id}/scenarios/${scenarioId}/area/assumptions`)
  //   } 

  // }

  // Part 2 Redirect to either preset page or assumption page
  res.json({ status: "success", projectId: project._id.toString(), isMasterProject: project.master === true, flow: scenario.flow });
}));

///////////////////////
// Workpoint Stuff
///////////////////////
app.get("/users/scenarios/:scenarioId/grabWorkpointCategories", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { scenarioId } = req.params;
  
  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  const categories = []

  let hasWorkpoints = true
  
  if (!scenario.workpoints) {
    scenario.workpoints = new Map();
    hasWorkpoints = false
  }

  scenario.spaces.forEach(space => {
    let efficiency = 100;
    if (space.onByDefault && space.seats) {
      if (space.seats > 0 && !categories.some(category => category.name === space.category)) {
        console.log("Category not yet in categories array")
        if (hasWorkpoints) {
          if (scenario.workpoints.has(space.category)) {
            efficiency = scenario.workpoints.get(space.category).efficiency    
          }
        }
        categories.push({ name: space.category, efficiency })
      }
    }
  })

  console.log("categories")
  console.log(categories)

  res.json({status: "success", categories})
}))

app.put("/users/scenarios/:scenarioId/saveWorkpointEfficiencies", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if (! req.body.data) {
    return res.json({ status: "error", message: "Body not valid" });
  }

  const { data } = req.body
  
  const { scenarioId } = req.params;
  
  // Find the master scenario
  let scenario = await Scenario.findById(scenarioId);

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  if (!scenario.workpoints) {
    scenario.workpoints = new Map();
  }

  data.forEach(category => {
    const { name, efficiency } = category

    if (!scenario.workpoints.has(name)) {
      scenario.workpoints.set(name, {
          totalSeats: 0,
          efficiency
      });
    } else {
      scenario.workpoints.get(name).efficiency = efficiency
    }
  })

  await scenario.save();

  await calculator.exportCalculateWorkpoints(scenarioId);

  res.json({status: "success"})
}))

////////////////////////////
// AI Chatbot Main Routes
////////////////////////////



////////////////////////////
// PDF Presentation Exports
////////////////////////////

app.get('/users/projects/:projectId/scenarios/:scenarioId/retrieveExportData', isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;
  
  // Find the master scenario
  const project = await Project.findById(projectId);

  if (!project) {
    return res.json({ status: "error", message: "Project not found" });
  }

  // Find the master scenario
  const scenario = await Scenario.findById(scenarioId).populate('departments');

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  const user = await User.findById(req.user._id).populate("account")
  
  if (!user) {
    return res.json({ status: "error", message: "User not found" });
  }
  
  const account = await Company.findById(user.account._id)

  if (!account) {
    return res.json({ status: "error", message: "Account not found" });
  }

  // Calc Sharing Population
  
  const turnedOnSpaces = scenario.spaces.filter(space => space.onByDefault === true)

  let programHelper;
  let combinedWorkstations;
  let combinedOffices;

  if (scenario.flow === 'Headcount') {
    programHelper = programFunctions.organizeSpaces(turnedOnSpaces);
  } else {
    programHelper = area.organizeSpaces(turnedOnSpaces);

    const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);

    // START Stuff for parsing workstation totals now that it's more complicated due to advanced assumptions
    function combineWorkstations(workstations) {
      const combinedWorkstations = {};
    
      const processSpaces = (spaces, type) => {
        spaces.forEach(space => {
          const id = space.object._id.toString();
          if (!combinedWorkstations[id]) {
            combinedWorkstations[id] = {
              object: space.object,
              assignedQty: 0,
              sharedQty: 0,
              totalQty: 0,
            };
          }
          combinedWorkstations[id][type] += space.qty;
          combinedWorkstations[id].totalQty += space.qty;
        });
      };
    
      processSpaces(workstations.assigned.spaces, 'assignedQty');
      processSpaces(workstations.shared.spaces, 'sharedQty');
    
      return Object.values(combinedWorkstations);
    }

    function combineOffices(offices) {
      const combinedOffices = {};
    
      const processSpaces = (spaces, type) => {
        spaces.forEach(space => {
          const id = space.object._id.toString();
          if (!combinedOffices[id]) {
            combinedOffices[id] = {
              object: space.object,
              assignedQty: 0,
              sharedQty: 0,
              totalQty: 0,
            };
          }
          combinedOffices[id][type] += space.qty;
          combinedOffices[id].totalQty += space.qty;
        });
      };
    
      processSpaces(offices.assigned.spaces, 'assignedQty');
      processSpaces(offices.shared.spaces, 'sharedQty');
    
      return Object.values(combinedOffices);
    }

    combinedWorkstations = combineWorkstations(workstations);
    combinedOffices = combineOffices(offices);
  }

  const individualSpace = programHelper.find(section => section.categoryName === 'Individual')
  const collaborationSpace = programHelper.find(section => section.categoryName === 'Collaboration')
  
  const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
  
  // Department Summary
  // Using this to organize departments a bit when user uses multiple roles
  // for the same department name
  let departmentsData = {};

  if (scenario.flow === "Headcount") {
    scenario.departments.forEach(dept => {
      let deptName = dept.name;
      let roleName = dept.role || 'No Role';
    
      if (!departmentsData[deptName]) {
        departmentsData[deptName] = {
          totalHeadcount: 0,
          assignedWorkstations: 0,
          sharedWorkstations: 0,
          assignedOffices: 0,
          sharedOffices: 0,
          roles: {}
        };
      }
    
      if (!departmentsData[deptName].roles[roleName]) {
        departmentsData[deptName].roles[roleName] = {
          headcount: 0,
          workstations: [],
          offices: [],
          qtyAssignedWorkstations: 0,
          qtySharedWorkstations: 0,
          qtyAssignedOffices: 0,
          qtySharedOffices: 0
        };
      }
    
      let roleData = departmentsData[deptName].roles[roleName];
      roleData.headcount += dept.planningHeadcount;
    
      if (scenario.designAssumptions.individualAllocation === 'Standard') {
        roleData.workstations.push({
          name: dept.individualWorkSeating.defaultWorkstation.fullName,
          assignedQty: dept.seats.workstations.assigned,
          sharedQty: dept.seats.workstations.shared
        });
    
        roleData.offices.push({
          name: dept.individualWorkSeating.defaultOffice.fullName,
          assignedQty: dept.seats.offices.assigned,
          sharedQty: dept.seats.offices.shared
        });
    
        roleData.qtyAssignedWorkstations += dept.seats.workstations.assigned;
        roleData.qtySharedWorkstations += dept.seats.workstations.shared;
        roleData.qtyAssignedOffices += dept.seats.offices.assigned;
        roleData.qtySharedOffices += dept.seats.offices.shared;
    
        departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
        departmentsData[deptName].assignedWorkstations += dept.seats.workstations.assigned;
        departmentsData[deptName].sharedWorkstations += dept.seats.workstations.shared;
        departmentsData[deptName].assignedOffices += dept.seats.offices.assigned;
        departmentsData[deptName].sharedOffices += dept.seats.offices.shared;
    
      } else if (scenario.designAssumptions.individualAllocation === 'Advanced') {
        if (dept.individualWorkSeating.useDefault === true) {
          dept.individualWorkSeating.workstations.forEach(ws => {
            roleData.workstations.push({
              name: ws.object.fullName,
              assignedQty: ws.assignedQty,
              sharedQty: ws.sharedQty
            });
    
            roleData.qtyAssignedWorkstations += ws.assignedQty;
            roleData.qtySharedWorkstations += ws.sharedQty;
    
            departmentsData[deptName].assignedWorkstations += ws.assignedQty;
            departmentsData[deptName].sharedWorkstations += ws.sharedQty;
          });
    
          dept.individualWorkSeating.offices.forEach(off => {
            roleData.offices.push({
              name: off.object.fullName,
              assignedQty: off.assignedQty,
              sharedQty: off.sharedQty
            });
    
            roleData.qtyAssignedOffices += off.assignedQty;
            roleData.qtySharedOffices += off.sharedQty;
    
            departmentsData[deptName].assignedOffices += off.assignedQty;
            departmentsData[deptName].sharedOffices += off.sharedQty;
          });
    
          departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
        } else {
          roleData.workstations.push({
            name: dept.individualWorkSeating.defaultWorkstation.fullName,
            assignedQty: dept.seats.workstations.assigned,
            sharedQty: dept.seats.workstations.shared
          });
    
          roleData.offices.push({
            name: dept.individualWorkSeating.defaultOffice.fullName,
            assignedQty: dept.seats.offices.assigned,
            sharedQty: dept.seats.offices.shared
          });
    
          roleData.qtyAssignedWorkstations += dept.seats.workstations.assigned;
          roleData.qtySharedWorkstations += dept.seats.workstations.shared;
          roleData.qtyAssignedOffices += dept.seats.offices.assigned;
          roleData.qtySharedOffices += dept.seats.offices.shared;
    
          departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
          departmentsData[deptName].assignedWorkstations += dept.seats.workstations.assigned;
          departmentsData[deptName].sharedWorkstations += dept.seats.workstations.shared;
          departmentsData[deptName].assignedOffices += dept.seats.offices.assigned;
          departmentsData[deptName].sharedOffices += dept.seats.offices.shared;
        }
      }
    });
  }
    

  let data = {
    projectName: project.name,
    scenarioName: scenario.name,
    unitOfMeasurement: project.unitOfMeasurement,
    shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
    shortUsableUnitOfMeasurement: project.shortUsableUnitOfMeasurement,
    shortNetUnitOfMeasurement: project.shortNetUnitOfMeasurement,
    population: scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount,
    sharingPopulation: scenario.sharingPopulation,
    numWorkstations: scenario.summaryStats.workstations.all,
    numOffices: scenario.summaryStats.offices.all,
    individualSeats: scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all,
    percentAssigned: Math.round((scenario.summaryStats.workstations.assigned + scenario.summaryStats.offices.assigned) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * 100),
    effectiveSharingRatio: ((scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2),
    rentablePerSeat:  Math.round(scenario.totalArea.rentable / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)),
    rentablePerEmployee: Math.round(scenario.totalArea.rentable / (scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount)),
    usablePerSeat: Math.round(scenario.totalArea.usable / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)),
    usablePerEmployee: Math.round(scenario.totalArea.usable / (scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount)),
    totalRentable: scenario.totalArea.rentable,
    totalUsable: scenario.totalArea.usable,
    totalNet: scenario.totalArea.net,
    numFloors: scenario.designAssumptions.numFloors,
    openCirculation: scenario.designAssumptions.openCirculation, 
    enclosedCirculation: scenario.designAssumptions.enclosedCirculation,
    lossFactor: scenario.designAssumptions.lossFactor,
    categoryTotals: scenario.categoryTotals,
    collaborationSettings: scenario.summaryStats.meetingRooms.settings + scenario.summaryStats.openCollabs.settings,
    meetingRooms: scenario.summaryStats.meetingRooms.settings,
    openCollabs: scenario.summaryStats.openCollabs.settings,
    meetingRoomSeats: scenario.summaryStats.meetingRooms.seats,
    openCollabSeats: scenario.summaryStats.openCollabs.seats,
    
    collaborationSeats: scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats,
    collaborationRatio: ((scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2),
    enclosedCollaborationRatio: (scenario.summaryStats.meetingRooms.seats / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2),
    totalWorkpoints: scenario.totalWorkpoints,
    workstations: scenario.workstations,
    areaFlowWorkstations: workstations,
    areaFlowOffices: offices,
    offices: scenario.offices,
    combinedWorkstations,
    combinedOffices,
    programHelper,
    individualSpace,
    collaborationSpace,
    categoryColors: scenario.categoryColors,
    workpoints: scenario.workpoints,
    flow: scenario.flow,
    departmentsData,
    logo: account.logo
  }

  res.json({status: "success", data})
}))

app.post('/users/projects/:projectId/scenarios/:scenarioId/export-pdf', isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log("Hit export pdf post")
    // const data  = req.body
    // console.log("Data:")
    // console.log(data)

    const { projectId, scenarioId } = req.params;

    // Find the master scenario
    const project = await Project.findById(projectId);

    if (!project) {
      return res.json({ status: "error", message: "Project not found" });
    }

    // Find the master scenario
    const scenario = await Scenario.findById(scenarioId).populate('departments');

    if (!scenario) {
      return res.json({ status: "error", message: "Scenario not found" });
    }

    const user = await User.findById(req.user._id).populate("account")
    
    if (!user) {
      return res.json({ status: "error", message: "User not found" });
    }
    
    const account = await Company.findById(user.account._id)

    if (!account) {
      return res.json({ status: "error", message: "Account not found" });
    }

    // Calc Sharing Population
    
    const turnedOnSpaces = scenario.spaces.filter(space => space.onByDefault === true)

    let programHelper;
    let combinedWorkstations;
    let combinedOffices;

    if (scenario.flow === 'Headcount') {
      programHelper = programFunctions.organizeSpaces(turnedOnSpaces);
    } else {
      programHelper = area.organizeSpaces(turnedOnSpaces);

      const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);

      // START Stuff for parsing workstation totals now that it's more complicated due to advanced assumptions
      function combineWorkstations(workstations) {
        const combinedWorkstations = {};
      
        const processSpaces = (spaces, type) => {
          spaces.forEach(space => {
            const id = space.object._id.toString();
            if (!combinedWorkstations[id]) {
              combinedWorkstations[id] = {
                object: space.object,
                assignedQty: 0,
                sharedQty: 0,
                totalQty: 0,
              };
            }
            combinedWorkstations[id][type] += space.qty;
            combinedWorkstations[id].totalQty += space.qty;
          });
        };
      
        processSpaces(workstations.assigned.spaces, 'assignedQty');
        processSpaces(workstations.shared.spaces, 'sharedQty');
      
        return Object.values(combinedWorkstations);
      }

      function combineOffices(offices) {
        const combinedOffices = {};
      
        const processSpaces = (spaces, type) => {
          spaces.forEach(space => {
            const id = space.object._id.toString();
            if (!combinedOffices[id]) {
              combinedOffices[id] = {
                object: space.object,
                assignedQty: 0,
                sharedQty: 0,
                totalQty: 0,
              };
            }
            combinedOffices[id][type] += space.qty;
            combinedOffices[id].totalQty += space.qty;
          });
        };
      
        processSpaces(offices.assigned.spaces, 'assignedQty');
        processSpaces(offices.shared.spaces, 'sharedQty');
      
        return Object.values(combinedOffices);
      }

      combinedWorkstations = combineWorkstations(workstations);
      combinedOffices = combineOffices(offices);
    }

    const individualSpace = programHelper.find(section => section.categoryName === 'Individual')
    const collaborationSpace = programHelper.find(section => section.categoryName === 'Collaboration')
    
    const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
    
    // Department Summary
    // Using this to organize departments a bit when user uses multiple roles
    // for the same department name
    let departmentsData = {};

    if (scenario.flow === "Headcount") {
      scenario.departments.forEach(dept => {
        let deptName = dept.name;
        let roleName = dept.role || 'No Role';
      
        if (!departmentsData[deptName]) {
          departmentsData[deptName] = {
            totalHeadcount: 0,
            assignedWorkstations: 0,
            sharedWorkstations: 0,
            assignedOffices: 0,
            sharedOffices: 0,
            roles: {}
          };
        }
      
        if (!departmentsData[deptName].roles[roleName]) {
          departmentsData[deptName].roles[roleName] = {
            headcount: 0,
            workstations: [],
            offices: [],
            qtyAssignedWorkstations: 0,
            qtySharedWorkstations: 0,
            qtyAssignedOffices: 0,
            qtySharedOffices: 0
          };
        }
      
        let roleData = departmentsData[deptName].roles[roleName];
        roleData.headcount += dept.planningHeadcount;
      
        if (scenario.designAssumptions.individualAllocation === 'Standard') {
          roleData.workstations.push({
            name: dept.individualWorkSeating.defaultWorkstation.fullName,
            assignedQty: dept.seats.workstations.assigned,
            sharedQty: dept.seats.workstations.shared
          });
      
          roleData.offices.push({
            name: dept.individualWorkSeating.defaultOffice.fullName,
            assignedQty: dept.seats.offices.assigned,
            sharedQty: dept.seats.offices.shared
          });
      
          roleData.qtyAssignedWorkstations += dept.seats.workstations.assigned;
          roleData.qtySharedWorkstations += dept.seats.workstations.shared;
          roleData.qtyAssignedOffices += dept.seats.offices.assigned;
          roleData.qtySharedOffices += dept.seats.offices.shared;
      
          departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
          departmentsData[deptName].assignedWorkstations += dept.seats.workstations.assigned;
          departmentsData[deptName].sharedWorkstations += dept.seats.workstations.shared;
          departmentsData[deptName].assignedOffices += dept.seats.offices.assigned;
          departmentsData[deptName].sharedOffices += dept.seats.offices.shared;
      
        } else if (scenario.designAssumptions.individualAllocation === 'Advanced') {
          if (dept.individualWorkSeating.useDefault === true) {
            dept.individualWorkSeating.workstations.forEach(ws => {
              roleData.workstations.push({
                name: ws.object.fullName,
                assignedQty: ws.assignedQty,
                sharedQty: ws.sharedQty
              });
      
              roleData.qtyAssignedWorkstations += ws.assignedQty;
              roleData.qtySharedWorkstations += ws.sharedQty;
      
              departmentsData[deptName].assignedWorkstations += ws.assignedQty;
              departmentsData[deptName].sharedWorkstations += ws.sharedQty;
            });
      
            dept.individualWorkSeating.offices.forEach(off => {
              roleData.offices.push({
                name: off.object.fullName,
                assignedQty: off.assignedQty,
                sharedQty: off.sharedQty
              });
      
              roleData.qtyAssignedOffices += off.assignedQty;
              roleData.qtySharedOffices += off.sharedQty;
      
              departmentsData[deptName].assignedOffices += off.assignedQty;
              departmentsData[deptName].sharedOffices += off.sharedQty;
            });
      
            departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
          } else {
            roleData.workstations.push({
              name: dept.individualWorkSeating.defaultWorkstation.fullName,
              assignedQty: dept.seats.workstations.assigned,
              sharedQty: dept.seats.workstations.shared
            });
      
            roleData.offices.push({
              name: dept.individualWorkSeating.defaultOffice.fullName,
              assignedQty: dept.seats.offices.assigned,
              sharedQty: dept.seats.offices.shared
            });
      
            roleData.qtyAssignedWorkstations += dept.seats.workstations.assigned;
            roleData.qtySharedWorkstations += dept.seats.workstations.shared;
            roleData.qtyAssignedOffices += dept.seats.offices.assigned;
            roleData.qtySharedOffices += dept.seats.offices.shared;
      
            departmentsData[deptName].totalHeadcount += dept.planningHeadcount;
            departmentsData[deptName].assignedWorkstations += dept.seats.workstations.assigned;
            departmentsData[deptName].sharedWorkstations += dept.seats.workstations.shared;
            departmentsData[deptName].assignedOffices += dept.seats.offices.assigned;
            departmentsData[deptName].sharedOffices += dept.seats.offices.shared;
          }
        }
      });
    }
      

      let data = {
        projectName: project.name,
        scenarioName: scenario.name,
        unitOfMeasurement: project.unitOfMeasurement,
        shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
        shortUsableUnitOfMeasurement: project.shortUsableUnitOfMeasurement,
        shortNetUnitOfMeasurement: project.shortNetUnitOfMeasurement,
        population: scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount,
        sharingPopulation: scenario.sharingPopulation,
        numWorkstations: scenario.summaryStats.workstations.all,
        numOffices: scenario.summaryStats.offices.all,
        individualSeats: scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all,
        percentAssigned: Math.round((scenario.summaryStats.workstations.assigned + scenario.summaryStats.offices.assigned) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all) * 100),
        effectiveSharingRatio: ((scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2),
        rentablePerSeat:  Math.round(scenario.totalArea.rentable / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)),
        rentablePerEmployee: Math.round(scenario.totalArea.rentable / (scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount)),
        usablePerSeat: Math.round(scenario.totalArea.usable / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)),
        usablePerEmployee: Math.round(scenario.totalArea.usable / (scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount)),
        totalRentable: scenario.totalArea.rentable,
        totalUsable: scenario.totalArea.usable,
        totalNet: scenario.totalArea.net,
        numFloors: scenario.designAssumptions.numFloors,
        openCirculation: scenario.designAssumptions.openCirculation, 
        enclosedCirculation: scenario.designAssumptions.enclosedCirculation,
        lossFactor: scenario.designAssumptions.lossFactor,
        categoryTotals: scenario.categoryTotals,
        collaborationSettings: scenario.summaryStats.meetingRooms.settings + scenario.summaryStats.openCollabs.settings,
        meetingRooms: scenario.summaryStats.meetingRooms.settings,
        openCollabs: scenario.summaryStats.openCollabs.settings,
        meetingRoomSeats: scenario.summaryStats.meetingRooms.seats,
        openCollabSeats: scenario.summaryStats.openCollabs.seats,
        
        collaborationSeats: scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats,
        collaborationRatio: ((scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2),
        enclosedCollaborationRatio: (scenario.summaryStats.meetingRooms.seats / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2),
        totalWorkpoints: scenario.totalWorkpoints,
        workstations: scenario.flow === 'Headcount' ? Object.fromEntries(scenario.workstations) : '',
        areaFlowWorkstations: workstations,
        areaFlowOffices: offices,
        offices: scenario.flow === 'Headcount' ? Object.fromEntries(scenario.offices) : '',
        combinedWorkstations,
        combinedOffices,
        programHelper,
        individualSpace,
        collaborationSpace,
        categoryColors: scenario.categoryColors,
        workpoints: scenario.workpoints,
        flow: scenario.flow,
        departmentsData,
        logo: account.logo,
        color: account.reportColor
      }

      console.log("New approach data:")
      console.log(data)

    // Generate combined PDF buffer
    const pdfBuffer = await presentation.generateCombinedPDF(["coverPage", "keyInfo", "individualSpace", "collaborationSpace", "remainingCategories"], data);

    // Send the combined PDF as a response
    res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="CombinedReport.pdf"',
    });
    res.send(pdfBuffer);
}));

app.post('/user/projects/:projectId/scenarios/:scenarioId/onePager', isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  const { projectId, scenarioId } = req.params;

  // Fetch project, scenario, and relevant data
  const project = await Project.findById(projectId);
  if (!project) {
    return res.status(404).send("No project found.");
  }

  const scenario = await Scenario.findById(scenarioId).populate('departments');
  if (!scenario) {
    return res.status(404).send("No scenario found.");
  }

  const user = await User.findById(req.user._id).populate("account")
  
  if (!user) {
    return res.json({ status: "error", message: "User not found" });
  }
  
  const account = await Company.findById(user.account._id)

  if (!account) {
    return res.json({ status: "error", message: "Account not found" });
  }

  const turnedOnSpaces = scenario.spaces.filter(space => space.onByDefault === true && space.category !== 'Individual')
  console.log(turnedOnSpaces.length)

  if (turnedOnSpaces.length > 30) {
    return res.status(500).send("Too many spaces to fit onto one page.")
  }

  // Eventually change this as something in the body
  // console.log("Body:")
  // console.log(req.body)

  if (!req.body.unit) {
    return res.status(500).send("Missing Preferred Unit")
  }

  const preferredUnit = req.body.unit

  if (account.onePagerUnit && account.onePagerUnit !== preferredUnit) {
    account.onePagerUnit = preferredUnit
    await account.save();
  }

  let programHelper;
  let combinedWorkstations;
  let combinedOffices;

  if (scenario.flow === 'Headcount') {
    programHelper = programFunctions.organizeSpaces(turnedOnSpaces);
  } else {
    programHelper = area.organizeSpaces(turnedOnSpaces);

    const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);

    // START Stuff for parsing workstation totals now that it's more complicated due to advanced assumptions
    function combineWorkstations(workstations) {
      const combinedWorkstations = {};
    
      const processSpaces = (spaces, type) => {
        spaces.forEach(space => {
          const id = space.object._id.toString();
          if (!combinedWorkstations[id]) {
            combinedWorkstations[id] = {
              object: space.object,
              assignedQty: 0,
              sharedQty: 0,
              totalQty: 0,
            };
          }
          combinedWorkstations[id][type] += space.qty;
          combinedWorkstations[id].totalQty += space.qty;
        });
      };
    
      processSpaces(workstations.assigned.spaces, 'assignedQty');
      processSpaces(workstations.shared.spaces, 'sharedQty');
    
      return Object.values(combinedWorkstations);
    }

    function combineOffices(offices) {
      const combinedOffices = {};
    
      const processSpaces = (spaces, type) => {
        spaces.forEach(space => {
          const id = space.object._id.toString();
          if (!combinedOffices[id]) {
            combinedOffices[id] = {
              object: space.object,
              assignedQty: 0,
              sharedQty: 0,
              totalQty: 0,
            };
          }
          combinedOffices[id][type] += space.qty;
          combinedOffices[id].totalQty += space.qty;
        });
      };
    
      processSpaces(offices.assigned.spaces, 'assignedQty');
      processSpaces(offices.shared.spaces, 'sharedQty');
    
      return Object.values(combinedOffices);
    }

    combinedWorkstations = combineWorkstations(workstations);
    combinedOffices = combineOffices(offices);
  }

  const individualSpace = programHelper.find(section => section.categoryName === 'Individual')
  const collaborationSpace = programHelper.find(section => section.categoryName === 'Collaboration')
  
  const { workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId);
  
  let areaPerSeat;
  let areaPerPerson;
  let shortPreferred;

  if (preferredUnit === 'net') {
    areaPerSeat = Math.round(scenario.totalArea.net / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all))
    areaPerPerson = Math.round(scenario.totalArea.net / (scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount))
    shortPreferred = project.shortNetUnitOfMeasurement
  } else if (preferredUnit === 'usable') {
    areaPerSeat = Math.round(scenario.totalArea.usable / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all))
    areaPerPerson = Math.round(scenario.totalArea.usable / (scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount))
    shortPreferred = project.shortUsableUnitOfMeasurement
  } else {
    areaPerSeat = Math.round(scenario.totalArea.rentable / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all))
    areaPerPerson = Math.round(scenario.totalArea.rentable / (scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount))
    shortPreferred = project.shortRentableUnitOfMeasurement
  }

  programHelper = programHelper.filter(section => {
    return section.categoryName !== "Collaboration";
  });

  // console.log("Program Helper:")
  // console.log(programHelper)

  const chartImage = await presentation.generateChartImageOnePager(scenario.categoryTotals, scenario.categoryColors);

  const data = {
    shortPreferred,
    projectName: project.name,
    scenarioName: scenario.name,
    unitOfMeasurement: project.unitOfMeasurement,
    shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
    shortUsableUnitOfMeasurement: project.shortUsableUnitOfMeasurement,
    shortNetUnitOfMeasurement: project.shortNetUnitOfMeasurement,
    population: scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount,
    sharingPopulation: scenario.sharingPopulation,
    individualSeats: scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all,
    effectiveSharingRatio: ((scenario.flow === 'Headcount' ? scenario.planningPopulation : scenario.dynamicHeadcount) / (scenario.summaryStats.workstations.all + scenario.summaryStats.offices.all)).toFixed(2),
    areaPerSeat,
    areaPerPerson,
    totalRentable: scenario.totalArea.rentable,
    totalUsable: scenario.totalArea.usable,
    totalNet: scenario.totalArea.net,
    numFloors: scenario.designAssumptions.numFloors,
    openCirculation: scenario.designAssumptions.openCirculation, 
    enclosedCirculation: scenario.designAssumptions.enclosedCirculation,
    lossFactor: scenario.designAssumptions.lossFactor,
    collaborationSettings: scenario.summaryStats.meetingRooms.settings + scenario.summaryStats.openCollabs.settings,
    meetingRooms: scenario.summaryStats.meetingRooms.settings,
    openCollabs: scenario.summaryStats.openCollabs.settings,
    meetingRoomSeats: scenario.summaryStats.meetingRooms.seats,
    openCollabSeats: scenario.summaryStats.openCollabs.seats,
    numWorkstations: scenario.summaryStats.workstations.all,
    numOffices: scenario.summaryStats.offices.all,
    collaborationSeats: scenario.summaryStats.meetingRooms.seats + scenario.summaryStats.openCollabs.seats,
    workstations: scenario.flow === 'Headcount' ? Object.fromEntries(scenario.workstations) : '',
    areaFlowWorkstations: workstations,
    areaFlowOffices: offices,
    offices: scenario.flow === 'Headcount' ? Object.fromEntries(scenario.offices) : '',
    combinedWorkstations,
    combinedOffices,
    programHelper,
    individualSpace,
    collaborationSpace,
    categoryColors: scenario.categoryColors,
    flow: scenario.flow,
    categoryTotals: scenario.categoryTotals,
    numSpaces: turnedOnSpaces.length,
    chartImage
  }

  // Generate the PDF
  const pdfBuffer = await presentation.generateOnePagerPDF(data);

  // Respond with the generated PDF
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${project.name}_OnePager.pdf"`,
  });
  res.send(pdfBuffer);
}));



app.put("/users/updateReportColor", isLoggedIn, catchAsync(async (req, res) => {
  console.log("Hit update report color:")
  console.log(req.body)
  
  const user = await User.findById(req.user._id).populate("account")
  
  if (!user) {
    return res.json({ status: "error", message: "User not found" });
  }
  
  const account = await Company.findById(user.account._id)

  if (!account) {
    return res.json({ status: "error", message: "Account not found" });
  }
  
  console.log("req.body")
  console.log(req.body)

  if (! req.body.color) {
    return res.json({ status: "error", message: "Missing logo file!" });
  }

  account.reportColor = req.body.color

  await account.save();

  res.json({status: "success"})
}))

///////////////////////
// Error and Port Stuff
///////////////////////


/////////////////////////////
// New Advanced Seating Logic
/////////////////////////////

app.put("/api/scenarios/:scenarioId/updateWorkpointCoverages", isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  if (!req.body.categories || !req.body.planningShowUp) {
    return res.json({ status: "error", message: "Body not valid" });
  }
  
  const { categories, planningShowUp } = req.body;
  
  const { scenarioId } = req.params;
  
  // Find the master scenario
  let scenario = await Scenario.findById(scenarioId).populate("departments");

  if (!scenario) {
    return res.json({ status: "error", message: "Scenario not found" });
  }

  // console.log("Hit update workpoint coverages:")
  // console.log(scenario.workpoints )

  if (!scenario.workpoints) {
    scenario.workpoints = new Map();
  }

  // Get legacy assumptions for baseline
  let dsr = scenario.defaultSeating.dsr;
  const percentAssigned = scenario.defaultSeating.percentAssigned;
  // let dsrTotalPop = 1 / ((percentAssigned / 100) + (1 - (percentAssigned / 100)) / dsr);
  let collaborationRatio = scenario.designAssumptions.targetCollaborationRatio;

  categories.forEach(cat => {
    const { category, useCoverage, workpointCoverage, workpointEfficiency } = cat

    if (!scenario.workpoints.has(category)) {
      console.log("New Category")
      scenario.workpoints.set(category, {
          totalSeats: 0,
          efficiency: Number(workpointEfficiency), 
          useCoverage,
          workpointCoverageIndex: Number(workpointCoverage)
      });
    } else {
      console.log("Existing Category")
      scenario.workpoints.get(category).efficiency = Number(workpointEfficiency)
      scenario.workpoints.get(category).useCoverage = useCoverage
      scenario.workpoints.get(category).workpointCoverageIndex = Number(workpointCoverage)
    }

    if (useCoverage === false) {
      const categorySpaces = scenario.spaces.filter(space => space.category === category);
      
      categorySpaces.forEach(space => {
        space.allocationMethod = "Standard"
      })
    }
  })

  console.log("scenario.workpoints:")

  console.log(scenario.workpoints)

  console.log("Planning Show-up: ", planningShowUp)

  dsr = Math.round(1 / (((scenario.workpoints.get("Individual").workpointCoverageIndex / 100) / (scenario.workpoints.get("Individual").efficiency / 100)) * (Number(planningShowUp) / 100)) * 100) / 100

  // if (scenario.workpoints.get("Individual").useCoverage === true) {
  //   // console.log("Individual:")
  //   // console.log(((scenario.workpoints.get("Individual").workpointCoverageIndex / 100) / (scenario.workpoints.get("Individual").efficiency / 100)))
    
  //   // scenario.defaultSeating.dsr = dsr
    
  //   // dsrTotalPop = Math.round(1 / ((percentAssigned / 100) + (1 - (percentAssigned / 100)) / dsr) * 100) / 100;
  // } else {
  //   console.log("Not using coverage for individual")
  // }

  collaborationRatio = Math.round((((scenario.workpoints.get("Collaboration").workpointCoverageIndex / 100) / (scenario.workpoints.get("Collaboration").efficiency / 100)) * (Number(planningShowUp) / 100)) / ((percentAssigned / 100) + ((scenario.workpoints.get("Individual").workpointCoverageIndex / 100) / (scenario.workpoints.get("Individual").efficiency / 100)) * (1 - (percentAssigned / 100)) * (Number(planningShowUp) / 100)) * 100) / 100

  // if (scenario.workpoints.get("Collaboration").useCoverage === true) {
    
  // } else {
  //   console.log("Not using workpoint coverage for collab")
  // }
  
  scenario.defaultSeating.dsr = dsr;
  scenario.designAssumptions.collaborationAllocation = "Target Collaboration Ratio";
  scenario.designAssumptions.targetCollaborationRatio = collaborationRatio;
  scenario.designAssumptions.planningShowUpRate = Number(planningShowUp); 

  await scenario.save();

  //////////////////////// 
  // Recalculate Scenario
  ////////////////////////
  const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

  if (!isAssumptionPreset) {
    if (scenario.flow === "Area") {
      await area.calculateProgram(scenarioId);

      // scenario = await Scenario.findById(scenarioId)

      // console.log("Scenario Workpoints: ")
      // console.log(scenario.workpoints)

      // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

      // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

      // scenario = await Scenario.findById(scenarioId)

      // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
      // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
      // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

      // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
      // scenario.summaryStats.offices.shared = offices.shared.totalQty;
      // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

      // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
      // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

      // scenario.summaryStats.openCollabs.settings = openCollab.qty
      // scenario.summaryStats.openCollabs.seats = openCollab.seats
      
      // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
      // await scenario.save();
    } else {
      await departments.setupDepartmentSeats(scenario.departments, scenario)
      await scenario.save();
      await calculator.calcProgramFromSeats(scenarioId);
    }
  } else {
    console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
  }

  // Do we need to recalcculate workpoints at this point???
  // await calculator.exportCalculateWorkpoints(scenarioId);

  res.json({status: "success", dsr})
}))

app.put('/api/scenarios/:scenarioId/updateAllocationTypes', isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
    const { scenarioId } = req.params;
    const { changes } = req.body;
    
    if (!changes || !Array.isArray(changes) || changes.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid or missing changes data' });
    }
    
    // Find the scenario
    let scenario = await Scenario.findById(scenarioId);
    if (!scenario) {
      return res.status(404).json({ success: false, message: 'Scenario not found' });
    }
    
    // Process each change
    changes.forEach(change => {
      const { spaceId, allocationType } = change;
      const space = scenario.spaces.id(spaceId);
      
      if (space) {
        space.allocationMethod = allocationType;
      }
    });
    
    // Save the updated scenario
    await scenario.save();

    ///////////////////////
    // Recalculate Program
    const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

    if (!isAssumptionPreset) {
      if (scenario.flow === "Area") {
      
        await area.calculateProgram(scenarioId);
        // scenario = await Scenario.findById(scenarioId)

        // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

        // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

        // scenario = await Scenario.findById(scenarioId)

        // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
        // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
        // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

        // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
        // scenario.summaryStats.offices.shared = offices.shared.totalQty;
        // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

        // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
        // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

        // scenario.summaryStats.openCollabs.settings = openCollab.qty
        // scenario.summaryStats.openCollabs.seats = openCollab.seats
        
        // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
        // await scenario.save();
      } else {
        await calculator.calcProgramFromSeats(scenarioId);
      }
    } else {
      console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
    }
    
    res.json({ success: true, message: 'Allocation types updated successfully' });
  })
);

// Update space compositions (for workpoint allocation)
app.put('/api/scenarios/:scenarioId/updateCompositions', isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
    const { scenarioId } = req.params;
    const { category, compositions } = req.body;
    
    if (!category || !compositions || !Array.isArray(compositions) || compositions.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid or missing data' });
    }
    
    // Find the scenario
    let scenario = await Scenario.findById(scenarioId);
    if (!scenario) {
      return res.status(404).json({ success: false, message: 'Scenario not found' });
    }
    
    // Process each composition update
    compositions.forEach(comp => {
      const { spaceId, value } = comp;
      const space = scenario.spaces.id(spaceId);
      
      if (space) {
        space.composition = value;
      }
    });
    
    // Save the updated scenario
    await scenario.save();

    ///////////////////////
    // Recalculate Program
    const isAssumptionPreset = await userAccount.isAssumptionPreset(req.user._id, scenarioId);

    if (!isAssumptionPreset) {
      if (scenario.flow === "Area") {
      
        await area.calculateProgram(scenarioId);

        // scenario = await Scenario.findById(scenarioId)

        // const comboMombo = await area.solveForHeadcount(scenario.targetArea.area, scenarioId)

        // const { workstations, offices, meetingRooms, openCollab } = comboMombo;

        // scenario = await Scenario.findById(scenarioId)

        // scenario.summaryStats.workstations.assigned = workstations.assigned.totalQty;
        // scenario.summaryStats.workstations.shared = workstations.shared.totalQty;
        // scenario.summaryStats.workstations.all = (workstations.assigned.totalQty + workstations.shared.totalQty);

        // scenario.summaryStats.offices.assigned = offices.assigned.totalQty;
        // scenario.summaryStats.offices.shared = offices.shared.totalQty;
        // scenario.summaryStats.offices.all = (offices.assigned.totalQty + offices.shared.totalQty);

        // scenario.summaryStats.meetingRooms.settings = meetingRooms.qty
        // scenario.summaryStats.meetingRooms.seats = meetingRooms.seats

        // scenario.summaryStats.openCollabs.settings = openCollab.qty
        // scenario.summaryStats.openCollabs.seats = openCollab.seats
        
        // scenario.dynamicSeats = workstations.assigned.totalQty + workstations.shared.totalQty + offices.assigned.totalQty + offices.shared.totalQty
        // await scenario.save();
      } else {
        await calculator.calcProgramFromSeats(scenarioId);
      }
    } else {
      console.log("THIS IS AN ASSUMPTION SET DON'T CALCULATE ")
    }
    
    res.json({ 
      success: true, 
      message: 'Compositions updated successfully',
      category
    });
  })
);

// Export Assumptions (Vocon ask)
app.get('/user/projects/:projectId/scenarios/:scenarioId/export-assumptions', isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  try {
    console.log("Hit export assumptions endpoint");

    const { scenarioId } = req.params;
    
    // Fetch the scenario with populated spaces
    const scenario = await Scenario.findById(scenarioId).populate('spaces');
    
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }
    
    // Generate Excel file
    const workbook = scenarios.generateAssumptionsExcel(scenario);
    
    // Convert workbook to buffer
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    
    // Set headers for file download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="scenario_assumptions.xlsx"`);
    
    // Send the buffer
    res.send(buffer);
  } catch (error) {
    console.error('Error exporting assumptions:', error);
    res.status(500).json({ error: 'Failed to generate Excel file' });
  }
}));

/////////////////////////////
// app.get("/admin/knowledge", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
//     try {
//         // Get all knowledge items, sorted by creation date (newest first)
//         const knowledgeItems = await KnowledgeItem.find({})
//             .sort({ createdAt: -1 });
            
//         res.render('admin/knowledgeHub', { knowledgeItems });
//     } catch (error) {
//         console.error('Error fetching knowledge items:', error);
//         res.status(500).render('error', { error });
//     }
// }));

// API endpoint to fetch a single knowledge item (for source pills in interview chat)
app.get("/api/knowledge/:id", isLoggedIn, validateObjectIds, catchAsync(async (req, res) => {
    const item = await KnowledgeItem.findById(req.params.id)
        .select('title conceptName summary detailedContent category');
    if (!item) {
        return res.status(404).json({ error: 'Knowledge item not found' });
    }
    res.json(item);
}));

app.get("/admin/knowledge", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  try {
      const page = parseInt(req.query.page) || 1;
      const limit = 20; // Items per page
      const skip = (page - 1) * limit;
      
      // Get total count for pagination
      const totalItems = await KnowledgeItem.countDocuments({});
      const totalPages = Math.ceil(totalItems / limit);
      
      // Get paginated knowledge items, sorted by creation date (newest first)
      const knowledgeItems = await KnowledgeItem.find({})
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit);
      
      // Calculate pagination info
      const pagination = {
          currentPage: page,
          totalPages: totalPages,
          totalItems: totalItems,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
          nextPage: page < totalPages ? page + 1 : null,
          prevPage: page > 1 ? page - 1 : null,
          startItem: skip + 1,
          endItem: Math.min(skip + limit, totalItems)
      };
          
      res.render('admin/knowledgeHub', { 
          knowledgeItems,
          pagination 
      });
  } catch (error) {
      console.error('Error fetching knowledge items:', error);
      res.status(500).render('error', { error });
  }
}));

app.get("/admin/knowledge/new", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  // Get all knowledge items
  const allKnowledgeItems = await KnowledgeItem.find({}).sort({ title: 1 });
  
  // Extract all unique relevant pages
  const uniquePagesMap = new Map();
  
  allKnowledgeItems.forEach(item => {
    if (item.relevantPages && item.relevantPages.length > 0) {
      item.relevantPages.forEach(page => {
        if (page.pageId && page.pageName) {
          uniquePagesMap.set(page.pageId, {
            pageId: page.pageId,
            pageName: page.pageName
          });
        }
      });
    }
  });
  
  // Convert map to array and sort by pageName
  const uniqueRelevantPages = Array.from(uniquePagesMap.values())
    .sort((a, b) => a.pageName.localeCompare(b.pageName));
  
  res.render('admin/knowledgeForm', {
    allKnowledgeItems,
    uniqueRelevantPages
  });
}));

// Update this section in your app.js file where the POST route handler is defined

app.post('/admin/knowledge', isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  console.log("Hit create knowledge item");
  console.log(req.body);
  
  // 1. Process the form data from req.body
  const {
    title,
    summary,
    category,
    detailedContent,
    relationships = [],
    tags = "[]",
    synonyms = "[]",
  } = req.body;

  // Handle relevantPages which might be an array or a string
  let relevantPagesData = req.body.relevantPages;
  if (Array.isArray(relevantPagesData)) {
    // If it's an array, take the first non-empty element
    relevantPagesData = relevantPagesData.find(item => item && item.trim() !== '') || "[]";
  } else if (!relevantPagesData) {
    relevantPagesData = "[]";
  }

  // Safely parse JSON strings with fallbacks
  let parsedTags = [];
  let parsedSynonyms = [];
  let parsedRelevantPages = [];
  
  try {
      parsedTags = tags ? JSON.parse(tags) : [];
  } catch (jsonError) {
      console.error('Error parsing tags JSON:', jsonError);
      parsedTags = [];
  }
  
  try {
      parsedSynonyms = synonyms ? JSON.parse(synonyms) : [];
  } catch (jsonError) {
      console.error('Error parsing synonyms JSON:', jsonError);
      parsedSynonyms = [];
  }
  
  try {
      // Parse the JSON string from our hidden field
      parsedRelevantPages = relevantPagesData ? JSON.parse(relevantPagesData) : [];
  } catch (jsonError) {
      console.error('Error parsing relevantPages JSON:', jsonError);
      parsedRelevantPages = [];
  }

  // Create the knowledge item
  const knowledgeItem = new KnowledgeItem({
      title,
      summary,
      category,
      detailedContent,
      tags: parsedTags,
      // Add other fields based on category
      ...(category === 'definition' && {
          conceptName: req.body.conceptName,
          synonyms: parsedSynonyms
      }),
      // Add validation ranges if present
      ...(category === 'validation' && req.body.validationRanges && {
          validationRanges: {
              min: req.body.validationRanges.min,
              max: req.body.validationRanges.max,
              typical: req.body.validationRanges.typical,
              unit: req.body.validationRanges.unit
          }
      }),
      // Use our parsed relevant pages array
      relevantPages: parsedRelevantPages,
      
      // Process relationships
      relationships: Object.keys(req.body)
          .filter(key => key.startsWith('relationships['))
          .reduce((relations, key) => {
              const match = key.match(/relationships\[(\d+)\]\.(\w+)/);
              if (match) {
                  const [, index, field] = match;
                  if (!relations[index]) relations[index] = {};
                  relations[index][field] = req.body[key];
              }
              return relations;
          }, [])
          .filter(relation => relation.relatedItem && relation.relationshipType)
  });

  await knowledgeItem.save();
  
  // Redirect to the knowledge list
  res.redirect('/admin/knowledge');
}));

app.get("/admin/knowledge/:id/edit", isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  // Get the knowledge item to edit
  const knowledgeItem = await KnowledgeItem.findById(req.params.id);
  if (!knowledgeItem) {
    return res.status(404).render('error', { error: 'Knowledge item not found' });
  }
  
  // Get all knowledge items for relationships
  const allKnowledgeItems = await KnowledgeItem.find({}).sort({ title: 1 });
  
  // Extract all unique relevant pages
  const uniquePagesMap = new Map();
  
  allKnowledgeItems.forEach(item => {
    if (item.relevantPages && item.relevantPages.length > 0) {
      item.relevantPages.forEach(page => {
        if (page.pageId && page.pageName) {
          uniquePagesMap.set(page.pageId, {
            pageId: page.pageId,
            pageName: page.pageName
          });
        }
      });
    }
  });
  
  // Convert map to array and sort by pageName
  const uniqueRelevantPages = Array.from(uniquePagesMap.values())
    .sort((a, b) => a.pageName.localeCompare(b.pageName));
  
  res.render('admin/editKnowledgeForm', {
    knowledgeItem,
    allKnowledgeItems,
    uniqueRelevantPages
  });
}));

// PUT route to update knowledge item
app.put('/admin/knowledge/:id', isLoggedIn, isAdmin, catchAsync(async (req, res) => {
    console.log("Hit update knowledge item");
    console.log(req.body);

    // Find the knowledge item first
    const knowledgeItem = await KnowledgeItem.findById(req.params.id);
    if (!knowledgeItem) {
        req.flash('error', 'Knowledge item not found');
        return res.redirect('/admin/knowledge');
    }

    // Process the form data
    const {
        title,
        summary,
        category,
        detailedContent,
        tags = "[]",
        synonyms = "[]",
    } = req.body;

    // Parse JSON strings
    let parsedTags, parsedSynonyms;
    try {
        parsedTags = JSON.parse(tags);
        parsedSynonyms = JSON.parse(synonyms);
    } catch (e) {
        console.error('Error parsing JSON data:', e);
        parsedTags = [];
        parsedSynonyms = [];
    }

    // Process relevant pages
    // Process relevant pages
    let relevantPages = [];
        
    // Check if relevantPages is a JSON string
    if (req.body.relevantPages) {
        try {
            // First try to parse it as JSON (new approach)
            relevantPages = JSON.parse(req.body.relevantPages);
        } catch (e) {
            console.error('Error parsing relevantPages JSON:', e);
            
            // Fall back to the old approach if JSON parsing fails
            const pageKeys = Object.keys(req.body).filter(key => key.startsWith('relevantPages['));
            const pageMap = new Map();
            
            pageKeys.forEach(key => {
                const match = key.match(/relevantPages\[(\d+)\]\.(.+)/);
                if (match) {
                    const [, index, field] = match;
                    if (!pageMap.has(index)) {
                        pageMap.set(index, {});
                    }
                    pageMap.get(index)[field] = req.body[key];
                }
            });
            
            pageMap.forEach(page => {
                if (page.pageName && page.pageId) {
                    relevantPages.push({
                        pageName: page.pageName,
                        pageId: page.pageId,
                        relevanceScore: parseInt(page.relevanceScore) || 5
                    });
                }
            });
        }
    }
    
    // For debugging - log the extracted relevant pages
    console.log('Processed relevant pages:', relevantPages);
    
    // Similarly process relationships
    const relationships = [];
    const relationshipKeys = Object.keys(req.body).filter(key => key.startsWith('relationships['));
    const relationshipMap = new Map();
    
    relationshipKeys.forEach(key => {
        const match = key.match(/relationships\[(\d+)\]\.(.+)/);
        if (match) {
            const [, index, field] = match;
            if (!relationshipMap.has(index)) {
                relationshipMap.set(index, {});
            }
            relationshipMap.get(index)[field] = req.body[key];
        }
    });
    
    relationshipMap.forEach(relation => {
        if (relation.relatedItem && relation.relationshipType) {
            relationships.push({
                relatedItem: relation.relatedItem,
                relationshipType: relation.relationshipType
            });
        }
    });

    // Process category-specific fields and build the update object
    const updateData = {
        title,
        summary,
        category,
        detailedContent,
        tags: parsedTags,
        relevantPages, // Using our processed array
        relationships, // Using our processed array
        // Add other fields based on category
        ...(category === 'definition' && {
            conceptName: req.body.conceptName,
            synonyms: parsedSynonyms
        }),
    };

    // Add validation ranges if present for validation category
    if (category === 'validation') {
        updateData.validationRanges = {
            min: req.body.validationRanges?.min || null,
            max: req.body.validationRanges?.max || null,
            typical: req.body.validationRanges?.typical || null,
            unit: req.body.validationRanges?.unit || ''
        };
    }

    // Update the knowledge item
    await KnowledgeItem.findByIdAndUpdate(req.params.id, updateData);
    
    req.flash('success', 'Knowledge item updated successfully');
    res.redirect('/admin/knowledge');
}));

app.delete('/admin/knowledge/:id', isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  const { id } = req.params;
  
  // Find the knowledge item and verify it exists
  const knowledgeItem = await KnowledgeItem.findById(id);
  if (!knowledgeItem) {
      req.flash('error', 'Knowledge item not found');
      return res.redirect('/admin/knowledge');
  }
  
  // Delete the knowledge item
  await KnowledgeItem.findByIdAndDelete(id);
  
  // Flash success message
  req.flash('success', 'Successfully deleted knowledge item');
  
  // Redirect back to the knowledge list
  res.redirect('/admin/knowledge');
}));

// Definition Search
app.get('/api/knowledge/definitions/text-search', isLoggedIn, catchAsync(async (req, res) => {
  try {
    console.log("Hit definition text search");

    const { query, pageId } = req.query;
    
    if (!query || query.trim() === '') {
      return res.json({ results: [] });
    }
    
    // Find all potential matches, restricted to "definition" category
    const knowledgeItems = await KnowledgeItem.find({
      category: 'definition', // Add this filter to restrict to definitions only
      $or: [
        { title: { $regex: query, $options: 'i' } },
        { conceptName: { $regex: query, $options: 'i' } },
        { summary: { $regex: query, $options: 'i' } },
        { synonyms: { $in: [new RegExp(query, 'i')] } }
      ]
    })
    .select('_id title summary category conceptName synonyms tags relevantPages')
    .limit(20);
    
    // Rest of the function remains the same
    const scoredResults = knowledgeItems.map(item => {
      // Create a copy we can modify with a score
      const result = item.toObject();
      
      // Initialize score
      let score = 0;
      
      // Check for exact matches in title/conceptName (highest priority)
      if (item.title && item.title.toLowerCase() === query.toLowerCase()) {
        score += 100; // Highest score for exact title match
      } else if (item.title && item.title.toLowerCase().startsWith(query.toLowerCase())) {
        score += 80; // High score for title starting with query
      } else if (item.title && item.title.toLowerCase().includes(query.toLowerCase())) {
        score += 60; // Medium score for title containing query
      }
      
      // Check for conceptName exact matches (also high priority)
      if (item.conceptName && item.conceptName.toLowerCase() === query.toLowerCase()) {
        score += 90; // Very high score for exact concept name match
      } else if (item.conceptName && item.conceptName.toLowerCase().startsWith(query.toLowerCase())) {
        score += 70; // High score for concept name starting with query
      } else if (item.conceptName && item.conceptName.toLowerCase().includes(query.toLowerCase())) {
        score += 50; // Medium score for concept name containing query
      }
      
      // Check for exact matches in synonyms
      if (item.synonyms && item.synonyms.length > 0) {
        for (const synonym of item.synonyms) {
          if (synonym.toLowerCase() === query.toLowerCase()) {
            score += 85; // Very high score for exact synonym match
            break;
          } else if (synonym.toLowerCase().startsWith(query.toLowerCase())) {
            score += 65; // High score for synonym starting with query
            break;
          } else if (synonym.toLowerCase().includes(query.toLowerCase())) {
            score += 45; // Medium score for synonym containing query
            break;
          }
        }
      }
      
      // Check for matches in summary (lower priority)
      if (item.summary && item.summary.toLowerCase().includes(query.toLowerCase())) {
        score += 30; // Lower score for summary matches
      }
      
      // Boost score for items relevant to current page if pageId provided
      if (pageId && item.relevantPages && item.relevantPages.some(page => page.pageId === pageId)) {
        const relevantPage = item.relevantPages.find(page => page.pageId === pageId);
        if (relevantPage && relevantPage.relevanceScore) {
          score += relevantPage.relevanceScore * 5; // Boost based on relevance score (0-50)
        } else {
          score += 20; // Default boost if relevance score not available
        }
      }
      
      // Add score to result
      result.score = score;
      return result;
    });
    
    // Sort by score (descending)
    scoredResults.sort((a, b) => b.score - a.score);
    
    // Filter out items with zero score (optional)
    const filteredResults = scoredResults.filter(result => result.score > 0);
    
    // Return top 10 results by default
    res.json({ results: filteredResults.slice(0, 10) });
  } catch (error) {
    console.error('Text search error:', error);
    res.status(500).json({ error: 'An error occurred during search' });
  }
}));


// Get definitions for a specific pageId
app.get('/api/knowledge/definitions/:pageId', isLoggedIn, catchAsync(async (req, res) => {
    try {
        const { pageId } = req.params;
        
        if (!pageId) {
            return res.status(400).json({ error: "Page ID is required" });
        }
        
        // Find knowledge items that have this pageId in their relevantPages array
        // and are of category 'definition'
        // Notice we're now including _id but not detailedContent for initial load
        const definitions = await KnowledgeItem.find({
            'relevantPages.pageId': pageId,
            'category': 'definition'
        })
        .select('_id title summary category conceptName synonyms tags relevantPages')
        .sort({ title: 1 });
        
        // Return the definitions as JSON
        res.json(definitions);
    } catch (error) {
        console.error('Error fetching definitions for page:', error);
        res.status(500).json({ 
            error: "Failed to fetch definitions",
            details: error.message
        });
    }
}));

// Regular text-based search for knowledge items
// Text search API
// Updated text search API
app.get('/api/knowledge/text-search', isLoggedIn, catchAsync(async (req, res) => {
  try {
    const { query, pageId } = req.query;
    
    if (!query || query.trim() === '') {
      return res.json({ results: [] });
    }
    
    // First, find all potential matches
    // Note: Now including _id but still not including detailedContent to keep response size manageable
    const knowledgeItems = await KnowledgeItem.find({
      $or: [
        { title: { $regex: query, $options: 'i' } },
        { conceptName: { $regex: query, $options: 'i' } },
        { summary: { $regex: query, $options: 'i' } },
        { synonyms: { $in: [new RegExp(query, 'i')] } }
      ]
    })
    .select('_id title summary category conceptName synonyms tags relevantPages')
    .limit(20); // Increase limit to get more potential matches
    
    // Rest of the function remains the same
    const scoredResults = knowledgeItems.map(item => {
      // Create a copy we can modify with a score
      const result = item.toObject();
      
      // Initialize score
      let score = 0;
      
      // Check for exact matches in title/conceptName (highest priority)
      if (item.title && item.title.toLowerCase() === query.toLowerCase()) {
        score += 100; // Highest score for exact title match
      } else if (item.title && item.title.toLowerCase().startsWith(query.toLowerCase())) {
        score += 80; // High score for title starting with query
      } else if (item.title && item.title.toLowerCase().includes(query.toLowerCase())) {
        score += 60; // Medium score for title containing query
      }
      
      // Check for conceptName exact matches (also high priority)
      if (item.conceptName && item.conceptName.toLowerCase() === query.toLowerCase()) {
        score += 90; // Very high score for exact concept name match
      } else if (item.conceptName && item.conceptName.toLowerCase().startsWith(query.toLowerCase())) {
        score += 70; // High score for concept name starting with query
      } else if (item.conceptName && item.conceptName.toLowerCase().includes(query.toLowerCase())) {
        score += 50; // Medium score for concept name containing query
      }
      
      // Check for exact matches in synonyms
      if (item.synonyms && item.synonyms.length > 0) {
        for (const synonym of item.synonyms) {
          if (synonym.toLowerCase() === query.toLowerCase()) {
            score += 85; // Very high score for exact synonym match
            break;
          } else if (synonym.toLowerCase().startsWith(query.toLowerCase())) {
            score += 65; // High score for synonym starting with query
            break;
          } else if (synonym.toLowerCase().includes(query.toLowerCase())) {
            score += 45; // Medium score for synonym containing query
            break;
          }
        }
      }
      
      // Check for matches in summary (lower priority)
      if (item.summary && item.summary.toLowerCase().includes(query.toLowerCase())) {
        score += 30; // Lower score for summary matches
      }
      
      // Boost score for items relevant to current page if pageId provided
      if (pageId && item.relevantPages && item.relevantPages.some(page => page.pageId === pageId)) {
        const relevantPage = item.relevantPages.find(page => page.pageId === pageId);
        if (relevantPage && relevantPage.relevanceScore) {
          score += relevantPage.relevanceScore * 5; // Boost based on relevance score (0-50)
        } else {
          score += 20; // Default boost if relevance score not available
        }
      }
      
      // Add score to result
      result.score = score;
      return result;
    });
    
    // Sort by score (descending)
    scoredResults.sort((a, b) => b.score - a.score);
    
    // Filter out items with zero score (optional)
    const filteredResults = scoredResults.filter(result => result.score > 0);
    
    // Return top 10 results by default
    res.json({ results: filteredResults.slice(0, 10) });
  } catch (error) {
    console.error('Text search error:', error);
    res.status(500).json({ error: 'An error occurred during search' });
  }
}));

app.get('/api/knowledge/item/:id', isLoggedIn, catchAsync(async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({ error: "Item ID is required" });
    }
    
    // Find the knowledge item by ID, only select detailedContent
    const knowledgeItem = await KnowledgeItem.findById(id).select('detailedContent');
    
    if (!knowledgeItem) {
      return res.status(404).json({ error: "Knowledge item not found" });
    }
    
    // Return just the detailed content
    res.json({ detailedContent: knowledgeItem.detailedContent });
  } catch (error) {
    console.error('Error fetching knowledge item:', error);
    res.status(500).json({ error: 'An error occurred while fetching the knowledge item' });
  }
}));


///////////////////////////
// New Project Details Routes
app.get('/api/retrieveScenarioProgram/:scenarioId', isLoggedIn, validateObjectIds, verifyUser, catchAsync(async (req, res) => {
  console.log('Hit retrieveScenarioProgram API');
  
  const { scenarioId } = req.params;
  const scenario = await Scenario.findById(scenarioId);
  
  if (!scenario) {
    return res.status(404).json({ error: 'Scenario not found' });
  }

  console.log(`Found scenario: ${scenario.name}, flow: ${scenario.flow}`);

  const flow = scenario.flow;

  let programHelper;
  let workstations;
  let offices;
  let combinedWorkstations;
  let combinedOffices;
  let designAssumptions = {};

  if (flow === "Headcount") {
    const spacesWithQty = scenario.spaces.filter((space) => {
      return space.finalQty > 0 && space.onByDefault === true;
    });

    workstations = scenario.workstations || [];
    offices = scenario.offices || [];

    programHelper = programFunctions.organizeSpaces(spacesWithQty);

    // Get design assumptions for headcount flow calculations
    designAssumptions = {
      openCirculation: scenario.designAssumptions?.openCirculation || 0,
      enclosedCirculation: scenario.designAssumptions?.enclosedCirculation || 0,
      lossFactor: scenario.designAssumptions?.lossFactor || 0
    };
  } else {
    const turnedOnSpaces = scenario.spaces.filter(space => space.onByDefault === true);
    programHelper = area.organizeSpaces(turnedOnSpaces);

    ({ workstations, offices } = await area.grabWorkstationsAndOffices(scenarioId));
    ({ combinedWorkstations, combinedOffices } = area.combineWorkstationsAndOffices(workstations, offices));

    // Get design assumptions for area calculations
    designAssumptions = {
      openCirculation: scenario.designAssumptions?.openCirculation || 0,
      enclosedCirculation: scenario.designAssumptions?.enclosedCirculation || 0,
      lossFactor: scenario.designAssumptions?.lossFactor || 0
    };
  }

  const project = await projects.findProjectByScenarioId(scenarioId);

  // Calculate KPIs for analysis tab
  let planningPopulation = 0;
  let sharingPopulation = 0;

  if (scenario.flow === 'Headcount') {
    planningPopulation = scenario.planningPopulation || 0;
    if (scenario.departments) {
      scenario.departments.forEach(department => sharingPopulation += (department.sharingPopulation || 0));
    }
  } else {
    planningPopulation = scenario.dynamicHeadcount || 0;
    const assignedSeats = (scenario.summaryStats?.workstations?.assigned || 0) + (scenario.summaryStats?.offices?.assigned || 0);
    sharingPopulation = planningPopulation - assignedSeats;
  }

  // Calculate total RSF from spaces
  let totalRSF = scenario.totalArea?.rentable || 0;

  // Build kpis object (matches retrieveGuestProgram structure)
  const summaryStats = scenario.summaryStats || {
    workstations: { all: 0, assigned: 0, shared: 0 },
    offices: { all: 0, assigned: 0, shared: 0 },
    meetingRooms: { settings: 0, seats: 0 },
    openCollabs: { settings: 0, seats: 0 }
  };

  const totalIndividualSeats = (summaryStats.workstations?.all || 0) + (summaryStats.offices?.all || 0);
  const totalSharedSeats = (summaryStats.workstations?.shared || 0) + (summaryStats.offices?.shared || 0);

  const kpis = {
    designFactors: {
      openCirculation: scenario.designAssumptions?.openCirculation || 0,
      enclosedCirculation: scenario.designAssumptions?.enclosedCirculation || 0,
      lossFactor: scenario.designAssumptions?.lossFactor || 0
    },
    efficiency: {
      population: planningPopulation,
      individualSeats: totalIndividualSeats,
      sharingRatioEntirePopulation: totalIndividualSeats > 0 ? Math.round(planningPopulation / totalIndividualSeats * 100) / 100 : 1.0,
      rsfPerEmployee: planningPopulation > 0 ? Math.round(totalRSF / planningPopulation) : 0,
      rsfPerSeat: totalIndividualSeats > 0 ? Math.round(totalRSF / totalIndividualSeats) : 0,
      sharingRatioSharingPopulation: totalSharedSeats > 0 ? Math.round(sharingPopulation / totalSharedSeats * 100) / 100 : 1.0
    },
    individualSeats: {
      assignedWorkstations: summaryStats.workstations?.assigned || 0,
      assignedOffices: summaryStats.offices?.assigned || 0,
      assignedSeats: (summaryStats.workstations?.assigned || 0) + (summaryStats.offices?.assigned || 0),
      sharedWorkstations: summaryStats.workstations?.shared || 0,
      sharedOffices: summaryStats.offices?.shared || 0,
      sharedSeats: (summaryStats.workstations?.shared || 0) + (summaryStats.offices?.shared || 0)
    },
    collaborationSeats: {
      meetingRooms: summaryStats.meetingRooms?.settings || 0,
      meetingRoomSeats: summaryStats.meetingRooms?.seats || 0,
      collaborationRatioEnclosed: totalIndividualSeats > 0 ? Math.round((summaryStats.meetingRooms?.seats || 0) / totalIndividualSeats * 100) / 100 : 0,
      openCollab: summaryStats.openCollabs?.settings || 0,
      openCollabSeats: summaryStats.openCollabs?.seats || 0,
      collaborationRatioAll: totalIndividualSeats > 0 ? Math.round(((summaryStats.meetingRooms?.seats || 0) + (summaryStats.openCollabs?.seats || 0)) / totalIndividualSeats * 100) / 100 : 0
    }
  };

  console.log('KPIs for analysis tab:', JSON.stringify(kpis, null, 2));

  // Convert workpoints Map to object for JSON serialization
  const workpointsObj = scenario.workpoints ? Object.fromEntries(scenario.workpoints) : {};

  res.json({
    scenarioName: scenario.name,
    unitOfMeasurement: project.unitOfMeasurement,
    shortNetUnitOfMeasurement: project.shortNetUnitOfMeasurement,
    shortUsableUnitOfMeasurement: project.shortUsableUnitOfMeasurement,
    shortRentableUnitOfMeasurement: project.shortRentableUnitOfMeasurement,
    flow,
    programHelper,
    workstations,
    offices,
    combinedWorkstations,
    combinedOffices,
    ...designAssumptions,
    totalArea: scenario.totalArea,
    planningPopulation: scenario.planningPopulation,
    dynamicHeadcount: scenario.dynamicHeadcount,
    scenarioId: scenario._id,
    projectId: project._id,
    kpis,
    workpoints: workpointsObj,
    totalWorkpoints: scenario.totalWorkpoints || 0,
    categoryColors: scenario.categoryColors || {},
    planningShowUpRate: scenario.designAssumptions?.planningShowUpRate || 60
  });
}));

/////////////////////////////

app.get('/admin/bugLogs', isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 25;
    const skip = (page - 1) * limit;

    // Get paginated bug logs from the correct collection
    const bugLogs = await Bug.find()
      .sort({ date: -1 }) // Most recent first
      .skip(skip)
      .limit(limit)
      .populate("user"); // Populate user details

    // Get total count for pagination
    const totalBugs = await Bug.countDocuments();
    const totalPages = Math.ceil(totalBugs / limit);

    res.render('admin/bugLogs', {
      bugLogs, // No need to wrap in `{ bugs: bugLogs }`
      currentPage: page,
      totalPages
    });
  } catch (err) {
    console.error('Failed to retrieve bug logs:', err);
    res.status(500).send('Error retrieving bug logs.');
  }
}));

app.delete('/admin/bugLogs/cleanup', isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  try {
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    // Delete bug logs older than one month
    const result = await Bug.deleteMany({ date: { $lt: oneMonthAgo } });

    if (result.deletedCount > 0) {
      req.flash('success', `Deleted ${result.deletedCount} old bug logs.`);
    } else {
      req.flash('error', 'No old bug logs to delete.');
    }

    res.redirect('/admin/bugLogs');
  } catch (err) {
    console.error('Failed to delete old bug logs:', err);
    req.flash('error', 'Error deleting old bug logs.');
    res.redirect('/admin/bugLogs');
  }
}));

app.get('/admin/blockedIPs', isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 25;
    const skip = (page - 1) * limit;

    // Retrieve and paginate blocked IPs
    const totalBlockedIPs = await BlockedIPAddress.countDocuments({});
    const blockedIPs = await BlockedIPAddress.find({})
      .sort({ blockedAt: -1 }) // Sort by most recent first
      .skip(skip)
      .limit(limit);

    const totalPages = Math.ceil(totalBlockedIPs / limit);

    res.render('admin/blockedIPAddresses', {
      blockedIPs,
      currentPage: page,
      totalPages
    });
  } catch (err) {
    console.error('Failed to retrieve blocked IPs:', err);
    res.status(500).send('Error retrieving blocked IPs.');
  }
}));

app.post('/admin/blockedIPs', isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  const { ip, reason } = req.body;

  if (!ip) {
    req.flash('error', 'IP address is required.');
    return res.redirect('/admin/blockedIPs');
  }

  try {
    const existingBlock = await BlockedIPAddress.findOne({ ip });
    if (existingBlock) {
      req.flash('error', `IP ${ip} is already blocked.`);
    } else {
      await BlockedIPAddress.create({
        ip,
        reason: reason || 'Manually added',
        blockedAt: new Date()
      });
      req.flash('success', `Blocked IP ${ip} successfully.`);
    }
  } catch (err) {
    console.error('Error blocking IP:', err);
    req.flash('error', 'Failed to block IP.');
  }

  res.redirect('/admin/blockedIPs');
}));

// Delete a Blocked IP
app.delete('/admin/blockedIPs/:id', isLoggedIn, isAdmin, catchAsync(async (req, res) => {
  const { id } = req.params;

  try {
    const deletedIP = await BlockedIPAddress.findByIdAndDelete(id);
    if (deletedIP) {
      req.flash('success', `Unblocked IP ${deletedIP.ip} successfully.`);
    } else {
      req.flash('error', 'Blocked IP not found.');
    }
  } catch (err) {
    console.error('Error deleting blocked IP:', err);
    req.flash('error', 'Failed to unblock IP.');
  }

  res.redirect('/admin/blockedIPs');
}));



// app.all('*', (req, res, next) => {
//   next(new ExpressError('Page Not Found', 404))
// })

app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
  // console.log("Hit devtools.json");
  res.json({}); // Return an empty JSON object
});

app.all('*', invalidRouteLimiter, (req, res, next) => {
  console.warn(`Invalid route: ${req.method} ${req.originalUrl} from ${req.ip}`);
  next(new Error('Page Not Found'));
});

// app.use((err, req, res, next) => {
//   const { statusCode = 500 } = err;
//   if (!err.message) err.message = 'Sorry, something went wrong.'
//   res.status(statusCode).render('error', { err })
// })

app.use(async (err, req, res, next) => {
  const { statusCode = 500 } = err;
  if (!err.message) err.message = 'Sorry, something went wrong.';

  const ipAddress = req.headers['x-forwarded-for'] || req.ip;

  // Create a new Bug entry
  try {
    await Bug.create({
      user: req.user ? req.user._id : null,
      message: err.message,
      detailedMessage: req.user ? err.stack : "",
      url: req.originalUrl,
      ipAddress: ipAddress,
    });
  } catch (dbError) {
    console.error("Failed to log error to BugLog:", dbError);
  }

  res.status(statusCode).render('error', { err: {} });
});


const port = process.env.PORT || 3000

app.listen(port, () => {
  console.log(`Serving on port ${port}`);
});

