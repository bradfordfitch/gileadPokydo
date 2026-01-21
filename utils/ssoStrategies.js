const passport = require('passport');
const OpenIDConnectStrategy = require('passport-openidconnect');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { OIDCStrategy: AzureStrategy } = require('passport-azure-ad');
const { decrypt } = require('./encryption');

/**
 * Get the base URL for OAuth callbacks
 * Uses BASE_URL env var or constructs from request
 */
function getBaseUrl(req) {
    if (process.env.BASE_URL) {
        return process.env.BASE_URL;
    }
    const protocol = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    return `${protocol}://${req.get('host')}`;
}

/**
 * Generate a unique strategy name for a company
 */
function getStrategyName(provider, companyId) {
    return `${provider}-${companyId}`;
}

/**
 * Register Auth0 OIDC strategy for a specific company
 */
function registerAuth0Strategy(company, baseUrl) {
    const strategyName = getStrategyName('auth0', company._id);
    const config = company.sso.config;

    // Decrypt the client secret
    const clientSecret = decrypt(config.auth0ClientSecret);

    const strategy = new OpenIDConnectStrategy({
        issuer: `https://${config.auth0Domain}/`,
        authorizationURL: `https://${config.auth0Domain}/authorize`,
        tokenURL: `https://${config.auth0Domain}/oauth/token`,
        userInfoURL: `https://${config.auth0Domain}/userinfo`,
        clientID: config.auth0ClientId,
        clientSecret: clientSecret,
        callbackURL: `${baseUrl}/auth/auth0/callback`,
        scope: ['openid', 'profile', 'email'],
        passReqToCallback: true
    }, (req, issuer, profile, done) => {
        // Return profile info for processing in callback route
        // Auth0 profile structure: profile.id is the sub, emails in profile.emails or profile._json.email
        const email = (profile.emails && profile.emails[0] ? profile.emails[0].value : null) ||
                      (profile._json ? profile._json.email : null);
        return done(null, {
            provider: 'auth0',
            providerId: profile.id,
            email: email,
            displayName: profile.displayName || profile._json?.name,
            companyId: company._id.toString()
        });
    });

    // Unregister existing strategy if present, then register new one
    try {
        passport.unuse(strategyName);
    } catch (e) {
        // Strategy doesn't exist yet, that's fine
    }
    passport.use(strategyName, strategy);

    return strategyName;
}

/**
 * Register Azure AD strategy for a specific company
 */
function registerAzureStrategy(company, baseUrl) {
    const strategyName = getStrategyName('azure', company._id);
    const config = company.sso.config;

    // Decrypt the client secret
    const clientSecret = decrypt(config.azureClientSecret);

    const strategy = new AzureStrategy({
        identityMetadata: `https://login.microsoftonline.com/${config.azureTenantId}/v2.0/.well-known/openid-configuration`,
        clientID: config.azureClientId,
        clientSecret: clientSecret,
        responseType: 'code',
        responseMode: 'query',
        redirectUrl: `${baseUrl}/auth/azure/callback`,
        allowHttpForRedirectUrl: process.env.NODE_ENV !== 'production',
        scope: ['profile', 'email', 'openid'],
        passReqToCallback: true,
        loggingLevel: 'error'
    }, (req, iss, sub, profile, accessToken, refreshToken, done) => {
        // Return profile info for processing in callback route
        return done(null, {
            provider: 'azure',
            providerId: profile.oid || sub,
            email: profile._json && profile._json.email ? profile._json.email : (profile.upn || null),
            displayName: profile.displayName,
            companyId: company._id.toString()
        });
    });

    // Unregister existing strategy if present, then register new one
    try {
        passport.unuse(strategyName);
    } catch (e) {
        // Strategy doesn't exist yet, that's fine
    }
    passport.use(strategyName, strategy);

    return strategyName;
}

/**
 * Register Google OAuth strategy for a specific company
 */
