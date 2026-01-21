const catchAsync = require('./utils/catchAsync');
const mongoose = require('mongoose');
const idempotencyCache = require('./utils/idempotencyCache');

// Add these schema requires:
const {
  Scenario,
  Project
} = require("./models/project");
const {
  User,
  Company
} = require('./models/user');
const {
  BlockedIPAddress
} = require('./models/bugLog.js');
const {
  Interview
} = require('./models/interview.js');

module.exports.isLoggedIn = (req, res, next) => {
    if (!req.isAuthenticated()) {
        req.session.returnTo = req.originalUrl
        req.flash('error', 'You must be signed in');
        return res.redirect('/login');
    }
    next();
}

module.exports.storeReturnTo = (req, res, next) => {
    if (req.session.returnTo) {
        res.locals.returnTo = req.session.returnTo;
    }
    next();
}

// Middleware ensuring only 1 user is poking at a scenario at a time
module.exports.scenarioCheckout = catchAsync(async (req, res, next) => {
      const { scenarioId, projectId } = req.params;
    
      try {
        const scenario = await Scenario.findById(scenarioId);
    
        if (!scenario) {
          req.flash('error', 'Scenario not found.');
          return res.redirect(`/user/projects/${projectId}`);
        }
    
        const now = new Date();
    
        console.log("Scenario current user ID: ", scenario.currentUserId)
        console.log("Request User Id: ", req.user._id.toString())
    
        // Check if the scenario is currently checked out by another user
        if (scenario.currentUserId && scenario.currentUserId.toString() !== req.user._id.toString() && scenario.dueDate > now) {
          const currentUser = await User.findById(scenario.currentUserId);
          // req.flash('error', `${currentUser.fullName} currently has the scenario checked out.`);
          req.flash('forceCheckoutModal', {
            userId: scenario.currentUserId,
            userName: currentUser.fullName,
            scenarioId: scenario._id
          });
          console.log("User mismatch redirecting...")
          return res.redirect(`/user/projects/${projectId}`);
        }
    
        // Update scenario with current user and new due date
        scenario.currentUserId = req.user._id.toString();
        scenario.dueDate = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
        await scenario.save();
    
        next();
      } catch (error) {
        console.error(error);
        req.flash('error', 'An error occurred while checking out the scenario.');
        res.redirect(`/user/projects/${projectId}`);
      }
});

module.exports.validateObjectIds = (req, res, next) => {
  // List of parameter names to ignore (don't validate these)
  const exceptionsToSkip = ['measureId'];
  
  // Check all route parameters
  for (const param in req.params) {
    const value = req.params[param];
    
    // Skip validation for parameters in our exceptions list
    if (exceptionsToSkip.includes(param)) {
      continue;
    }
    
    // If parameter name ends with 'Id' and doesn't pass validation
    if (param.endsWith('Id') && value && !mongoose.Types.ObjectId.isValid(value)) {
      console.log(`Invalid ObjectId format for ${param}: ${value}`);
      req.flash('error', `Invalid ID format`);
      
      // Determine appropriate redirect based on parameter name
      let redirectPath = '/user/projects';
      if (param.includes('project')) redirectPath = '/user/projects';
      else if (param.includes('scenario')) redirectPath = '/user/presets';
      // Add more custom redirects for other parameter types as needed
      
      return res.redirect(redirectPath);
    }
  }
  
  // All parameters are valid, proceed to next middleware
  next();
};


module.exports.verifyUser = async (req, res, next) => {
  // console.log("Hit verifyUser")
  const user = await User.findById(req.user._id).populate("account")
  const account = await Company.findById(user.account._id)

  if (!user.account.status === 'Active') {
    // If the user is not an admin, display an error message and redirect
   req.flash('error', 'Your account exists but was deactivated. If you believe this is in error, please contact Pokydo support.');
   return res.redirect('/'); // Redirect to a user-specific or home page
  }

  let project;
  const { projectId, scenarioId } = req.params;

  if (projectId) {
    // Find project by projectId
    project = await Project.findById(projectId).populate('users');
  } else if (scenarioId) {
    // Find the project by looking for one that has this scenarioId in its scenarios array
    project = await Project.findOne({ scenarios: scenarioId }).populate('users');
  }

  if (!project) {
    req.flash('error', 'Project not found.');
    return res.redirect('/user/projects');
  }  

  // Check if the user is associated with the project
  const isUserAssociated = project.users.some(projectUser => projectUser._id.equals(req.user._id));
  
  // console.log("This is what req.user.account looks like: ")
  // console.log(req.user.account)

  // Is account associated with project
  let isAccountAssociated = false;
  if (project.master === true) {
    // console.log('master project')
    // console.log("account.assumptions._id")
    // console.log(account.assumptions._id)
    // console.log("project._id")
    // console.log(project._id)
    isAccountAssociated = account.assumptions._id.toString() === project._id.toString()
  }

  // Check if the user is an owner and their company matches the project company
  let isOwnerInCompany = false;
  if (req.user.owner) {
    // console.log("This is an owner")
    // const userAccount = req.user.account;
    isOwnerInCompany = project.users.some(projectUser => projectUser.account.toString() === account._id.toString());
  }

  const isAdminAccessingInterviewPreset = req.user.admin === true && project.isInterviewPreset === true;

  if (isUserAssociated || isAccountAssociated || (req.user.owner && isOwnerInCompany) || isAdminAccessingInterviewPreset) {
    next(); // User has access
  } else {
    req.flash('error', 'You do not have access to this project.');
    return res.redirect('/user/projects');
  }
};

// Verify if user has admin privileges
module.exports.isAdmin = (req, res, next) => {
  // Check if the user is logged in and an admin
  if (req.isAuthenticated() && req.user.admin) {
      return next();
  }

  // If the user is not an admin, display an error message and redirect
  req.flash('error', 'You do not have permission to access this page.');
  return res.redirect('/user'); // Redirect to a user-specific or home page
};

module.exports.validateEmail = (req, res, next) => {
  if (!req.body.email) {
      req.flash('error', 'An email address is required.');
      return res.status(400).redirect('/login');
  }
  const email = req.body.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {  // Simple regex for email validation
      req.flash('error', 'Invalid email format.');
      return res.status(400).redirect('/login');
  }
  // Since the email is valid, proceed with the request processing
  next();
};

module.exports.isActive = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id).populate("account")

  if (!user) {
    req.flash('error', `No user found`);
    return res.redirect('/'); 
  }

  if (user.account.status === 'Active') {
    return next();
  }

   // If the user is not an admin, display an error message and redirect
   req.flash('error', 'Your account exists but was deactivated. If you believe this is in error, please contact Pokydo support.');
   return res.redirect('/'); // Redirect to a user-specific or home page
})

module.exports.isOwner = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id).populate("account")

  if (!user) {
    req.flash('error', `No user found`);
    return res.redirect('/'); 
  }

  if (user.owner === true) {
    return next();
  }

   // If the user is not an admin, display an error message and redirect
   req.flash('error', `You are not an owner of ${user.account.name}`);
   return res.redirect('/'); // Redirect to a user-specific or home page
})

// Verify project cap
module.exports.checkProjectCap = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id).populate("account")

  if (user.account.hasProjectCap === false || user.account.projects.length < user.account.projectCap) {
    return next();
  }

   req.flash('error', `You have hit the maximum number of projects allowed for your subscription, ${user.account.projects.length} projects. If you would like to create a new project, either delete an existing project or contact Pokydo to upgrade your subscription.`);
   return res.redirect('/user/projects'); 
})

// Block IP Addresses
module.exports.blockIPMiddleware = catchAsync(async (req, res, next) => {
  const clientIP = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  try {
    const blocked = await BlockedIPAddress.findOne({ ip: clientIP });
    if (blocked) {
      return res.status(403).send('Access Denied: Your IP is blocked.');
    }
    next();
  } catch (error) {
    console.error('Error checking blocked IP:', error);
    res.status(500).send('Server error');
  }
})

// Verify user has access to a chat
module.exports.verifyChat = catchAsync(async (req, res, next) => {
  const { chatId } = req.params;
  const userId = req.user._id;

  // Find the chat/interview
  const chat = await Interview.findById(chatId);

  if (!chat) {
    req.flash('error', 'Chat not found.');
    return res.redirect('/poky/chats');
  }

  // Check if the user is in the users array
  const hasAccess = chat.users.some(user => user.equals(userId));

  if (!hasAccess) {
    req.flash('error', 'You do not have access to this chat.');
    return res.redirect('/poky/chats');
  }

  // User has access, proceed
  next();
});