function registerGoogleStrategy(company, baseUrl) {
    const strategyName = getStrategyName('google', company._id);
    const config = company.sso.config;

    // Decrypt the client secret
    const clientSecret = decrypt(config.googleClientSecret);

    const strategyOptions = {
        clientID: config.googleClientId,
        clientSecret: clientSecret,
        callbackURL: `${baseUrl}/auth/google/callback`,
        scope: ['profile', 'email'],
        passReqToCallback: true
    };

    // If hosted domain is specified, restrict to that domain
    if (config.googleHdDomain) {
        strategyOptions.hd = config.googleHdDomain;
    }

    const strategy = new GoogleStrategy(strategyOptions, (req, accessToken, refreshToken, profile, done) => {
        // Return profile info for processing in callback route
        return done(null, {
            provider: 'google',
            providerId: profile.id,
            email: profile.emails && profile.emails[0] ? profile.emails[0].value : null,
            displayName: profile.displayName,
            companyId: company._id.toString()
        });
    });

    // Unregister existing strategy if present, then register new one
    try {
        passport.unuse(strategyName);
    } catch (e) {
        // Strategy doesn't exist yet, that's fine
    }
    passport.use(strategyName, strategy);

    return strategyName;
}

/**
 * Register Okta OIDC strategy for a specific company
 */
function registerOktaStrategy(company, baseUrl) {
    const strategyName = getStrategyName('okta', company._id);
    const config = company.sso.config;

    // Decrypt the client secret
    const clientSecret = decrypt(config.oktaClientSecret);

    // Use custom auth server ID or default
    const authServerId = config.oktaAuthServerId || 'default';

    const strategy = new OpenIDConnectStrategy({
        issuer: `https://${config.oktaDomain}/oauth2/${authServerId}`,
        authorizationURL: `https://${config.oktaDomain}/oauth2/${authServerId}/v1/authorize`,
        tokenURL: `https://${config.oktaDomain}/oauth2/${authServerId}/v1/token`,
        userInfoURL: `https://${config.oktaDomain}/oauth2/${authServerId}/v1/userinfo`,
        clientID: config.oktaClientId,
        clientSecret: clientSecret,
        callbackURL: `${baseUrl}/auth/okta/callback`,
        scope: ['openid', 'profile', 'email'],
        passReqToCallback: true
    }, (req, issuer, profile, done) => {
        // Return profile info for processing in callback route
        // Okta profile structure: profile.id is the sub, email in profile.emails or profile._json.email
        const email = (profile.emails && profile.emails[0] ? profile.emails[0].value : null) ||
                      (profile._json ? profile._json.email : null);
        return done(null, {
            provider: 'okta',
            providerId: profile.id,
            email: email,
            displayName: profile.displayName || profile._json?.name,
            companyId: company._id.toString()
        });
    });

    // Unregister existing strategy if present, then register new one
    try {
        passport.unuse(strategyName);
    } catch (e) {
        // Strategy doesn't exist yet, that's fine
    }
    passport.use(strategyName, strategy);

    return strategyName;
}

/**
 * Register the appropriate SSO strategy for a company
 */
function registerSSOStrategy(company, baseUrl) {
    const provider = company.sso.provider;

    switch (provider) {
        case 'auth0':
            return registerAuth0Strategy(company, baseUrl);
        case 'azure':
            return registerAzureStrategy(company, baseUrl);
        case 'google':
            return registerGoogleStrategy(company, baseUrl);
        case 'okta':
            return registerOktaStrategy(company, baseUrl);
        default:
            return null;
    }
}

/**
 * Unregister SSO strategy for a company
 */
function unregisterSSOStrategy(provider, companyId) {
    const strategyName = getStrategyName(provider, companyId);
    try {
        passport.unuse(strategyName);
    } catch (e) {
        // Strategy doesn't exist, that's fine
    }
}

module.exports = {
    getBaseUrl,
    getStrategyName,
    registerAuth0Strategy,
    registerAzureStrategy,
    registerGoogleStrategy,
    registerOktaStrategy,
    registerSSOStrategy,
    unregisterSSOStrategy
};