// Middleware to verify user still has valid checkout (for POST routes - doesn't update checkout)
module.exports.checkChatCheckout = catchAsync(async (req, res, next) => {
  const { chatId } = req.params;

  try {
    const chat = await Interview.findById(chatId);

    if (!chat) {
      return res.status(404).json({ error: 'Chat not found.' });
    }

    const now = new Date();

    // Check if the chat is currently checked out by a DIFFERENT user with active checkout
    if (chat.currentUserId && chat.currentUserId.toString() !== req.user._id.toString() && chat.dueDate > now) {
      const currentUser = await User.findById(chat.currentUserId);
      req.flash('error', `This chat was taken over by ${currentUser.fullName}.`);
      return res.status(403).json({
        error: 'This chat is currently being accessed by another user.',
        checkedOutBy: currentUser.fullName,
        reload: true
      });
    }

    // If no checkout, expired checkout, or same user's expired checkout - auto-renew and proceed
    // (Only block if a DIFFERENT user has an active checkout - handled above)
    if (!chat.currentUserId || chat.dueDate <= now || chat.currentUserId.toString() === req.user._id.toString()) {
      chat.currentUserId = req.user._id;
      chat.dueDate = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
      await chat.save();
    }

    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while verifying checkout.' });
  }
});

// Middleware ensuring only 1 user is accessing a chat at a time
module.exports.chatCheckout = catchAsync(async (req, res, next) => {
  const { chatId } = req.params;

  try {
    const chat = await Interview.findById(chatId);

    if (!chat) {
      req.flash('error', 'Chat not found.');
      return res.redirect('/poky/chats');
    }

    const now = new Date();

    console.log("Chat current user ID: ", chat.currentUserId);
    console.log("Request User Id: ", req.user._id.toString());

    // Check if the chat is currently checked out by another user
    if (chat.currentUserId && chat.currentUserId.toString() !== req.user._id.toString() && chat.dueDate > now) {
      const currentUser = await User.findById(chat.currentUserId);
      const userName = currentUser ? currentUser.fullName : 'Another user';
      req.flash('forceChatCheckoutModal', {
        userId: chat.currentUserId,
        userName: userName,
        chatId: chat._id
      });
      console.log("User mismatch redirecting...");
      return res.redirect('/poky/chats');
    }

    // Update chat with current user and new due date
    const dueDate = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now

    console.log("Setting checkout:");
    console.log("  Current time:", now);
    console.log("  Due date (30 min from now):", dueDate);
    console.log("  Milliseconds added:", 30 * 60 * 1000);

    // Use selective update to avoid full document validation (legacy documents may have invalid enum values)
    await Interview.updateOne(
      { _id: chatId },
      { $set: { currentUserId: req.user._id.toString(), dueDate: dueDate } }
    );

    console.log("After update - dueDate:", dueDate);

    next();
  } catch (error) {
    console.error(error);
    req.flash('error', 'An error occurred while checking out the chat.');
    res.redirect('/poky/chats');
  }
});

/**
 * Idempotency middleware for preventing duplicate request processing
 *
 * When a client-side timeout occurs, the server may have already processed
 * and saved state before the client timed out. If the client retries with
 * the same idempotency key, we return the cached response instead of
 * re-processing (which would operate on already-mutated state).
 */
module.exports.checkIdempotency = (req, res, next) => {
  const idempotencyKey = req.headers['idempotency-key'] || req.body?.idempotencyKey;

  if (!idempotencyKey) {
    // No key provided - proceed normally (backward compatible)
    return next();
  }

  // Validate key format (basic security check)
  if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 10 || idempotencyKey.length > 100) {
    return res.status(400).json({ error: 'Invalid idempotency key format' });
  }

  // Build scoped cache key: user + chat + operation + key
  const cacheKey = `${req.user._id}:${req.params.chatId}:${req.path}:${idempotencyKey}`;

  // Check cache for existing response
  const cachedResponse = idempotencyCache.get(cacheKey);
  if (cachedResponse) {
    console.log(`[Idempotency] Cache HIT for key: ${idempotencyKey.substring(0, 8)}... Returning cached response.`);
    return res.status(cachedResponse.status || 200).json(cachedResponse.body);
  }

  console.log(`[Idempotency] Cache MISS for key: ${idempotencyKey.substring(0, 8)}... Processing request.`);

  // Store cache key for later use
  res.locals.idempotencyCacheKey = cacheKey;
  res.locals.idempotencyKey = idempotencyKey;

  // Intercept res.json() to auto-cache successful responses
  const originalJson = res.json.bind(res);
  res.json = function(body) {
    // Only cache 2xx responses
    if (res.statusCode >= 200 && res.statusCode < 300) {
      console.log(`[Idempotency] Caching response for key: ${idempotencyKey.substring(0, 8)}...`);
      idempotencyCache.set(cacheKey, {
        status: res.statusCode,
        body: body
      });
    }
    return originalJson(body);
  };

  next();
};